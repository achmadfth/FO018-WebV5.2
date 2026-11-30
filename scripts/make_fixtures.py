from pathlib import Path
from PIL import Image
import pymupdf
root=Path(__file__).resolve().parents[1]/'artifacts'/'fixtures';root.mkdir(parents=True,exist_ok=True)
Image.new('RGB',(32,32),(31,78,61)).save(root/'valid.png')
Image.new('RGB',(32,32),(31,78,61)).save(root/'valid.jpg')
doc=pymupdf.open();page=doc.new_page();page.insert_text((72,72),'Lampiran sintetis FO-018. Bukan data pengguna.')
doc.save(root/'valid.pdf')
doc.xref_set_key(doc.pdf_catalog(),'OpenAction','<</S/JavaScript/JS(app.alert(1))>>')
doc.save(root/'active.pdf')
print('Created synthetic PNG/JPEG/PDF and active-content rejection fixture.')
