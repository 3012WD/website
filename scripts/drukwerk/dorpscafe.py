"""Maakt drukwerk en webbeeld uit het actuele goedgekeurde CMS-record."""
import argparse
import io
import json
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from xml.etree import ElementTree

from fontTools.pens.basePen import BasePen
from fontTools.svgLib.path import parse_path
from fontTools.ttLib import TTFont as BronFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image, ImageOps
import pypdfium2
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

PROJECT = Path(__file__).resolve().parents[2]
PUBLIEK = PROJECT / "public"
UIT = PUBLIEK / "affiches" / "dorpscafe-2026"
QR = "https://www.3012wd.be/agenda/dorpscafe-2026/"
W, H = A4
GROEN = "#244A39"
BAKSTEEN = "#963E29"
PAPIER = "#FBF5E5"
WEEK = ["maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag", "zondag"]
MAAND = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"]


def lettertype(bron, naam, gewicht):
    with BronFont(PUBLIEK / "letters" / bron) as font:
        font = instantiateVariableFont(font, {"wght": gewicht}, inplace=True)
        font.flavor = None
        font.recalcTimestamp = False
        data = io.BytesIO()
        font.save(data)
        data.seek(0)
        pdfmetrics.registerFont(TTFont(naam, data))


class Kaartpen(BasePen):
    def __init__(self, pad):
        super().__init__(None)
        self.pad = pad

    def _moveTo(self, p): self.pad.moveTo(*p)
    def _lineTo(self, p): self.pad.lineTo(*p)
    def _curveToOne(self, a, b, c): self.pad.curveTo(*a, *b, *c)
    def _closePath(self): self.pad.close()


def kaartlogo(pdf, x, boven, hoogte):
    svg = ElementTree.parse(PUBLIEK / "identiteit" / "kaartmerk.svg")
    pdf.saveState()
    pdf.translate(x, H - boven)
    pdf.scale(hoogte / 150, -hoogte / 150)
    pdf.setLineCap(1)
    pdf.setLineJoin(1)
    for lijn in svg.getroot().iter("{http://www.w3.org/2000/svg}path"):
        info = lijn.attrib
        pad = pdf.beginPath()
        parse_path(info["d"], Kaartpen(pad))
        kleur = info.get("fill", "none")
        if kleur != "none": pdf.setFillColor(HexColor(kleur))
        pdf.setStrokeColor(HexColor(info.get("stroke", GROEN)))
        pdf.setLineWidth(float(info.get("stroke-width", 1)))
        streep = info.get("stroke-dasharray", "")
        pdf.setDash([float(getal) for getal in streep.split()] if streep else [])
        pdf.drawPath(pad, fill=int(kleur != "none"), stroke=int("stroke" in info))
    pdf.restoreState()


def tekst(pdf, waarde, x, basis, font, maat, kleur, maxbreedte):
    if pdfmetrics.stringWidth(waarde, font, maat) > maxbreedte:
        raise ValueError("De affichetekst past niet in het gekozen vak: " + waarde)
    pdf.setFillColor(HexColor(kleur))
    pdf.setFont(font, maat)
    pdf.drawString(x, H - basis, waarde)


def regels(waarde, font, maat, breedte):
    uit = []
    for woord in waarde.split():
        langere = (uit[-1] + " " + woord) if uit else woord
        if uit and pdfmetrics.stringWidth(langere, font, maat) <= breedte:
            uit[-1] = langere
        else: uit.append(woord)
    return uit


def beeldvak(pdf, beeld, x, boven, breedte, hoogte, inhoudsmap):
    bestand = beeld["bestand"].lstrip("/")
    if bestand.startswith("media/"):
        beeldmap = inhoudsmap / "public" / "media"
        bestand = bestand.removeprefix("media/")
    elif bestand.startswith("illustraties/"):
        beeldmap = PUBLIEK / "illustraties"
        bestand = bestand.removeprefix("illustraties/")
    else:
        raise ValueError("Kies een redactioneel beeld voor de affiche.")
    bron = (beeldmap / bestand).resolve()
    if beeldmap.resolve() not in bron.parents or bron.suffix.lower() not in {".webp",".png",".jpg",".jpeg",".avif"}:
        raise ValueError("Ongeldige redactiemedia voor de affiche.")
    centrum = {"midden": (.5, .5), "boven": (.5, 0), "onder": (.5, 1),
               "links": (0, .5), "rechts": (1, .5)}[beeld.get("uitsnede", "midden")]
    with Image.open(bron) as foto:
        foto = ImageOps.fit(ImageOps.exif_transpose(foto).convert("RGB"), (round(breedte*5), round(hoogte*5)), Image.Resampling.LANCZOS, centering=centrum)
        jpeg = io.BytesIO()
        foto.save(jpeg, "JPEG", quality=95, subsampling=0)
        jpeg.seek(0)
        pdf.drawImage(ImageReader(jpeg), x, H-boven-hoogte, width=breedte, height=hoogte)


