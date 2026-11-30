"""Fixed-path worker. Invoked only in the constrained no-network renderer container.

Accepted uploads are parsed, never executed or embedded in document exports. This is
not antivirus. PDFs containing forms, actions, attachments or rich media are refused.
Images are single-frame, fully decoded and re-encoded without source metadata,
with at most 25 million pixels / 12000 per edge and 10 MiB in or out.
"""
import json
import os
from pathlib import Path
import signal
import struct
import subprocess
import sys
import warnings
import zlib
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

import pikepdf
from PIL import Image, ImageFile, ImageOps

JOB = Path.cwd()
MAX_BYTES = 10 * 1024 * 1024
MAX_DOCX_MEMBERS = 128
MAX_DOCX_UNCOMPRESSED = 32 * 1024 * 1024
DOCX_CHUNK_BYTES = 64 * 1024
Image.MAX_IMAGE_PIXELS = 25_000_000
ImageFile.LOAD_TRUNCATED_IMAGES = False
warnings.simplefilter('error', Image.DecompressionBombWarning)


def deadline(_signal, _frame):
    os._exit(43)


def validate_pdf(file):
    data = file.read_bytes()
    if not data.startswith(b'%PDF-') or not data.rstrip().endswith(b'%%EOF'):
        raise ValueError('PDF envelope')
    # QPDF must parse cross-references and stream syntax with no repairs/warnings.
    result = subprocess.run(['qpdf', '--check', str(file)], stdin=subprocess.DEVNULL,
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                            timeout=20, check=False)
    if result.returncode != 0:
        raise ValueError('PDF syntax')
    with pikepdf.open(file, password='', attempt_recovery=False, suppress_warnings=True) as pdf:
        if pdf.is_encrypted or len(pdf.pages) == 0 or len(pdf.pages) > 500:
            raise ValueError('Encrypted, empty or excessive PDF')
        forbidden_keys = {
            '/JavaScript', '/JS', '/OpenAction', '/AA', '/A', '/Launch', '/RichMedia',
            '/RichMediaContent', '/RichMediaSettings', '/EmbeddedFile', '/EmbeddedFiles',
            '/EF', '/AF', '/XFA', '/AcroForm', '/URI', '/SubmitForm', '/ImportData',
            '/Movie', '/Sound', '/3D', '/3DD', '/Collection', '/PresSteps', '/OPI',
        }
        forbidden_types = {'/Filespec', '/EmbeddedFile', '/RichMedia', '/Movie', '/Sound', '/3D'}
        forbidden_actions = {'/JavaScript', '/Launch', '/GoToR', '/GoToE', '/URI', '/SubmitForm',
                             '/ImportData', '/Rendition', '/Movie', '/Sound', '/SetOCGState', '/Hide'}
        seen = set()
        nodes = 0

        def inspect(value, depth=0):
            nonlocal nodes
            nodes += 1
            if nodes > 200_000 or depth > 100:
                raise ValueError('PDF structural limits')
            if not isinstance(value, (pikepdf.Dictionary, pikepdf.Stream, pikepdf.Array)):
                return
            if value.is_indirect:
                identity = value.objgen
                if identity in seen:
                    return
                seen.add(identity)
            if isinstance(value, pikepdf.Array):
                for entry in value:
                    inspect(entry, depth + 1)
                return
            if any(str(key) in forbidden_keys for key in value.keys()):
                raise ValueError('Active PDF key')
            if str(value.get('/Type', '')) in forbidden_types or str(value.get('/Subtype', '')) in forbidden_types:
                raise ValueError('Active PDF object')
            if str(value.get('/S', '')) in forbidden_actions:
                raise ValueError('Active PDF action')
            if isinstance(value, pikepdf.Stream) and ('/F' in value or '/FFilter' in value):
                raise ValueError('External stream')
            for _, entry in value.items():
                inspect(entry, depth + 1)

        inspect(pdf.trailer)
        # Includes inactive/unreferenced indirect objects, not just the catalog tree.
        for obj in pdf.objects:
            inspect(obj)
        if pdf.get_warnings():
            raise ValueError('PDF parse warnings')


