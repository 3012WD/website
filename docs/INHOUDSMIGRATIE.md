# Inhoudsmigratie · 29 november 2026

## Publicatie en interne bewaring

In de Google Sites-editor is de verenigingsaccount geverifieerd. Alle 57 regels van de uitgeklapte paginaboom zijn gecontroleerd. Bij 12 vermeldt de editor uitdrukkelijk dat de pagina verborgen is in de navigatie. Deze 12 staan in de collectie **Intern dorpsarchief** van de private inhoudsrepository, met 16 interne beeldbestanden en drie oorspronkelijke insluitingen. De integrale matrix staat daar in `intern/migratiematrix.json`. De publieke repository bewaart de vrijgavelijst van de overige 45 bronnen. De generator, de zoekindex, gewone artikellinks en CMS-voorbeeldopslag gebruiken dezelfde openbare selectie. [Vrijgavelijst](../src/data/migratie.json)

De openbare functies Agenda, Privacy, Uitschrijven en Dorpscafé hebben zelfstandige ingangen. Vroegere functieadressen verwijzen naar die opvolgers. De overige verborgen pagina’s hebben geen openbare leesversie of doorverwijzing. De oude ingang voor foto’s wijst naar `/fotoalbums/`, die voor de verenigingengids naar `/verenigingen/`. Hoofdpagina, nieuwsbrief en de vier werkgroepen komen bij hun huidige functie uit. [Routebestemmingen](../src/lib/migratieroutes.mjs)

## Bijlagen, beelden en opnamen

