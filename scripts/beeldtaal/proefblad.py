"""Maak een lokaal proefblad om nieuwe illustraties aan de vaste huisstijl te toetsen."""
import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

STIJLBLAD = Path(__file__).resolve().parents[2] / "docs" / "beeldtaal" / "stijlreferentie.webp"
PAPIER = "#f6efdf"
INKT = "#263e32"
BREEDTE = 1040


def tegel(pad, breedte, hoogte, uitsnede=False):
    with Image.open(pad) as origineel:
        foto = ImageOps.exif_transpose(origineel).convert("RGB")
        if uitsnede:
            return ImageOps.fit(foto, (breedte, hoogte), method=Image.Resampling.LANCZOS)
        return ImageOps.pad(foto, (breedte, hoogte), method=Image.Resampling.LANCZOS, color=PAPIER)


def maak(beelden, uitvoer):
    blad = Image.new("RGB", (BREEDTE, 275 + 188 * len(beelden)), PAPIER)
    tekst = ImageDraw.Draw(blad)
    tekst.text((18, 10), "Vaste stijlreferentie van 3012WD", fill=INKT, font_size=18)
    blad.paste(tegel(STIJLBLAD, BREEDTE - 36, 200), (18, 37))
    for x, label in [(18, "Oorspronkelijke foto"), (328, "Nieuwe tekening"), (638, "Uitsnede in een beeldkop")]:
        tekst.text((x, 248), label, fill=INKT, font_size=16)
    for i, (bron, tekening) in enumerate(beelden):
        y = 280 + i * 188
        blad.paste(tegel(bron, 294, 167), (18, y))
        blad.paste(tegel(tekening, 294, 167), (328, y))
        blad.paste(tegel(tekening, 380, 100, uitsnede=True), (638, y + 33))
    blad.save(uitvoer)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--paar", nargs=2, metavar=("BRONFOTO", "TEKENING"), action="append", required=True)
    parser.add_argument("--uit", type=Path, required=True)
    args = parser.parse_args()
    maak(args.paar, args.uit)
