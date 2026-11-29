from pathlib import Path
import re
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import BaseDocTemplate, Frame, PageTemplate, Paragraph, Spacer, KeepTogether

ROOT = Path(r"D:\Hack the hackathon dec")
SOURCE = ROOT / "Cyber_Security_Privacy_MCQ_Bank.md"
OUTPUT = ROOT / "output" / "pdf" / "Cyber_Security_Privacy_MCQ_Bank.pdf"

styles = getSampleStyleSheet()
title = ParagraphStyle("Title", parent=styles["Title"], fontName="Helvetica-Bold", fontSize=19, leading=24,
                       alignment=TA_CENTER, textColor=colors.HexColor("#17365D"), spaceAfter=8)
subtitle = ParagraphStyle("Subtitle", parent=styles["Normal"], fontName="Helvetica", fontSize=9.5, leading=13,
                          alignment=TA_CENTER, textColor=colors.HexColor("#555555"), spaceAfter=14)
heading = ParagraphStyle("Heading", parent=styles["Heading2"], fontName="Helvetica-Bold", fontSize=13,
                         leading=17, textColor=colors.HexColor("#17365D"), spaceBefore=12, spaceAfter=7,
                         keepWithNext=True)
question = ParagraphStyle("Question", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=9.7,
                          leading=13, spaceBefore=6, spaceAfter=2)
choices = ParagraphStyle("Choices", parent=styles["Normal"], fontName="Helvetica", fontSize=9.1,
                         leading=12.4, leftIndent=7, spaceAfter=1)
answer = ParagraphStyle("Answer", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=8.9,
                        leading=12, leftIndent=7, textColor=colors.HexColor("#147A46"), spaceAfter=3)
body = ParagraphStyle("Body", parent=styles["Normal"], fontName="Helvetica", fontSize=9.5, leading=13,
                      spaceAfter=7)

def footer(canvas, doc):
    canvas.saveState()
    canvas.setStrokeColor(colors.HexColor("#D8E0EA"))
    canvas.line(doc.leftMargin, 14 * mm, A4[0] - doc.rightMargin, 14 * mm)
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(colors.HexColor("#666666"))
    canvas.drawString(doc.leftMargin, 9 * mm, "Cyber Security and Privacy - MCQ Bank")
    canvas.drawRightString(A4[0] - doc.rightMargin, 9 * mm, f"Page {doc.page}")
    canvas.restoreState()

def clean(text):
    return escape(text.replace("**", "").strip())

def build_story():
    lines = SOURCE.read_text(encoding="utf-8").splitlines()
    story = []
    index = 0
    while index < len(lines):
        line = lines[index].strip()
        if not line or line == "---":
            index += 1
            continue
        if line.startswith("# "):
            story.append(Paragraph(clean(line[2:]), title))
        elif line.startswith("Based on "):
            story.append(Paragraph(clean(line), subtitle))
        elif line.startswith("## "):
            story.append(Spacer(1, 2))
            story.append(Paragraph(clean(line[3:]), heading))
        elif re.match(r"^\d+\. \*\*", line):
            q = re.sub(r"^([0-9]+)\. \*\*(.*?)\*\*$", r"\1. \2", line)
            group = [Paragraph(clean(q), question)]
            index += 1
            while index < len(lines):
                nxt = lines[index].strip()
                if not nxt:
                    index += 1
                    continue
                if re.match(r"^\d+\. \*\*", nxt) or nxt.startswith("## ") or nxt == "---":
                    break
                if nxt.startswith("**Answer:"):
                    group.append(Paragraph(clean(nxt), answer))
                else:
                    group.append(Paragraph(clean(nxt), choices))
                index += 1
            story.append(KeepTogether(group))
            continue
        else:
            story.append(Paragraph(clean(line), body))
        index += 1
    return story

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
doc = BaseDocTemplate(str(OUTPUT), pagesize=A4, leftMargin=18*mm, rightMargin=18*mm, topMargin=17*mm, bottomMargin=20*mm,
                      title="Cyber Security and Privacy - MCQ Bank", author="Codex")
frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="body")
doc.addPageTemplates([PageTemplate(id="main", frames=[frame], onPage=footer)])
doc.build(build_story())
print(OUTPUT)
