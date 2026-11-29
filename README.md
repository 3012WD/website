# 3012WD

Website voor het onafhankelijke bewonersplatform van Wilsele-Dorp. De site gebruikt Astro, een visuele bewerkstand en een afzonderlijke private inhoudsrepository.

## Werken aan de website

Open een pagina en kies onderaan **Pagina bewerken**. Klik tekst of een beeld aan, kies tussen twee secties **Blok toevoegen** of gebruik **Verslepen**. Met **Telefoon** bekijk je dezelfde pagina op een smal scherm. **Concept bewaren** houdt wijzigingen in de redactie. **Publiceren** geeft de nieuwe versie vrij voor de bouw van de betreffende omgeving.

De hoofdredactie beheert de structuur via **Pagina’s en menu’s**. De instelling **Tonen in menu** bepaalt de navigatie. **Publicatie** bepaalt of een pagina openbaar, een concept of uitsluitend intern is. De twaalf afgeschermde stukken van het dorpsarchief zijn alleen in de werkplaats van de hoofdredactie te raadplegen.

## Lokaal starten

Gebruik Node 24. Importeer eerst de inhoud uit de private checkout en maak de affiche volgens de drukwerkhandleiding. Voer daarna `npm ci`, `npm run build` en `npm run dev` uit. De lokale dienst bindt uitsluitend aan de loopbackinterface en toont bij het starten het adres van de bewerkstand. `PORT` kiest de poort. Met `WD_LOKALE_ROL=redacteur` toets je de beperkte redactierol. De lokale werkplaats bewaart wijzigingen onder de genegeerde map `.wd`. Voor een bouw inclusief het afgeschermde archief wijst `WD_INHOUD` naar de private inhoudscheckout. Importeer de goedgekeurde webinhoud met `node scripts/importeer-inhoud.mjs <inhoudsmap>`.

## Omgevingen

`dev` vormt de afgeschermde ontwikkelomgeving. `main` bouwt de productiesite voor GitHub Pages en de afzonderlijke beveiligde redactiedienst. De vereniging beslist over de eerste livegang op www.3012wd.be. Lees de actuele stand in [Beheer en overdracht](docs/BEHEER.md), de [werkafspraken](docs/PLAN.md) en het [besluitenregister](docs/BESLUITEN.md).

