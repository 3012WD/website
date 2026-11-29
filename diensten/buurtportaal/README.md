# Buurtportaal

Bewoners loggen in met een eigen bevestigd e-mailadres. Een bewoner kan een activiteit voorstellen of het beheer van een profiel aanvragen. Een moderator beoordeelt de aanvraag. Na erkenning kan de bevoegde vertegenwoordiger het eigen profiel en de eigen activiteiten beheren. Overdracht of intrekking wordt op de server gecontroleerd.

Het portaal gebruikt Firebase Authentication, een Cloudflare Worker en een Europese D1-database per omgeving. De Worker controleert de identiteit bij Firebase en leest de persoonlijke rollen op de server. GET /publiek geeft uitsluitend de vrijgegeven gegevens. De besloten ontwikkelomgeving gebruikt een eigen Firebase-project, database en toegestane testidentiteiten. De productieaanmelding wordt bij de vrijgave geopend.

Het SQL-schema wordt geïnstalleerd met scripts/beheer/cloud-omgeving.mjs. De dertig verenigingsvermeldingen kunnen met scripts/gidsbasis.mjs uit de oorspronkelijke, goedgekeurde lijst worden afgeleid. Controleer bij overdracht uit de vorige dienst eerst de actuele profielen, eigenaars en toestemmingen. Sla een export uitsluitend afgeschermd op. Een hersteltoets gebeurt in de afzonderlijke ontwikkelomgeving. Erkende profielen en hun media hebben een eigen publicatiestatus in het portaal.

De tests voor beoordeling, rechten, foto’s, intrekking, overdracht en concurrentie lopen met npm test. De webredactie en het bestuur toetsen de online bediening voor hun eigen vrijgave.