def qr(pdf, x, boven, zijde):
    widget = QrCodeWidget(QR, barLevel="M")
    widget.qr.make()
    raster = widget.qr.modules
    stil = 4
    module = zijde / (len(raster) + 2*stil)
    pdf.setFillColor(HexColor("#FFFFFF"))
    pdf.rect(x, H-boven-zijde, zijde, zijde, fill=1, stroke=0)
    pdf.setFillColor(HexColor("#12241B"))
    pad = pdf.beginPath()
    for y, rij in enumerate(raster):
        for col, gevuld in enumerate(rij):
            if gevuld:
                pad.rect(x+(col+stil)*module,H-boven-(y+stil+1)*module,module,module)
    pdf.drawPath(pad, stroke=0, fill=1)


def maak_pdf(doel, data, inhoudsmap):
    pdf = canvas.Canvas(str(doel),pagesize=A4,invariant=1,pageCompression=1)
    pdf.setTitle(data["titel"]+" – 3012WD")
    pdf.setAuthor("vzw 3012WD")
    pdf.setSubject("Dorpsactiviteit in Wilsele-Dorp. Illustraties naar het beeldarchief van 3012WD.")
    pdf.setFillColor(HexColor(PAPIER))
    pdf.rect(0,0,W,H,fill=1,stroke=0)
    m = 32
    kaartlogo(pdf,m,22,42)
    tekst(pdf,"3012WD",m+33,43,"Kop",20,GROEN,150)
    tekst(pdf,"Wilsele-Dorp",m+34,59,"Tekst",10,GROEN,260)
    dag = date.fromisoformat(data["datum"])
    maand = MAAND[dag.month-1]
    prijs = data.get("toegang","")
    if prijs:
        prijsbreedte = pdfmetrics.stringWidth(prijs,"Vet",16)+25
        pdf.setFillColor(HexColor("#F0D38A"))
        pdf.roundRect(W-m-prijsbreedte,H-60,prijsbreedte,30,15,fill=1,stroke=0)
        tekst(pdf,prijs,W-m-prijsbreedte+12.5,50,"Vet",16,GROEN,prijsbreedte-22)
    titel = data["titel"]
    maat = min(98, (W-2*m)*100/pdfmetrics.stringWidth(titel,"Kop",100))
    tekst(pdf,titel,m-2,155,"Kop",maat,GROEN,W-2*m+1)
    plek, scheiding, adres = data["locatie"].partition(", ")
    tekst(pdf,plek,m,188,"Vet",24,BAKSTEEN,W-2*m)
    hoofdfoto = data["beeld"]
    # De petanquebaan en het interieur blijven twee afzonderlijke getekende aanzichten.
    selectie = [blok for blok in data["blokken"] if blok.get("type")=="beeld" and blok.get("opAffiche")]
    if len(selectie) != 1:
        raise ValueError("Selecteer in het evenement één galerijbeeld als tweede affichebeeld.")
    tuin = selectie[0]
    # Beide volledige tekeningen blijven herkenbaar, ook op een gewone A4-afdruk.
    beeldvak(pdf,hoofdfoto,m,208,364,273,inhoudsmap)
    tweede_breedte = 202
    tweede_x = W-m-tweede_breedte
    pdf.setFillColor(HexColor(PAPIER))
    pdf.rect(tweede_x-4,H-474,tweede_breedte+8,164,stroke=0,fill=1)
    beeldvak(pdf,tuin["beeld"],tweede_x,315,tweede_breedte,151.5,inhoudsmap)
    bijschrift = tuin.get("bijschrift") or ""
    for i, regel in enumerate(regels(bijschrift, "Vet", 11, tweede_breedte)):
        if i > 1:
            raise ValueError("Het bijschrift bij het tweede affichebeeld is te lang.")
        tekst(pdf,regel,tweede_x,494+i*12,"Vet",11,BAKSTEEN,tweede_breedte)
    pdf.setFillColor(HexColor(GROEN))
    pdf.rect(0,H-602,W,92,fill=1,stroke=0)
    datumschrift=f"{WEEK[dag.weekday()].capitalize()} {dag.day} {maand} {dag.year}"
    tekst(pdf,datumschrift,m,552,"Kop",29,PAPIER,W-2*m)
    uren = [u.removesuffix(":00").replace(":",".") for u in [data["aanvang"],data.get("einde")] if u]
    tijd = " tot ".join(uren)+" uur"
    status = "" if data["status"]=="gepland" else "  ·  "+data["status"].upper()
    tekst(pdf,tijd+status,m,582,"Vet",23,"#F2D490",W-2*m)
    tekst(pdf,adres if scheiding else plek,m,637,"Vet",20,GROEN,W-2*m)
    inhoud = []
    for onderdeel in data.get("programma") or []:
        gecombineerd = (inhoud[-1] + "  •  " + onderdeel) if inhoud else onderdeel
        if inhoud and pdfmetrics.stringWidth(gecombineerd,"Tekst",16) <= W-2*m:
            inhoud[-1] = gecombineerd
        else:
            inhoud.extend(regels(onderdeel,"Tekst",16,W-2*m))
    if len(inhoud)>2: raise ValueError("Het programma is te lang voor de affiche.")
    for i,regel in enumerate(inhoud):
        tekst(pdf,regel,m,674+i*23,"Tekst",16,GROEN,W-2*m)
    uitnodiging = regels(data["intro"],"Vet",16,W-2*m)
    if len(uitnodiging)>2: raise ValueError("De uitnodiging is te lang voor de affiche.")
    for i,regel in enumerate(uitnodiging):
        tekst(pdf,regel,m,717+i*20,"Vet",16,BAKSTEEN,W-2*m)
    pdf.setStrokeColor(HexColor("#CFBC95"))
    pdf.setLineWidth(1)
    pdf.line(m,H-750,W-m,H-750)
    qr(pdf,W-m-73,757,73)
    tekst(pdf,"Bekijk de activiteit online",m,782,"Vet",15,GROEN,W-2*m-80)
    tekst(pdf,QR.removeprefix("https://"),m,807,"Tekst",15,GROEN,W-2*m-80)
    pdf.linkURL(QR,(m,H-820,W-m,H-755),relative=1,thickness=0)
    pdf.showPage()
    pdf.save()


