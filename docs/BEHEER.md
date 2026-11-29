# Beheer en overdracht

## Stand op 29 november 2026

De GitHub-organisatie 3012WD heeft een zelfstandig verenigingsaccount als eigenaar. De websitecode staat in de openbare repository website. De afgeschermde repository website-inhoud bevat de vrijgavelijst, teksten, bronmateriaal en webmedia. De oude omgeving blijft beschikbaar tot de goedgekeurde omschakeling en herstelcontrole.

Het Cloudflare-account van de vereniging heeft een eigen workers.dev-subdomein, een eigen Access-team en afzonderlijke Europese D1-databases voor ontwikkeling en productie. De afgeschermde ontwikkelwerkplaats heeft als adres [3012WD ontwikkeling](https://3012wd-ontwikkeling.3012wd.workers.dev/beheer/werkplaats/). Open een pagina en kies onderaan **Pagina bewerken**. Cloudflare Access controleert de redactie-identiteit en de Worker controleert de rol bij iedere aanvraag. Persoonlijke toegangslijsten, Apps Script-identificaties, toegangssleutels en herstelmateriaal horen in het besloten beheer.

## Publiceren en herstellen

De publicatie-app van de vereniging mag alleen de websiteworkflow starten. Een wijziging van de gepubliceerde inhoud activeert de overeenkomstige bouw. De bouw leest de privé-inhoud met een tijdelijk token op één repository. Alleen de publieke map dist gaat naar GitHub Pages. De bronpagina’s en de technische redactiebestanden van de werkplaats gaan uitsluitend naar de beveiligde Worker. De productieomgeving wordt de eerste keer vrijgegeven met de repositoryvariabele PRODUCTIE_VRIJGEGEVEN na goedkeuring van het bestuur.

**Concept bewaren** slaat wijzigingen privé op. **Publiceren** laat de site opbouwen en **Vorige versie herstellen** zet de gekozen versie als concept terug. Publiceer dat concept om een bezoekersversie te herstellen. Controleer de status van de bouw in GitHub Actions. Een mislukte bouw kan opnieuw gestart worden vanuit de bijbehorende branch.

## Toegang en vrijgave

De GitHub Apps voor webredactie en publicatie zijn eigendom van de organisatie. Webredactie heeft inhoudsrechten op website-inhoud. Publicatie heeft Actions-rechten op website. De tijdelijke inrichtingsapp is tot die twee projectrepositories beperkt en wordt na inrichting ingetrokken. De sleutels en de Cloudflare-tokens op de beheercomputer zijn versleuteld voor de Windows-gebruiker. Een verenigingsbeheerder kan via de eigen dashboards zelfstandig nieuwe sleutels uitgeven.

De opdrachtgever koos één persoonlijke tester met de rol redacteur. Die toetst zelfstandig beeld, tekst, toevoegen, verslepen, publiceren en herstellen op ontwikkeling. De hoofdredactie toetst pagina’s aanmaken en verplaatsen, menuzichtbaarheid en interne toegang. Registreer de datum en hun bevindingen vóór de livegang.

Het bestuur beslist over de domeinomschakeling en de eerste nieuwsbrief. De opdrachtgever bewaart de oude Google Site privé en zet haar zelf offline. Na de livecontrole verwijdert een bevoegde beheerder de oude proefdiensten en beëindigt de persoonlijke projecttoegang van dj-ellen.


## Online controle van 29 november 2026

De technische toets met de verenigingsidentiteit doorliep aanmelden, concept bewaren, publiceren, de bezoekerspagina openen en de eerdere welkomsttekst herstellen. De besloten ontwikkeling gebruikt een eigen Firebase-project en een Europese D1-database. De nieuwsbrief heeft een afzonderlijk Google-register. De testdienst accepteert alleen de beveiligde Worker en het interne verenigingsadres. De Keys van Cloudflare-beheer en -uitrol vervallen respectievelijk op 29 december 2026 en 29 november 2027. Google bewaart het register onder de verenigingsidentiteit.
