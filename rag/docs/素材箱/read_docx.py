from docx import Document

doc = Document(r"C:\Users\R\Desktop\zsk\AI知识库搭建需求表.docx")
for p in doc.paragraphs:
    if p.text.strip():
        print("P:", p.text)
for ti, table in enumerate(doc.tables):
    print(f"=== 表格 {ti} ===")
    for row in table.rows:
        cells = [c.text.strip().replace("\n", " / ") for c in row.cells]
        print(" | ".join(cells))
