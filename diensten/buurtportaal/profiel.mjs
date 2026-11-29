export const categorieen = {
  vereniging: [
    'Buurt en ontmoeting',
    'Cultuur en erfgoed',
    'Sport en beweging',
    'Natuur en voeding',
    'Jeugd en onderwijs',
    'Welzijn en solidariteit',
    'Levensbeschouwing',
    'Overig',
  ],
  ondernemer: [
    'Winkels',
    'Eten en drinken',
    'Ambacht en ontwerp',
    'Sport en ontspanning',
    'Diensten',
    'Zorg en welzijn',
    'Overig',
  ],
};
export const bloknamen = {
  verhaal: 'Voorstelling',
  fotos: "Foto's",
  uren: 'Uren en ontmoetingsmomenten',
  bezoek: 'Adres en toegankelijkheid',
  contact: 'Contact',
  activiteiten: 'Activiteiten',
};
export const indelingen = {
  compact: 'Compact',
  breed: 'Breed openingsbeeld',
  naast: 'Beeld naast tekst',
};
export const MAX_FOTOS = 3,
  MAX_GROOT = 128 * 1024,
  MAX_KLEIN = 24 * 1024;

export function profielvelden(soort, data, { veld, eis, isId }) {
  const categorie = veld(data, 'categorie', 45, false) || 'Overig';
  const indeling = veld(data, 'indeling', 15, false) || 'compact';
  eis(
    categorieen[soort].includes(categorie) && Object.hasOwn(indelingen, indeling),
    400,
    'Kies een geldige categorie en indeling.',
  );
  const blokken = data.blokken ?? Object.keys(bloknamen);
  eis(
    Array.isArray(blokken) &&
      blokken.length === Object.keys(bloknamen).length &&
      new Set(blokken).size === blokken.length &&
      blokken.every((b) => typeof b === 'string' && Object.hasOwn(bloknamen, b)),
    400,
    'Controleer de volgorde van de profielonderdelen.',
  );
  const fotos = data.fotos ?? [];
  eis(
    Array.isArray(fotos) &&
      fotos.length <= MAX_FOTOS &&
      new Set(fotos.map((f) => f?.id)).size === fotos.length,
    400,
    'Kies maximaal drie verschillende foto’s.',
  );
  const beelden = fotos.map((f) => {
    eis(f && isId(f.id), 400, 'Deze foto bestaat niet.');
    return { id: f.id, alt: veld(f, 'alt', 220), bijschrift: veld(f, 'bijschrift', 270, false) };
  });
  const co = data.punt;
  let punt = null;
  if (co != null) {
    eis(
      typeof co === 'object' &&
        Number.isFinite(co.lat) &&
        Math.abs(co.lat) <= 85 &&
        Number.isFinite(co.lon) &&
        Math.abs(co.lon) <= 180,
      400,
      'Kies geldige kaartcoördinaten.',
    );
    punt = { lat: co.lat, lon: co.lon };
  }
  const email = veld(data, 'contactmail', 160, false);
  eis(
    !email || /^[^\s@<>?,;:]+@[^\s@<>?,;:]+\.[^\s@<>?,;:]+$/.test(email),
    400,
    'Controleer het publieke contactadres.',
  );
  const telefoon = veld(data, 'telefoon', 60, false);
  eis(!telefoon || /^[+\d ()/.\-]+$/.test(telefoon), 400, 'Controleer het telefoonnummer.');
  const links = data.sociaal ?? [];
  eis(Array.isArray(links) && links.length <= 4, 400, 'Kies maximaal vier sociale links.');
  const sociaal = links.map((link) => {
    let u;
    try {
      u = new URL(link);
    } catch {}
    eis(
      typeof link === 'string' &&
        link.length <= 420 &&
        u?.protocol === 'https:' &&
        !u.username &&
        !u.password,
      400,
      'Gebruik volledige openbare HTTPS-links.',
    );
    return link;
  });
  return {
    verhaal: veld(data, 'verhaal', 3000, false),
    contactpersoon: veld(data, 'contactpersoon', 100, false),
    adres: veld(data, 'adres', 230, false),
    uren: veld(data, 'uren', 800, false),
    toegankelijkheid: veld(data, 'toegankelijkheid', 800, false),
    categorie,
    indeling,
    blokken: [...blokken],
    fotos: beelden,
    punt,
    contactmail: email,
    telefoon,
    sociaal,
  };
}
