"""Consume one bounded document job at a time, with no network or Docker access."""
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
import sys
from tempfile import TemporaryDirectory
from time import sleep, time

QUEUE = Path('/queue')
JOB_NAME = re.compile(r'job-[A-Za-z0-9]{6}')
WORKER = Path(__file__).with_name('render_document.py')
MIMES = {'pdf': 'application/pdf', 'png': 'image/png', 'jpeg': 'image/jpeg'}
MAX_INPUT = 10 * 1024 * 1024
MAX_IMAGE_OUTPUT = 10 * 1024 * 1024


def execute(job, request):
    rendering = request == 'render'
    if not rendering and request not in MIMES:
        return 'error'
    source = job / 'input'
    if source.is_symlink() or not source.is_file() or not 0 < source.stat().st_size <= MAX_INPUT:
        return 'error' if rendering else 'invalid'
    with TemporaryDirectory(prefix='fo018-', dir='/tmp') as directory:
        scratch = Path(directory)
        shutil.copyfile(source, scratch / ('input.docx' if rendering else 'upload.bin'))
        args = ['render'] if rendering else ['validate', MIMES[request]]
        with subprocess.Popen([sys.executable, str(WORKER), *args], cwd=scratch,
                              stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                              stderr=subprocess.DEVNULL, start_new_session=True) as child:
            try:
                status = child.wait(timeout=110 if rendering else 34)
            except subprocess.TimeoutExpired:
                return 'error'
            finally:
                # Also terminate any converter descendant left behind by a killed wrapper.
                try:
                    os.killpg(child.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
        if status == 42 and not rendering:
            return 'invalid'
        if status != 0:
            return 'error'
        if rendering:
            shutil.copyfile(scratch / 'output.pdf', job / 'output.pdf')
        elif request != 'pdf':
            image = scratch / 'output.image'
            if image.is_symlink() or not image.is_file():
                return 'error'
            if not 0 < image.stat().st_size <= MAX_IMAGE_OUTPUT:
                return 'invalid'
            pending = job / 'output.image.tmp'
            try:
                shutil.copyfile(image, pending)
                pending.rename(job / 'output.image')
            finally:
                pending.unlink(missing_ok=True)
    return 'ok'


def consume(job):
    request = job / 'request'
    claimed = job / 'claimed'
    if claimed.exists() or request.is_symlink() or not request.is_file():
        return
    if request.stat().st_size > 6 or time() - request.stat().st_mtime > 120:
        return
    request.rename(claimed)
    try:
        result = execute(job, claimed.read_text(encoding='ascii'))
    except (OSError, ValueError):
        result = 'error'
    pending = job / 'result.tmp'
    with pending.open('x', encoding='ascii') as output:
        output.write(result)
    pending.rename(job / 'result')


def main():
    os.umask(0o077)
    if os.getuid() == 0 or not os.access(QUEUE, os.R_OK | os.W_OK | os.X_OK):
        raise SystemExit('Renderer requires a private writable queue and a non-root user.')
    while True:
        for job in QUEUE.iterdir():
            if JOB_NAME.fullmatch(job.name) and not job.is_symlink() and job.is_dir():
                try:
                    consume(job)
                except FileNotFoundError:
                    # The app removed a timed-out job; scratch data is already cleaned up.
                    continue
        sleep(0.15)


if __name__ == '__main__':
    main()
