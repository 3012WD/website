# Beheer en overdracht

## Stand op 29 november 2026

De GitHub-organisatie 3012WD heeft een zelfstandig verenigingsaccount als eigenaar. De websitecode staat in de openbare repository website. De afgeschermde repository website-inhoud bevat de vrijgavelijst, teksten, bronmateriaal en webmedia. De oude omgeving blijft beschikbaar tot de goedgekeurde omschakeling en herstelcontrole.

Het Cloudflare-account van de vereniging heeft een eigen workers.dev-subdomein, een eigen Access-team en afzonderlijke Europese D1-databases voor ontwikkeling en productie. De afgeschermde ontwikkelwerkplaats heeft als adres [3012WD ontwikkeling](https://3012wd-ontwikkeling.3012wd.workers.dev/beheer/werkplaats/). Open een pagina en kies onderaan **Pagina bewerken**. Cloudflare Access controleert de redactie-identiteit en de Worker controleert de rol bij iedere aanvraag. Persoonlijke toegangslijsten, Apps Script-identificaties, toegangssleutels en herstelmateriaal horen in het besloten beheer.

## Publiceren en herstellen

De publicatie-app van de vereniging mag alleen de websiteworkflow starten. Een wijziging van de gepubliceerde inhoud activeert de overeenkomstige bouw. De bouw leest de privé-inhoud met een tijdelijk token op één repository. Alleen de publieke map dist gaat naar GitHub Pages. De bronpagina’s en de technische redactiebestanden van de werkplaats gaan uitsluitend naar de beveiligde Worker. De productieomgeving wordt de eerste keer vrijgegeven met de repositoryvariabele PRODUCTIE_VRIJGEGEVEN na goedkeuring van het bestuur.

**Concept bewaren** slaat wijzigingen privé op. **Publiceren** laat de site opbouwen en **Vorige versie herstellen** zet de gekozen versie als concept terug. Publiceer dat concept om een bezoekersversie te herstellen. Controleer de status van de bouw in GitHub Actions. Een mislukte bouw kan opnieuw gestart worden vanuit de bijbehorende branch.

## Toegang en vrijgave

De GitHub Apps voor webredactie en publicatie zijn eigendom van de organisatie. Webredactie heeft inhoudsrechten op website-inhoud. Publicatie heeft Actions-rechten op website. Op 29 november 2026 is de tijdelijke installatie voor beide repositories ingetrokken. Vervolgens bevestigde GitHub dat de installatie afwezig is en dat de redactie- en publicatie-app elk alleen hun toegewezen repository bereiken. De sleutels en de Cloudflare-tokens op de beheercomputer zijn versleuteld voor de Windows-gebruiker. Een verenigingsbeheerder kan via de eigen dashboards zelfstandig nieuwe sleutels uitgeven.

De opdrachtgever koos één persoonlijke tester met de rol redacteur. Die toetst zelfstandig beeld, tekst, toevoegen, verslepen, publiceren en herstellen op ontwikkeling. De hoofdredactie toetst pagina’s aanmaken en verplaatsen, menuzichtbaarheid en interne toegang. Registreer de datum en hun bevindingen vóór de livegang.

Het bestuur beslist over de domeinomschakeling en de eerste nieuwsbrief. De opdrachtgever bewaart de oude Google Site privé en zet haar zelf offline. Na de livecontrole verwijdert een bevoegde beheerder de oude proefdiensten en beëindigt de persoonlijke projecttoegang van dj-ellen.


## Online controle van 29 november 2026

De technische toets met de verenigingsidentiteit doorliep aanmelden, een concept bewaren, publiceren en het resultaat op de bezoekerspagina lezen. Daarna is de eerdere welkomsttekst hersteld en opnieuw gepubliceerd. De lokale beeldvergelijking van de startpagina gaf dezelfde pixels in de editor en de bezoekersweergave bij 390 en 1440 px. Beeldvervanging, uitsnede en verplaatsen zijn afzonderlijk in de browser getoetst. De automatische controles tellen 43 geslaagde tests. [Publicatie](https://github.com/3012WD/website/actions/runs/46265014691) · [Herstel](https://github.com/3012WD/website/actions/runs/46265509320)

In het buurtportaal is met het bevestigde verenigingsaccount een fictieve activiteit ingediend en goedgekeurd. De activiteit verscheen in de gewone dorpsagenda en op de detailpagina. Na **Van de site halen** verdween ze uit de agenda en gaf het oorspronkelijke adres de melding ‘Deze bijdrage is niet beschikbaar’. De gids op ontwikkeling toont de 30 bestaande openbare verenigingsvermeldingen. De ontwikkelsite bereikt de eigen portaal-Worker via een interne Cloudflare-koppeling. [Portaaluitrol](https://github.com/3012WD/website/actions/runs/46268563525)

De nieuwsbrief op ontwikkeling gebruikt een eigen Google-spreadsheet en Apps Script-publicatie onder het verenigingsaccount. De initialisatie slaagde na het weglaten van de door Google geweigerde landinstelling. Inschrijving, ontvangst van de bevestigingsmail, bevestiging, ontvangst van de afmeldmail en afmelding zijn via de ontwikkelsite doorlopen. Een herhaalde afmeldlink werd geweigerd. Het productieformulier staat afzonderlijk ingesteld in de GitHub-omgeving main. Uitsluitend de branch main heeft daar toegang.

## Eigendom en resterende controles

| Dienst | Gecontroleerd | Volgende handeling |
| --- | --- | --- |
| GitHub | Het account 3012WD-beheer heeft de eigenaarsrol aanvaard. De organisatie bezit de code, private inhoud en redactie- en publicatie-apps. | Demonstreer met een aangewezen beheerder zelfstandig herstel voordat de eerdere eigenaar wordt verwijderd. |
| Cloudflare en Firebase | De vereniging heeft een eigen Cloudflare-account, Access en aparte Europese D1-databases. De Firebase-projecten wd-ontwikkeling en wd-productie hebben afzonderlijke aanmeldconfiguraties. | Controleer de echte profielen, eigenaarsrechten en bestanden vóór de productievrijgave. Het beheertoken vervalt op 29 december 2026 en het uitroltoken op 29 november 2027. |
| Google | De vereniging beheert Gmail, het bronmateriaal in Drive en Photos, de nieuwsbriefregisters en het nieuwe ontwikkelscript. Het overzicht Mijn triggers onder het verenigingsaccount toont twee formuliertriggers en twee uitgeschakelde tijdtriggers. Google toonde geen projectnamen in dit overzicht. | Vergelijk de laatste reacties uit de oude Forms en Sheets met het private register. Identificeer de oude triggers per bron voordat ze na de livecontrole worden opgeruimd. |
| Domein en DNS | DNS Belgium vermeldt Vimexx als registrar van 3012wd.be. De opdrachtgever bevestigt dat Raf het domein nog beheert. De actieve Cloudflare-zone staat in de eerdere omgeving. | Controleer met Raf de domeinhouder en het hersteladres voor dit ene domein. Bevestig toegang voor de vereniging en neem de volledige DNS-zone met de mailrecords over bij de goedgekeurde omschakeling. |

GitHub Pages gebruikt GitHub Actions als publicatiebron. Op 29 november gaf het nieuwe Pages-adres nog HTTP 404 en stond er geen eigen domein ingesteld. Op het ontwikkeladres ging een bezoek zonder sessie naar de persoonlijke aanmelding. De nieuwste ontwikkelversie is met een bevestigd buurtaccount gecontroleerd. [Geslaagde ontwikkeluitrol](https://github.com/3012WD/website/actions/runs/46269255248)

De praktijktest met de aangewezen redacteur en de vrijgave van het bestuur staan open. Leg vóór de omschakeling de goedgekeurde code- en inhoudsversies vast. Controleer het productieportaal en de gegevensmigratie en stel het definitieve domein in. De affichebouw gebruikt al het definitieve Dorpscafé-adres. Controleer na de omschakeling de QR-code, HTTPS, formulieren en herstel met de vereniging. Bewaar private bewijsstukken en herstelcodes in het afgeschermde beheer.

Voor de overdracht bij Vimexx zijn het huidige klantaccount, het klantaccount van de vereniging en de geregistreerde domeinhouder afzonderlijk van belang. Een wijziging van de houder van een .be-domein verloopt bij Vimexx via een interne verhuizing met kosten. Controleer eerst de houderfiche voor 3012wd.be en leg eventuele kosten aan de vereniging voor. [Uitleg van Vimexx voor .be](https://www.vimexx.be/help/welke-bijzonderheden-moet-ik-op-letten-bij-domeinnamen-per-tld)
