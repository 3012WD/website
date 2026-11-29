const beelden = {
  vaart: {
    bestand: 'illustraties/koppen/viaduct.webp',
    alt: 'Betonnen E314-viaduct boven de Vaart.',
    bijschrift: 'De Vaart onder het viaduct.',
  },
  industrie: {
    bestand: 'illustraties/koppen/vaart.webp',
    alt: 'De gevelrij en aanlegkade van de Marie-Thumassite aan het kanaal.',
    bijschrift: 'De Marie-Thumassite.',
  },
  oever: {
    bestand: 'illustraties/koppen/vijver.webp',
    alt: 'Bomen en wortels aan de winterse oever van de Vijvers van Bellefroid.',
    bijschrift: 'De Vijvers van Bellefroid.',
  },
  kerk: {
    bestand: 'illustraties/koppen/kerk.webp',
    alt: 'De bakstenen Sint-Martinuskerk achter de kerkhofmuur.',
    bijschrift: 'Sint-Martinuskerk.',
  },
};
export function gidsvoorbeeld(soort) {
  const vereniging = soort === 'vereniging';
  const basis = {
    soort,
    voorbeeld: true,
    punt: { lat: 50.9032138, lon: 4.7066507 },
    adres: 'Voorbeeldpunt bij de Schuiteniersbrug aan de Vaart, Wilsele-Dorp',
    website: 'https://example.org',
    sociaal: ['https://example.org/social'],
    telefoon: '016 •• •• ••',
    blokken: ['verhaal', 'uren', 'bezoek', 'activiteiten', 'fotos', 'contact'],
  };
  return vereniging
    ? {
        ...basis,
        titel: 'Wandelkring Oeverstap',
        categorie: 'Sport en beweging',
        indeling: 'breed',
        intro:
          'Een fictieve wandelkring voor wie graag samen op stap gaat langs het kanaal en de vijvers.',
        verhaal:
          'Bij elke wandeling kiest iemand uit de groep een nieuw stukje van het dorp. Soms stappen we stevig door, soms nemen we de tijd om stil te staan bij de watervogels. Nieuwkomers zijn altijd welkom om eens mee te lopen.',
        contactpersoon: 'Lotte Voorbeeld',
        contactmail: 'wandelkring@example.invalid',
        uren: 'Elke eerste zondag van de maand om 10 uur. Verzamelen een kwartier voor vertrek.',
        toegankelijkheid:
          'De korte wandeling volgt een verhard pad. Vraag bij de contactpersoon naar de afstand en rustpunten.',
        fotos: [beelden.oever, beelden.kerk],
        voorbeeldactiviteiten: [
          {
            titel: 'Ochtendwandeling aan het water',
            tijd: 'Voorbeelddatum · zondag om 10 uur',
            locatie: 'Verzamelpunt aan de Vaart',
          },
        ],
      }
    : {
        ...basis,
        titel: 'Atelier Oeverlicht',
        categorie: 'Ambacht en ontwerp',
        indeling: 'naast',
        intro:
          'Een fictief fotografieatelier voor workshops aan de Vaart en afdrukken van het Vlaamse landschap.',
        verhaal:
          'In het atelier onderzoeken we wat een plek herkenbaar maakt. Tijdens de workshops trekken we naar buiten. Daarna kiezen we samen het beeld dat als kleine afdruk mee naar huis gaat.',
        contactpersoon: 'Sam Voorbeeld',
        contactmail: 'atelier@example.invalid',
        uren: 'Woensdag en vrijdag van 14 tot 18 uur. Zaterdag op afspraak.',
        toegankelijkheid:
          'In dit voorbeeld ligt het atelier op het gelijkvloers. Er is een zitplaats om foto’s rustig te bekijken.',
        fotos: [beelden.industrie, beelden.vaart],
        voorbeeldactiviteiten: [
          {
            titel: 'Fotowandeling langs de kade',
            tijd: 'Voorbeelddatum · zaterdag om 14 uur',
            locatie: 'Start aan het atelier',
          },
        ],
      };
}
