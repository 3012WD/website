import contacten from '../data/contacten.json';

export const werkgroepen = [
  {titel:'WD Milieu', beeld:'illustraties/kaarten/milieu.webp', alt:'Vijveroever van Bellefroid met bomen aan het water', slug:'wd-milieu',  intro:'Werkt aan natuur en leefmilieu in het dorp, van de vijvers van Bellefroid en het voedselbos tot mobiliteit en geluidsoverlast.', ...contacten.milieu},
  {titel:'WD Sociaal', beeld:'illustraties/kaarten/sociaal.webp', alt:'Buurtbewoners spelen petanque op de grindbaan langs de tuinmuur', slug:'wd-sociaal',  intro:'Brengt buren samen tijdens dorpscafés, het samen tuinieren, spelletjesavonden en andere activiteiten.', ...contacten.sociaal},
  {titel:'WD Ruimte', beeld:'illustraties/kaarten/ruimte.webp', alt:'Schorenshof met zijn gebouwen, paden en tuinen in bovenaanzicht', slug:'wd-ruimte',  intro:'Werkt met bewoners aan voorstellen voor openbare voorzieningen, groenzones, ontmoetingsplekken en mobiliteit.', ...contacten.ruimte},
  {titel:'WD Algemeen', beeld:'illustraties/kaarten/algemeen.webp', alt:'Bewoners bespreken een stratenplan rond een vergadertafel', slug:'wd-algemeen',  intro:'Verbindt de werkgroepen, organiseert overleg en brengt de vragen van het dorp samen voor de verkiezingsdebatten.', ...contacten.algemeen},
];
export const gidsen = [
  {titel:'Verenigingen', beeld:'illustraties/kaarten/verenigingen.webp', alt:'Samenspel met koperblazers en klarinet tijdens een repetitie', route:'verenigingen/',  intro:'Ontdek welke verenigingen actief zijn in Wilsele-Dorp. Vertegenwoordig je een vereniging? Vraag het beheer van de eigen pagina aan.'},
  {titel:'Ondernemers', beeld:'illustraties/kaarten/handel.webp', alt:'Een fietsenmaker werkt aan een wiel in het atelier', route:'ondernemers/', intro:'Ontdek het aanbod van lokale ondernemers. Met een eigen profiel kan je als ondernemer je zaak, openingsuren en activiteiten voorstellen.'},
  {titel:'Accommodaties', beeld:'media/dorpscafe-lange-tafel.webp', alt:'Lange vergadertafel in de vernieuwde pastorij',route:'dorp/in-ons-dorp/accommodaties/', intro:'Zoek een plek voor een vergadering, een verenigingsactiviteit of een ontmoeting in het dorp.'}
];
const milieu='dorp/werkgroepen/wd-milieu/';
export const dossiers = [
 ['Vijvers van Bellefroid',milieu+'vijvers-van-bellefroid/'],['Voedselbos',milieu+'voedselbos/'],
 ['Kolonel Begaultlaan','dorp/werkgroepen/wd-ruimte/kolonel-begaultlaan/'],
 ['Mobiliteit',milieu+'mobiliteit/'],['Geluidsoverlast',milieu+'geluidsoverlast/'],['Autodelen',milieu+'autodelen/'],['Transitie',milieu+'transitie/']
];
export const verkiezingen=[['Verkiezingen 2024','dorp/werkgroepen/verkiezingen-2024/'],['Verkiezingen 2018','dorp/werkgroepen/verkiezingen-2018/']];
export const activiteiten=[['Buurtmoestuin','dorp/activiteiten/buurtmoestuin/'],['Petanque','dorp/activiteiten/petanque/'],['Dorpscafé','dorpscafe/'],['Google Photos-albums','fotoalbums/']];
export const overOns=[['Ontstaan en visie','dorp/3012wd/ontstaan-visie/'],['Vzw en bestuur','dorp/werkgroepen/vzw-3012wd/'],['Contact','dorp/3012wd/contact/']];