def main():
    argumenten = argparse.ArgumentParser(description=__doc__)
    argumenten.add_argument("--inhoudsmap", type=Path, default=PROJECT,
                            help="Map met de vrijgegeven redactie-inhoud en public/media.")
    inhoudsmap = argumenten.parse_args().inhoudsmap.resolve()
    inhoud = json.loads((inhoudsmap / "redactie/activiteiten/dorpscafe-2026.json").read_text(encoding="utf-8"))
    if inhoud.get("oefening"): raise ValueError("Oefeninhoud mag niet op de dorpsaffiche.")
    lettertype("bricolage-grotesque.woff2","Kop",800)
    lettertype("dm-sans.woff2","Vet",700)
    lettertype("dm-sans.woff2","Tekst",400)
    UIT.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(dir=UIT) as tijdelijk:
        werk=Path(tijdelijk)
        maak_pdf(werk / "dorpscafe-a4.pdf", inhoud, inhoudsmap)
        with pypdfium2.PdfDocument(werk / "dorpscafe-a4.pdf") as document:
            pagina=document[0]
            bitmap=pagina.render(scale=1500/W)
            poster = bitmap.to_pil().convert("RGB")
            poster.save(werk / "dorpscafe-web.png", optimize=True)
            poster.thumbnail((600, 849), Image.Resampling.LANCZOS)
            poster.save(werk / "dorpscafe-voorbeeld.webp", quality=88, method=6)
            bitmap.close()
            pagina.close()
        for bestand in werk.iterdir(): bestand.replace(UIT / bestand.name)


if __name__ == "__main__":
    main()
