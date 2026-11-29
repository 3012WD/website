import dorpsreeks from './dorpsreeks.json' with { type: 'json' };

function dorpsbeeld(id) {
  const beeld = dorpsreeks.find((deel) => deel.id === id);
  if (!beeld) throw new Error(`De dorpsreeks mist ${id}.`);
  return { bestand: `/illustraties/dorpsreeks/${id}.webp`, alt: beeld.alt };
}

function onderwerp(id, alt) {
  return { bestand: `/illustraties/gids/${id}.webp`, alt };
}

// Plaatsbeelden volgen een dorpsfoto. De overige prenten verbeelden de activiteit of een herkenbaar voorwerp.
export const gidsheaders = {
  "/verenigingen/3012wd/": onderwerp("3012wd", "Een tafelmicrofoon, notitieboek en potloden staan klaar voor een buurtvergadering."),
  "/verenigingen/biljartclub-zanzibar/": onderwerp("biljartclub-zanzibar", "Drie caramboleballen, een keu en krijt op het groene biljartlaken."),
  "/verenigingen/buurtcentrum-schorenshof/": dorpsbeeld("schorenshof"),
  "/verenigingen/catechese-eerste-communie/": onderwerp("catechese-eerste-communie", "Een hostie op een schaaltje, een kelk en korenaren op linnen."),
  "/verenigingen/catechese-vormsel/": onderwerp("catechese-vormsel", "Een papieren duif en vlam bij een eenvoudige bijenwaskaars."),
  "/verenigingen/dansgroep-axentis/": onderwerp("dansgroep-axentis", "Jazzschoenen en voeten in beweging op een houten dansvloer."),
  "/verenigingen/doopsel/": onderwerp("doopsel", "Een geribde doopschelp bij een waterkaraf en een lage schaal."),
  "/verenigingen/feestcomite-koksijdewijk/": onderwerp("feestcomite-koksijdewijk", "Een slinger met gekleurde stoffen vlaggetjes, touw en een houten knijper."),
  "/verenigingen/femma/": onderwerp("femma", "Borduurring, twee strengen garen en een schaartje op een handwerktafel."),
  "/verenigingen/fidema-maria-paridaens-haiti/": onderwerp("fidema-maria-paridaens-haiti", "Naaivoet, geweven stof en houten klosjes als verwijzing naar het naaiatelier."),
  "/verenigingen/gezinsbond/": onderwerp("gezinsbond", "Een paar kinderlaarzen naast grotere wandelschoenen op een deurmat."),
  "/verenigingen/kerkraad/": onderwerp("kerkraad", "Een sleutelbos en duimstok op een detailtekening van metselwerk."),
  "/verenigingen/landelijke-gilde/": onderwerp("landelijke-gilde", "Rijpe korenaren en enkele samengebonden halmen aan een akkerrand."),
  "/verenigingen/mikumikids/": onderwerp("mikumikids", "Schoollei met eenvoudige vormen, krijt en een geruit schrift."),
  "/verenigingen/okra/": onderwerp("okra", "Fietsstuur met bel, gevlochten mand en een opgevouwen routekaart."),
  "/verenigingen/open-gym/": dorpsbeeld("open-gym"),
  "/verenigingen/oxfam-wereldwinkel/": dorpsbeeld("wereldwinkel"),
  "/verenigingen/pacem-zaalcomite/": dorpsbeeld("kerk-zaal-pacem"),
  "/verenigingen/parochiale-werking/": dorpsbeeld("kapel"),
  "/verenigingen/parochieteam/": onderwerp("parochieteam", "Een opengeslagen agenda met linten en een kaars in een lage houder."),
  "/verenigingen/school-bleydenberg/": dorpsbeeld("school-bleydenberg"),
  "/verenigingen/school-hertog-karel-langveld/": onderwerp("school-hertog-karel-langveld", "Een blad, loep en potlood op een geruit schoolschrift."),
  "/verenigingen/scouts-sint-maarten/": dorpsbeeld("scoutslokalen"),
  "/verenigingen/squashclub-de-vaart/": onderwerp("squashclub-de-vaart", "Een bespannen squashracket en een zwarte bal met twee gele stippen."),
  "/verenigingen/toneel-jonna/": onderwerp("toneel-jonna", "Een opengeslagen repetitiescript, rood potlood en markering op de scène."),
  "/verenigingen/toneelkring-levet-scone/": onderwerp("toneelkring-levet-scone", "Een theaterlamp naast het geplooide doek en de planken van de scène."),
  "/verenigingen/voedselteams-wilsele-dorp/": onderwerp("voedselteams-wilsele-dorp", "Een houten groentekist met wortelen, uien, bladgroente en een papieren zak."),
  "/verenigingen/volkstuintjes/": { bestand: "/illustraties/moestuin-groenten.webp", alt: "Bladgroenten en klimplanten groeien voor de bakstenen muur van de pastorijtuin." },
  "/verenigingen/zangkoor/": onderwerp("zangkoor", "Een stemvork op open bladzijden met muzieknoten."),
  "/verenigingen/zorgzame-buurt/": onderwerp("zorgzame-buurt", "Twee verschillende kopjes en een theepot op een gedeelde tafel."),
};
