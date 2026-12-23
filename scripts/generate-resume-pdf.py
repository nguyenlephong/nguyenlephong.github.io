#!/usr/bin/env python3
"""Generate the public résumé: one A4 sheet, printed on both sides."""

from __future__ import annotations

import argparse
import html
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

try:
    import brotli  # noqa: F401  (fontTools needs it to read woff2)
    from fontTools.ttLib import TTFont as FontFile
    from fontTools.varLib.instancer import instantiateVariableFont
    from pypdf import PdfReader
    from reportlab.lib import colors
    from reportlab.lib.enums import TA_RIGHT
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.units import mm
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.platypus import (
        BaseDocTemplate,
        Frame,
        HRFlowable,
        PageBreak,
        PageTemplate,
        Flowable,
        Paragraph,
        Spacer,
        Table,
    )
except ImportError as error:
    raise SystemExit(
        "Missing resume PDF dependencies. Run: "
        "python3 -m pip install reportlab pypdf fonttools brotli"
    ) from error


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUTPUT = PROJECT_ROOT / "output/pdf/NguyenLePhong_Lead_Software_Engineer.pdf"
PUBLIC_OUTPUT = PROJECT_ROOT / "public/NguyenLePhong_Lead_Software_Engineer.pdf"
SITE_FONT = PROJECT_ROOT / "src/fonts/InterVariable-latin-vi.woff2"

# Teal is the site's accent, the deep end of PANTONE 14-4812 Aqua Splash (src/app/document.css).
# On the résumé it marks the one result of each entry and nothing else, so the eye can run down one column.
NAVY = colors.HexColor("#17324D")
TEAL = colors.HexColor("#157079")  # 5.8:1 on white
INK = colors.HexColor("#1B2631")
MUTED = colors.HexColor("#52606D")
RULE = colors.HexColor("#8795A3")  # dark enough for a laser printer

MARGIN_X = 15 * mm
MARGIN_TOP = 12 * mm
MARGIN_BOTTOM = 13 * mm
CONTENT_WIDTH = A4[0] - 2 * MARGIN_X
# Left column: dates and results. Right column: what was done.
GUTTER = 41 * mm
# Index in data["experience"] of the first role on the back of the sheet.
BACK_PAGE_START = 3


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    return parser.parse_args()


def load_resume_data() -> dict:
    command = [
        "node",
        "--experimental-strip-types",
        "--no-warnings",
        str(PROJECT_ROOT / "scripts/export-resume-data.mjs"),
    ]
    result = subprocess.run(
        command,
        cwd=PROJECT_ROOT,
        check=True,
        capture_output=True,
        text=True,
    )
    return json.loads(result.stdout)


def register_fonts() -> None:
    """Embed the site's own Inter, cut to the two weights the résumé uses."""
    with tempfile.TemporaryDirectory() as folder:
        for name, weight in (("Inter", 400), ("Inter-Bold", 650)):
            font = instantiateVariableFont(FontFile(SITE_FONT), {"wght": weight})
            font.flavor = None
            # ReportLab keys embedded fonts by PostScript name; two "Inter" files would collide.
            font["name"].setName(name, 6, 3, 1, 0x409)
            font["name"].setName(name, 6, 1, 0, 0)
            path = Path(folder) / f"{name}.ttf"
            font.save(path)
            pdfmetrics.registerFont(TTFont(name, str(path)))
    pdfmetrics.registerFontFamily(
        "Inter", normal="Inter", bold="Inter-Bold", italic="Inter", boldItalic="Inter-Bold"
    )


def escaped(value: object) -> str:
    return html.escape(str(value), quote=True)


def link(href: str, label: str) -> str:
    return f'<link href="{escaped(href)}">{escaped(label)}</link>'


def build_styles() -> dict[str, ParagraphStyle]:
    def style(name: str, size: float, leading: float, **options) -> ParagraphStyle:
        options.setdefault("fontName", "Inter")
        options.setdefault("textColor", INK)
        return ParagraphStyle(name, fontSize=size, leading=leading, **options)

    return {
        "name": style("Name", 28, 32, fontName="Inter-Bold", textColor=NAVY, leftIndent=-0.95),
        "headline": style("Headline", 10.8, 14.4, textColor=NAVY),
        "contact": style("Contact", 8.2, 11.8, textColor=MUTED, alignment=TA_RIGHT),
        "where": style("Where", 8.2, 11.8, textColor=MUTED),
        "summary": style("Summary", 12, 17.4, textColor=NAVY),
        "section": style("Section", 13, 16, fontName="Inter-Bold", textColor=NAVY),
        "role": style("Role", 13, 16, textColor=NAVY),
        "date": style("Date", 8.6, 14, textColor=MUTED),
        "label": style("Label", 9.5, 13.5, fontName="Inter-Bold", textColor=NAVY),
        "body": style("Body", 9.5, 13.5),
        "tech": style("Tech", 7.9, 11.4, textColor=MUTED),
    }