- De tien openstaande insluitingen en 22 bronverwijzingen zijn opnieuw gecontroleerd. Alle negen bedoelde Google Photos-albums openden uitgelogd met een eigen albumtitel. Ze staan op `/fotoalbums/`. De nieuwe agenda vervangt de oude kalender. De nieuwe bezoekersroutes verzorgen inschrijven en uitschrijven. De vereniging beheert de oorspronkelijke formulieren in Google.
- Vijftig dossierstukken en verslagen hebben een lokale leesversie. Hiertoe behoren 31 notulen van WD Milieu, zeven partijvisies uit 2024, de gebundelde 17 vragen en antwoorden, de aanvullende antwoorden van Groen en N-VA, het voorwoord en budget van Open Vld, twee Bellefroid-nieuwsbrieven, Vijverdromen en de statuten uit de oprichtingsakte. Bij de gescande presentatie autodelen is de tekstelijke weergave per dia met het origineel vergeleken. Alle zeven begrotingsbladen zijn in HTML per 120 gevulde rijen te lezen en per blad als CSV beschikbaar. De cijfergegevens en prijzen in deze historische documenten hebben hun oorspronkelijke peildatum.
- De gedeelde map voor de politieke debatten bevat vier audiobestanden en twee aanvullende documenten. De twee delen uit 2012 en de twee delen uit 2018 zijn zowel in de verenigings-Drive als uitgelogd teruggevonden. De lokaal gehoste mono-MP3’s zijn per deel met het origineel op afspeelduur vergeleken. De speler downloadt de audio na een bezoekersactie. De drie verschillende videobronnen zijn op titel en publieke beschikbaarheid gecontroleerd. Interne voorbereidingsgesprekken blijven afgeschermd. [Audiospeler](../src/pages/opnamen/index.astro)
- De 34 oude beeldverwijzingen omvatten 16 beelden van verborgen pagina’s, negen bestandsminiaturen en negen eigenlijke beeld- of logo-elementen van openbare pagina’s. De eerste groep staat in het private CMS. De miniaturen zijn vervangen door leesbare verwijzingen naar de documenten. De andere beelden worden behandeld als dorpsillustratie, kaartmerk of historische affichegegevens. De tuin, de aanleg van het voedselbos, de petanquebaan en het voorstel voor het buurtcentrum zijn aan lokale bronbeelden getoetst. Schorenshof en Bellefroid zijn ook gecontroleerd op de Vlaamse winterorthofoto van 2024. De redactie bewaart de herkomst en de toepasselijke licenties bij de afzonderlijke beeldbestanden. [Beeldtaal](BEELDTAAL.md#herkomst-per-beeldbestand)
- Privéwoonadressen, contactgegevens van derden, persoonsgegevens uit de oprichterslijst en persoonlijke aanwezigheidslijsten horen in afgeschermde Google-opslag. De vier actuele verenigingscontacten zijn door de opdrachtgever uitdrukkelijk voor publicatie bevestigd. [Verenigingscontacten](../src/data/contacten.json)

**Eerdere publicatie.** Alle 57 oorspronkelijke pagina’s waren tijdens de vorige proef rechtstreeks opvraagbaar en opgenomen in de publieke codecommit `9c33410`. De huidige scheiding verhindert nieuwe publicatie van de twaalf verborgen originelen. Oudere Git-objecten, eerdere downloads en caches vallen buiten deze wijziging. Het bestuur en de technische beheerders beslissen afzonderlijk over eventuele sanering van die geschiedenis.

## Openbare bestemmingen

De betreffende werkgroep beoordeelt haar eigen bijdragen. WD Algemeen coördineert de hoofdsite en het verkiezingsarchief, WD Sociaal de activiteiten en het bestuur de formele verenigingsstukken. De tabel geeft de lokale leesversie. Waar een nieuwe functie bestaat, leidt de route ook daarheen.

| Bronpagina | Openbare leesversie | Behandeling |
| --- | --- | --- |
| 3012WD | `/dorp/3012wd/` | Welkomstalinea, kaartmerk en bevestigde aanspreekpunten. |
| Nieuwsbrief | `/dorp/3012wd/nieuwsbrief/` | Nieuwe nieuwsbriefroute. |
| Ontstaan & Visie | `/dorp/3012wd/ontstaan-visie/` | Beginselverklaring opgenomen in de tekst. |
| Contact | `/dorp/3012wd/contact/` | Vier geverifieerde contacten en het algemene adres. |
| Activiteiten | `/dorp/activiteiten/` | Openbare tekst, illustratie en lokale artikellinks. |
| Buurtmoestuin | `/dorp/activiteiten/buurtmoestuin/` | Drie plaatsgebonden tekeningen van de tuin. |
| Petanque | `/dorp/activiteiten/petanque/` | Getekende baan en rechtstreeks publiek album. |
| Foto's | `/dorp/activiteiten/fotos/` | Negen geverifieerde albums op /fotoalbums/. |
| Ons Dorp | `/dorp/in-ons-dorp/` | Openbare tekst, illustratie en lokale artikellinks. |
| Accommodaties | `/dorp/in-ons-dorp/accommodaties/` | Leesversie van de broninventaris van 2018. |
| Verenigingen | `/dorp/in-ons-dorp/verenigingen/` | Historische namenlijst en de nieuwe gids. |
| Werkgroepen | `/dorp/werkgroepen/` | Openbare tekst, illustratie en lokale artikellinks. |
| WD Milieu | `/dorp/werkgroepen/wd-milieu/` | Contactpersoon en lokaal voedselbosdossier. |
| Autodelen | `/dorp/werkgroepen/wd-milieu/autodelen/` | Leesversie van 44 dia’s. |
| Mobiliteit | `/dorp/werkgroepen/wd-milieu/mobiliteit/` | Oorspronkelijke publieke opname van de fietsactie. |
| Transitie | `/dorp/werkgroepen/wd-milieu/transitie/` | Openbare tekst, illustratie en lokale artikellinks. |
| Geluidsoverlast | `/dorp/werkgroepen/wd-milieu/geluidsoverlast/` | Openbare tekst, illustratie en lokale artikellinks. |
| Vijvers van Bellefroid | `/dorp/werkgroepen/wd-milieu/vijvers-van-bellefroid/` | Twee nieuwsbrieven en Vijverdromen. |
| Voedselbos | `/dorp/werkgroepen/wd-milieu/voedselbos/` | Tekening naar het eigen grondplan. |
| Verslagen | `/dorp/werkgroepen/wd-milieu/verslagen/` | Alle 31 notulen op datum. |
| WD Ruimte | `/dorp/werkgroepen/wd-ruimte/` | Historisch denkbeeld en getekend bovenaanzicht van de wijk. |
| Site Marie Thumas | `/dorp/werkgroepen/wd-ruimte/kolonel-begaultlaan/` | Openbare tekst, illustratie en lokale artikellinks. |
| WD Sociaal | `/dorp/werkgroepen/wd-sociaal/` | Openbare tekst, illustratie en lokale artikellinks. |
| WD Algemeen | `/dorp/werkgroepen/wd-algemeen/` | Vier debatopnamen en twee aanvullende documenten. |
| vzw 3012WD | `/dorp/werkgroepen/vzw-3012wd/` | Statutentekst; privégegevens van de oprichters en aanstellingslijst afgeschermd. |
| Verkiezingen Leuven 2024 | `/dorp/werkgroepen/verkiezingen-2024/` | Debatvideo en zeven lokale partijvisies. |
| Verkiezingen 2018 | `/dorp/werkgroepen/verkiezingen-2018/` | Audio, video, affichegegevens, vragenbundel, voorwoord en budget. |
| 0. Publieksvragen | `/dorp/werkgroepen/verkiezingen-2018/0-publieksvragen/` | Antwoorden van Groen en N-VA. |
| 1. Buurtcentrum | `/dorp/werkgroepen/verkiezingen-2018/1-buurtcentrum/` | Openbare tekst, illustratie en lokale artikellinks. |
| 2. Pleintjes | `/dorp/werkgroepen/verkiezingen-2018/2-pleintjes/` | Openbare tekst, illustratie en lokale artikellinks. |
| 3. Vergaderruimte | `/dorp/werkgroepen/verkiezingen-2018/3-vergaderruimte/` | Openbare tekst, illustratie en lokale artikellinks. |
| 4. Jongeren | `/dorp/werkgroepen/verkiezingen-2018/4-jongeren/` | Openbare tekst, illustratie en lokale artikellinks. |
| 5. Scholen | `/dorp/werkgroepen/verkiezingen-2018/5-scholen/` | Openbare tekst, illustratie en lokale artikellinks. |
| 6. Handel | `/dorp/werkgroepen/verkiezingen-2018/6-handel/` | Openbare tekst, illustratie en lokale artikellinks. |
| 7. Van Eyck-site | `/dorp/werkgroepen/verkiezingen-2018/7-van-eyck-site/` | Openbare tekst, illustratie en lokale artikellinks. |
| 8. Woonvormen | `/dorp/werkgroepen/verkiezingen-2018/8-woonvormen/` | Openbare tekst, illustratie en lokale artikellinks. |
| 9. Zorgzaam WD | `/dorp/werkgroepen/verkiezingen-2018/9-zorgzaam-wd/` | Openbare tekst, illustratie en lokale artikellinks. |
| 10. Schorenshof | `/dorp/werkgroepen/verkiezingen-2018/10-schorenshof/` | Openbare tekst, illustratie en lokale artikellinks. |
| 11. Mobiliteit | `/dorp/werkgroepen/verkiezingen-2018/11-mobiliteit/` | Openbare tekst, illustratie en lokale artikellinks. |
| 12. Verbinding | `/dorp/werkgroepen/verkiezingen-2018/12-verbinding/` | Openbare tekst, illustratie en lokale artikellinks. |
| 13. Participatie | `/dorp/werkgroepen/verkiezingen-2018/13-participatie/` | Openbare tekst, illustratie en lokale artikellinks. |
| 14. WD in Leuven | `/dorp/werkgroepen/verkiezingen-2018/14-wd-in-leuven/` | Openbare tekst, illustratie en lokale artikellinks. |
| 15. Overkapping ring | `/dorp/werkgroepen/verkiezingen-2018/15-overkapping-ring/` | Openbare tekst, illustratie en lokale artikellinks. |
| 16. Vaartzone | `/dorp/werkgroepen/verkiezingen-2018/16-vaartzone/` | Openbare tekst, illustratie en lokale artikellinks. |
| 17. Groene rand | `/dorp/werkgroepen/verkiezingen-2018/17-groene-rand/` | Openbare tekst, illustratie en lokale artikellinks. |

## Overdracht

Bewaar nieuwe interne bronnen en ruwe documenten bij de vereniging. Voor publiek werk wijst de webredactie elke leesversie toe aan een openbare dossierpagina. De vaste oude paden en de vrijgavelijst voorkomen dat een naamswijziging de bereikbaarheid of zichtbaarheid verandert. Toets de publieke en de interne CMS-modus, bouw met het GitHub Pages-basispad en controleer de oude QR-bestemmingen van drukwerk afzonderlijk.

### Private inhoud synchroniseren

1. Controleer met `git remote get-url origin` in de afzonderlijke inhoudscheckout of deze verwijst naar `3012WD/websiteproef-inhoud`. Controleer bij GitHub dat de repository nog privé is. De volledige migratiematrix en interne bronnen horen thuis in deze checkout.
2. Controleer met `git status --short` en `git diff --stat` de verplaatsing van twaalf redactionele bestanden uit `redactie/dorp` naar `redactie/privaat-dorp`, de 45 publieke bronpagina’s, de 50 stukken en de map `intern`. De voor deze migratie toegevoegde redactionele illustratie staat onder `public/media/petanque-pastorijtuin.webp`.
3. Neem de inhoudswijzigingen in die private checkout op met `git add -A -- redactie/dorp redactie/privaat-dorp redactie/stukken intern public/media/petanque-pastorijtuin.webp`. Controleer `git diff --cached --stat` en publiceer de nagekeken inhoud op de gekoppelde `main`-tak. Andere redactionele wijzigingen kunnen afzonderlijk worden nagekeken.
4. De Pages-build gebruikt `node scripts/neem-proefinhoud-over.mjs <private-inhoudscheckout>`. Dit leest uitsluitend de vrijgegeven publicatiecollecties en media. Voer deze import lokaal uit in een schone sitecheckout omdat de lokale publicatiecollecties worden vervangen. De publieke site en het CMS-voorbeeld hebben na deze migratie beide 45 openbare dorpspagina’s en 50 stukken.

### Uitgevoerde controle op 29 november

De import uit de afgeschermde checkout en de build onder `/websiteproef/` zijn lokaal uitgevoerd. De controle bezocht 163 leesroutes, inclusief de afzonderlijke werkbladdelen, en vond alle 774 interne verwijzingen naar pagina’s, afbeeldingen en downloads. Van elk van de twaalf interne artikelen is een unieke tekstpassage gecontroleerd tegen de zoekpagina, de publieke redactiepagina, het voorbeeldmanifest en de JavaScript-bundels. De eigenlijke verborgen leesroutes ontbraken. Zes representatieve pagina’s zijn in Chrome op 390 pixels breedte geopend en gecontroleerd op werkende tekeningen en horizontale overloop.
