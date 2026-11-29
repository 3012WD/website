# Affiche voor het Dorpscafé

De activiteit bepaalt de titel, datum, lokale uren, prijs, locatie, uitnodiging, het programma en de twee affichebeelden. Het openingsbeeld toont de kamers in de vernieuwde pastorij. Bij de galerijafbeelding van het petanquespel staat `opAffiche` ingeschakeld. Het bijschrift onder het tweede beeld komt uit datzelfde galerijblok. De originele foto’s en de beoordeling van het beeldgebruik worden bij de vereniging bewaard.

## Opnieuw maken

Start in de coderepository met Python 3.12. Geef als inhoudsmap de map met de vrijgegeven bestanden `redactie/activiteiten/dorpscafe-2026.json` en `public/media/` op.

```sh
python -m pip install -r scripts/drukwerk/requirements.txt
python scripts/drukwerk/dorpscafe.py --inhoudsmap ../3012WD-inhoud
```

Na de import van de vrijgegeven bestanden in een bouwomgeving volstaat `python scripts/drukwerk/dorpscafe.py`. Het programma maakt eerst alle versies in een tijdelijke map. Bij een te lang bijschrift of programma toont het een melding.

## Publicatie en controle

De [A4-affiche](../../public/affiches/dorpscafe-2026/dorpscafe-a4.pdf) bevat doorzoekbare tekst, ingebedde lettertypen, een aanklikbare link en een vector-QR-code met witte rand. Het [webbeeld](../../public/affiches/dorpscafe-2026/dorpscafe-web.png) is 1500 pixels breed. De [kleine webversie](../../public/affiches/dorpscafe-2026/dorpscafe-voorbeeld.webp) dient als aanklikbare illustratie op de evenementpagina.

Op alle versies staat hetzelfde definitieve adres afgedrukt. De digitale QR-controle van 29 november 2026 las dat adres terug uit de gerenderde A4, het webbeeld en de verkleining. Controleer na de domeinomschakeling dat de evenementpagina ook zonder aanmelden opent. Scan voor verspreiding een afdruk op ware grootte. [Definitieve evenementpagina](https://www.3012wd.be/agenda/dorpscafe-2026/)

De twee tekeningen zijn bewerkingen van beeldmateriaal van de vereniging. De afzonderlijke webbeelden bewaren hun XMP-gegevens. Het kaartmerk is de vectorversie van de verenigingskaart. De lettertypen Bricolage Grotesque en DM Sans hebben elk een bijgevoegde OFL-licentie. [Beeldbronnen](../../docs/BEELDTAAL.md#herkomst-per-beeldbestand) · [Kaartlogo](../../public/identiteit/kaartmerk.svg) · [Bricolage Grotesque](../../public/letters/bricolage-grotesque-OFL.txt) · [DM Sans](../../public/letters/dm-sans-OFL.txt)