def row(left: Flowable, right: Paragraph, gap: float = 0) -> Table:
    # Drop the smaller text so both columns share a baseline. A large figure keeps to the top instead.
    drop = right.style.fontSize - left.style.fontSize if isinstance(left, Paragraph) else 0
    return Table(
        [[left, right]],
        colWidths=[GUTTER, CONTENT_WIDTH - GUTTER],
        style=[
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("TOPPADDING", (0, 0), (-1, -1), 0),
            ("TOPPADDING", (0, 0), (0, 0), max(drop, 0)),
            ("BOTTOMPADDING", (0, 0), (-1, -1), gap),
        ],
    )


class Figure(Flowable):
    """A result as tall as two lines of body text: capitals start level with line one, the unit sits by line two."""

    def __init__(self, figure: str, unit: str) -> None:
        super().__init__()
        self.figure, self.unit = figure, unit
        self.width, self.height = GUTTER, 27

    def draw(self) -> None:
        self.canv.setFillColor(TEAL)
        self.canv.setFont("Inter-Bold", 17.5)
        self.canv.drawString(-0.6, self.height - 15, f"{self.figure} ")  # the space keeps text extraction from gluing it to the unit
        self.canv.setFillColor(MUTED)
        self.canv.setFont("Inter", 7.8)
        self.canv.drawString(0, self.height - 25.4, self.unit)


def point_row(point: dict, styles: dict[str, ParagraphStyle]) -> Table:
    how = Paragraph(point["how"], styles["body"])
    if not point["unit"]:
        return row(Paragraph(escaped(point["figure"]), styles["label"]), how, 6)
    return row(Figure(point["figure"], point["unit"]), how, 6)


def rule() -> HRFlowable:
    return HRFlowable(width="100%", thickness=0.5, color=RULE, spaceBefore=10, spaceAfter=8)


def section_heading(title: str, styles: dict[str, ParagraphStyle]) -> list:
    return [rule(), Paragraph(escaped(title), styles["section"]), Spacer(1, 3)]


def job_block(job: dict, styles: dict[str, ParagraphStyle]) -> list:
    heading = f'<b>{escaped(job["company"])}</b>, {escaped(job["title"])}'
    stack = escaped(", ".join(job["technologies"]))
    press = ", ".join(link(item["href"], item["label"]) for item in job["links"])
    return [
        row(Paragraph(escaped(job["duration"]), styles["date"]), Paragraph(heading, styles["role"]), 2),
        row(Paragraph(f"Press: {press}" if press else "", styles["date"]), Paragraph(job["scope"], styles["body"]), 7),
        *(point_row(point, styles) for point in job["points"]),
        row(Paragraph("", styles["tech"]), Paragraph(stack, styles["tech"])),
    ]


def page_footer(canvas, document) -> None:
    canvas.saveState()
    canvas.setFont("Inter", 7.5)
    canvas.setFillColor(MUTED)
    if document.page > 1:
        canvas.drawString(MARGIN_X, 7 * mm, "Nguyen Le Phong, Lead Software Engineer")
    canvas.drawRightString(A4[0] - MARGIN_X, 7 * mm, f"{document.page} / 2")
    canvas.restoreState()


