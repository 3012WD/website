import dorpsreeks from '../data/dorpsreeks.json';
import paginakoppen from '../data/paginakoppen.json';
import { gidsheaders } from '../data/gidsheaders.mjs';

export type Paginabeeld = { bestand: string; alt: string; bijschrift?: string; mobiel?: string; grafiek?: boolean };

const illustraties = {
  dorp: ['illustraties/vlak', 'Sint-Martinus, de Vaart en de vijvers van Bellefroid in Wilsele-Dorp.'],
  vaart: ['illustraties/koppen/vaart', 'De Marie-Thumassite en de kade langs de Vaart.'],
  brug: ['illustraties/koppen/viaduct', 'Het E314-viaduct over de Vaart in Wilsele-Dorp.'],
  vijvers: ['illustraties/koppen/vijver', 'De beboste oever van de vijvers van Bellefroid.'],
  tuin: ['illustraties/moestuin-pastorij', 'Groentebedden in de ommuurde pastorijtuin, met het kerkkoor op de achtergrond.'],
  park: ['illustraties/pastorijtuin-panorama', 'Het gazon en de bomen van de ommuurde pastorijtuin.'],
  fruit: ['illustraties/voedselbos-moerbei', 'Een moerbeitak met rijpende vruchten.'],
  wonen: ['illustraties/schorenshof-lucht', 'Bovenaanzicht van de gebouwen, paden en het groen van Schorenshof.'],
  ruimte: ['illustraties/ruimte-voorstel', 'Getekend voorstel voor een buurtcentrum met een plein.'],
  petanque: ['media/petanque-pastorijtuin', 'Buurtbewoners spelen petanque langs de tuinmuur.'],
  overleg: ['illustraties/kaarten/algemeen', 'Bewoners bespreken een stratenplan rond een tafel.'],
  muziek: ['illustraties/kaarten/verenigingen', 'Koperblazers en een klarinettist spelen samen tijdens een repetitie.'],
  handel: ['illustraties/kaarten/handel', 'Een fietsenmaker werkt aan een wiel in het atelier.'],
  brief: ['illustraties/kaarten/nieuwsbrief', 'Een nieuwsbrief in de maak aan een schrijftafel.'],
  tafel: ['media/dorpscafe-lange-tafel', 'De lange vergadertafel in de vernieuwde pastorij.'],
  kamers: ['media/dorpscafe-ontmoeting', 'Buurtbewoners in de twee aangrenzende kamers van de pastorij.'],
  kerk: ['illustraties/koppen/kerk', 'De bakstenen Sint-Martinuskerk in Wilsele-Dorp.'],
} as const;

type Onderwerp = keyof typeof illustraties;

function illustratie(onderwerp: Onderwerp): Paginabeeld {
  const [bestand, alt] = illustraties[onderwerp];
  return { bestand: bestand + '.webp', alt };
}

const ingangen = paginakoppen as Record<string, string | Paginabeeld>;
const fotoreeks = new Map(dorpsreeks.map(foto => [foto.id, foto]));

export function dorpsbeeld(route: string): Paginabeeld {
  const sleutel = '/' + route.split('/').filter(Boolean).join('/') + '/';
  const keuze = ingangen[sleutel];
  if (typeof keuze === 'string') {
    const foto = fotoreeks.get(keuze);
    if (!foto) throw new Error('Onbekend catalogusbeeld op ' + sleutel + ': ' + keuze);
    return { bestand:'illustraties/dorpsreeks/' + foto.id + '.webp', alt:foto.alt };
  }
  if (keuze) return keuze;
  const rubriek = sleutel.split('/')[1];
  if (rubriek === 'nieuwsbrief') return illustratie('brief');
  if (rubriek === 'agenda') return illustratie('petanque');
  return illustratie('dorp');
}

const rubrieken: Record<string, Onderwerp> = {
  'Buurt en ontmoeting': 'overleg', 'Sport en beweging': 'petanque', 'Welzijn en solidariteit': 'kamers',
  'Natuur en voeding': 'tuin', 'Jeugd en onderwijs': 'park', 'Cultuur en erfgoed': 'muziek',
  'Levensbeschouwing': 'kerk', 'Eten en drinken': 'tafel', 'Sport en ontspanning': 'petanque',
  'Zorg en welzijn': 'kamers',
};

export function profielprent(soort: string, categorie: string, route = ''): Paginabeeld {
  if (Object.hasOwn(gidsheaders, route)) return gidsheaders[route];
  const onderwerp = Object.hasOwn(rubrieken, categorie) ? rubrieken[categorie] : soort === 'ondernemer' ? 'handel' : 'muziek';
  return illustratie(onderwerp);
}

// Het brandpunt geldt ook als hetzelfde bestand later via het CMS wordt gekozen.
const brandpunten: Record<string, string> = {
  '3012wd': '50% 8%',
  'petanque-pastorijtuin': '50% 42%', 'dorpscafe-ontmoeting': '50% 54%', 'dorpscafe-lange-tafel': '50% 66%',
  'moestuin-pastorij': '50% 82%', 'moestuin-groenten': '50% 62%', 'voedselbos-moerbei': '50% 52%',
  'kerk': '41% 0%', 'vaart': '50% 55%', 'viaduct': '50% 4%', 'vijver': '50% 69%',
  'kerk-dorp': '50% 27%', 'viaduct-dorp': '50% 58%', 'vaart-dorp': '50% 58%',
  'algemeen': '50% 62%', 'handel': '50% 56%', 'verenigingen': '50% 55%', 'nieuwsbrief': '50% 58%',
};

export function brandpunt(bestand: string) {
  const naam = bestand.split('/').at(-1)?.split('.')[0] ?? '';
  return brandpunten[naam] ?? '50% 50%';
}