def validate_png_envelope(data):
    offset = 8
    seen_end = False
    first = True
    while offset < len(data):
        if offset + 12 > len(data):
            raise ValueError('Truncated PNG')
        length = struct.unpack('>I', data[offset:offset + 4])[0]
        kind = data[offset + 4:offset + 8]
        end = offset + 12 + length
        if length > MAX_BYTES or end > len(data):
            raise ValueError('PNG chunk length')
        payload = data[offset + 8:offset + 8 + length]
        crc = struct.unpack('>I', data[offset + 8 + length:end])[0]
        if zlib.crc32(kind + payload) & 0xffffffff != crc:
            raise ValueError('PNG CRC')
        if first and (kind != b'IHDR' or length != 13):
            raise ValueError('PNG header')
        first = False
        if kind in {b'acTL', b'fcTL', b'fdAT'}:
            raise ValueError('Animated PNG unsupported')
        if kind == b'IEND':
            if length != 0 or end != len(data):
                raise ValueError('Trailing PNG data')
            seen_end = True
        offset = end
    if not seen_end:
        raise ValueError('Missing PNG end')


def validate_jpeg_envelope(data):
    if not data.startswith(b'\xff\xd8'):
        raise ValueError('JPEG header')
    offset = 2
    scans = 0
    while offset < len(data):
        if data[offset] != 0xff:
            raise ValueError('JPEG marker')
        while offset < len(data) and data[offset] == 0xff:
            offset += 1
        if offset >= len(data):
            raise ValueError('Truncated JPEG marker')
        marker = data[offset]
        offset += 1
        if marker == 0xd9:
            if offset != len(data) or scans == 0:
                raise ValueError('JPEG trailing data')
            return
        if marker < 0xc0 or marker == 0xd8 or 0xd0 <= marker <= 0xd7:
            raise ValueError('Unsupported JPEG marker')
        if offset + 2 > len(data):
            raise ValueError('Truncated JPEG segment')
        length = struct.unpack('>H', data[offset:offset + 2])[0]
        if length < 2 or offset + length > len(data):
            raise ValueError('JPEG segment length')
        offset += length
        if marker == 0xda:
            scans += 1
            while offset < len(data):
                start = data.find(b'\xff', offset)
                if start < 0:
                    raise ValueError('Missing JPEG scan end')
                offset = start + 1
                while offset < len(data) and data[offset] == 0xff:
                    offset += 1
                if offset >= len(data):
                    raise ValueError('Truncated JPEG scan')
                if data[offset] == 0 or 0xd0 <= data[offset] <= 0xd7:
                    offset += 1
                    continue
                offset = start
                break
    raise ValueError('Missing JPEG end')


class BoundedImageOutput:
    # Omit fileno() so Pillow sends every encoded byte through write().
    def __init__(self, file):
        self.file = file
        self.remaining = MAX_BYTES

    def write(self, data):
        if len(data) > self.remaining:
            raise ValueError('Normalized image size')
        self.remaining -= len(data)
        return self.file.write(data)

    def flush(self):
        self.file.flush()


def save_image(image, expected, png_depth):
    if image.getexif().get(274, 1) in (2, 3, 4, 5, 6, 7, 8):
        image = ImageOps.exif_transpose(image)

    options = {}
    if expected == 'JPEG':
        if image.mode not in {'L', 'RGB'}:
            image = image.convert('RGB')
        options['quality'] = 85
    else:
        transparency = image.info.get('transparency')
        if image.mode == 'P':
            image = image.convert('RGBA' if transparency is not None else 'RGB')
        elif image.mode == 'RGB' and transparency is not None:
            # Pillow decodes 16-bit truecolor to 8-bit channels.
            if png_depth == 16:
                image.info['transparency'] = tuple(sample >> 8 for sample in transparency)
            image = image.convert('RGBA')
        elif image.mode in {'1', 'L', 'I', 'I;16'} and transparency is not None:
            # Keep keyed grayscale transparency without reducing 16-bit pixels to 8-bit.
            if image.mode == 'L' and png_depth in (2, 4):
                transparency *= 255 // ((1 << png_depth) - 1)
            options['transparency'] = transparency

    image.info.clear()
    with (JOB / 'output.image').open('xb') as output:
        image.save(BoundedImageOutput(output), format=expected, **options)


