# /// script
# dependencies = ["pypdf"]
# ///
import sys

from pypdf import PdfWriter
from pypdf.generic import ArrayObject, NameObject

writer = PdfWriter(clone_from=sys.argv[1])
for page in writer.pages:
    annotations = page.get("/Annots")
    if annotations is None:
        continue
    remove = set()
    for ref in annotations:
        annotation = ref.get_object()
        if annotation.get("/Subtype") == "/Text" and annotation.get("/T") == "www.princexml.com" and annotation.get("/Subj") == "Prince - Non-commercial License":
            remove.add(ref.idnum)
            if "/Popup" in annotation:
                remove.add(annotation.raw_get("/Popup").idnum)
    if remove:
        page[NameObject("/Annots")] = ArrayObject(ref for ref in annotations if ref.idnum not in remove)

writer.write(sys.argv[2])