def generate_pdf(data: dict, output: Path) -> None:
    output.parent.mkdir(parents=True, exist_ok=True)
    register_fonts()
    styles = build_styles()
    document = BaseDocTemplate(
        str(output),
        pagesize=A4,
        title="Nguyen Le Phong - Lead Software Engineer Resume",
        author="Nguyen Le Phong",
        subject="Lead Software Engineer at Zalo PC, co-founder of BonBon Mobility",
        keywords="Lead Software Engineer, Engineering Manager, Tech Lead, Zalo PC, BonBon, LogiUP, TypeScript, React, Electron, Go",
    )
    frame = Frame(
        MARGIN_X,
        MARGIN_BOTTOM,
        CONTENT_WIDTH,
        A4[1] - MARGIN_TOP - MARGIN_BOTTOM,
        leftPadding=0,
        rightPadding=0,
        topPadding=0,
        bottomPadding=0,
    )
    document.addPageTemplates(PageTemplate(frames=[frame], onPageEnd=page_footer))

    contact = data["contact"]
    # Addresses are spelled out, so they still work on paper.
    contact_lines = [
        escaped(contact["phone"]),
        link(f'mailto:{contact["email"]}', contact["email"]),
        *(
            link(contact[key], contact[key].removeprefix("https://").removeprefix("www.").rstrip("/"))
            for key in ("portfolio", "linkedin", "github")
        ),
    ]
    header = Table(
        [[
            [Paragraph(escaped(data["name"]), styles["name"]), Spacer(1, 6.2), Paragraph(escaped(data["headline"]), styles["headline"]), Paragraph(escaped(data["where"]), styles["where"])],
            Paragraph("<br/>".join(contact_lines), styles["contact"]),
        ]],
        colWidths=[CONTENT_WIDTH - 58 * mm, 58 * mm],
        style=[
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("TOPPADDING", (0, 0), (0, 0), 0),
            ("TOPPADDING", (1, 0), (1, 0), 5.4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ],
    )
    story = [
        header,
        Paragraph(data["summary"], styles["summary"]),
        Spacer(1, 4),
        Paragraph(f'8+ years of experience. Open to {escaped(data["openTo"])}', styles["where"]),
    ]
    for index, job in enumerate(data["experience"]):
        if index == BACK_PAGE_START:
            story.append(PageBreak())
        else:
            story.append(rule())
        story.extend(job_block(job, styles))
    story.extend(section_heading("Earlier", styles))
    for item in data["earlier"]:
        title = f', {escaped(item["title"])}' if item["title"] else ""
        heading = f'<font color="#17324D"><b>{escaped(item["company"])}</b>{title}</font>, {escaped(item["duration"])}'
        story.append(point_row({**item, "how": f'{heading}<br/>{item["how"]}'}, styles))
    for title, items in (("Skills", data["skills"]), ("Also", data["also"])):
        story.extend(section_heading(title, styles))
        story.extend(
            row(Paragraph(escaped(item["label"]), styles["label"]), Paragraph(item["text"], styles["body"]), 4)
            for item in items
        )
    document.build(story)


def verify_pdf(output: Path) -> None:
    reader = PdfReader(str(output))
    pages = [re.sub(r"\s+", " ", page.extract_text() or "") for page in reader.pages]
    if len(pages) != 2:
        raise RuntimeError(f"Expected one A4 sheet (two pages), generated {len(pages)} pages")
    front = [
        "Lead Software Engineer",
        "8+ years",
        "Mar 2026 - Present",
        "sync success, from 43.7%",
        "PC message backup",
        "$500K",
        "Tasco Foundry Wash3000",
        "4.3M users",
        "8 developers and 3 QC",
    ]
    back = [
        "Tech Lead and system architect",
        "4-person engineering team",
        "Electron desktop app",
        "OAuth 2.1/OIDC",
        "PrimeData VN",
        "Best Rookie of the Year 2019",
        "Nong Lam University",
    ]
    missing = [text for text in front if text not in pages[0]] + [text for text in back if text not in pages[1]]
    if missing:
        raise RuntimeError(f"Generated resume is missing required text, or it moved to the other side: {missing}")


def main() -> None:
    args = parse_args()
    output = args.output.resolve()
    data = load_resume_data()
    generate_pdf(data, output)
    verify_pdf(output)

    PUBLIC_OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    if output != PUBLIC_OUTPUT.resolve():
        shutil.copy2(output, PUBLIC_OUTPUT)
    verify_pdf(PUBLIC_OUTPUT)

    print(f"Generated: {output.relative_to(PROJECT_ROOT)}")
    print(f"Published: {PUBLIC_OUTPUT.relative_to(PROJECT_ROOT)}")


if __name__ == "__main__":
    try:
        main()
    except (OSError, subprocess.CalledProcessError, RuntimeError) as error:
        print(f"Resume generation failed: {error}", file=sys.stderr)
        raise SystemExit(1) from error
