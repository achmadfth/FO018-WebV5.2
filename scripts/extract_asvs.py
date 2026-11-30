from pathlib import Path
import re,json,hashlib
import pymupdf
ROOT=Path(__file__).resolve().parents[1]
SOURCE=Path(r'C:\Users\Donny RD\Downloads\Telegram Desktop\OWASP_Application_Security_Verification_Standard_5.0.0_en.pdf')
with pymupdf.open(SOURCE) as pdf:
    txt='\n'.join(p.get_text() for p in pdf)
pattern=re.compile(r'(?m)^(\d+\.\d+\.\d+)\s*\n(Verify[\s\S]*?)\n([123])\s*\n')
requirements=[]
for m in pattern.finditer(txt):
    requirements.append({'id':'v5.0.0-'+m[1],'level':int(m[3]),'requirement':re.sub(r'\s+',' ',m[2]).strip()})
assert len({r['id'] for r in requirements})==len(requirements)
assert len(requirements)==345, len(requirements)
out=ROOT/'docs';out.mkdir(exist_ok=True)
(out/'asvs-source.json').write_text(json.dumps({'version':'5.0.0','release':'May 2025','source':'User-supplied OWASP PDF','sha256':hashlib.sha256(SOURCE.read_bytes()).hexdigest(),'requirements':requirements},ensure_ascii=False,indent=2),encoding='utf-8')
print('Extracted exact PDF requirements:',len(requirements))