def validate_image(file, mime):
    data = file.read_bytes()
    expected = 'PNG' if mime == 'image/png' else 'JPEG'
    png_depth = None
    if expected == 'PNG':
        validate_png_envelope(data)
        png_depth = data[24]  # IHDR bit depth; the envelope check verified its length.
    else:
        validate_jpeg_envelope(data)
    del data
    with Image.open(file) as image:
        if image.format != expected or getattr(image, 'n_frames', 1) != 1:
            raise ValueError('Image type')
        if image.width < 1 or image.height < 1 or image.width > 12000 or image.height > 12000 or image.width * image.height > 25_000_000:
            raise ValueError('Image dimensions')
        image.verify()
    with Image.open(file) as image:
        image.load()  # Full decoder, not only a magic-byte/metadata check.
        save_image(image, expected, png_depth)


def check_docx_bounds(source):
    with ZipFile(source) as package:
        members = package.infolist()
        if not 0 < len(members) <= MAX_DOCX_MEMBERS:
            raise ValueError('Input document member count')
        if sum(member.file_size for member in members) > MAX_DOCX_UNCOMPRESSED:
            raise ValueError('Input document expanded size')

        remaining = MAX_DOCX_UNCOMPRESSED
        for member in members:
            if member.compress_type not in {ZIP_STORED, ZIP_DEFLATED}:
                raise ValueError('Input document compression')
            with package.open(member) as stream:
                actual = 0
                while chunk := stream.read(min(DOCX_CHUNK_BYTES, remaining + 1)):
                    actual += len(chunk)
                    remaining -= len(chunk)
                    if remaining < 0:
                        raise ValueError('Input document expanded size')
                if actual != member.file_size:
                    raise ValueError('Input document member size')


def render():
    source = JOB / 'input.docx'
    if not source.is_file() or not 0 < source.stat().st_size <= MAX_BYTES:
        raise ValueError('Input document size')
    check_docx_bounds(source)
    out = JOB / 'converted'
    out.mkdir(mode=0o700)
    # Safe conversion settings: no macros, links, network or interactive dialogs.
    profile = JOB / 'lo-profile' / 'user'
    profile.mkdir(parents=True)
    (profile / 'registrymodifications.xcu').write_text('''<?xml version="1.0" encoding="UTF-8"?>
<oor:items xmlns:oor="http://openoffice.org/2001/registry">
<item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop></item>
<item oor:path="/org.openoffice.Office.Writer/Content/Update"><prop oor:name="Link" oor:op="fuse"><value>0</value></prop></item>
</oor:items>''', encoding='utf-8')
    result = subprocess.run([
        'libreoffice', f'-env:UserInstallation={profile.parent.as_uri()}', '--headless',
        '--nologo', '--nodefault', '--nolockcheck', '--norestore',
        '--convert-to', 'pdf:writer_pdf_Export', '--outdir', str(out), str(source),
    ], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        timeout=90, check=False)
    generated = out / 'input.pdf'
    if result.returncode != 0 or not generated.is_file() or generated.stat().st_size > 50 * 1024 * 1024:
        raise ValueError('Conversion failed')
    # Parsing the result confirms this is a real document PDF, not a renamed input.
    with pikepdf.open(generated, attempt_recovery=False) as pdf:
        if pdf.is_encrypted or len(pdf.pages) < 1:
            raise ValueError('Invalid output')
    generated.rename(JOB / 'output.pdf')


def main():
    signal.signal(signal.SIGALRM, deadline)
    signal.alarm(105 if sys.argv[1:] == ['render'] else 30)
    if sys.argv[1:] == ['render']:
        render()
        return
    if len(sys.argv) != 3 or sys.argv[1] != 'validate' or sys.argv[2] not in {'application/pdf', 'image/png', 'image/jpeg'}:
        raise ValueError('Invalid worker mode')
    file = JOB / 'upload.bin'
    if not file.is_file() or not 0 < file.stat().st_size <= MAX_BYTES:
        raise ValueError('Upload size')
    mime = sys.argv[2]
    if mime == 'application/pdf':
        validate_pdf(file)
    else:
        validate_image(file, mime)
    print(json.dumps({'mime': mime}))


if __name__ == '__main__':
    try:
        main()
    except Exception:
        # Do not expose filenames, parsed content, library diagnostics or host details.
        sys.exit(42)
