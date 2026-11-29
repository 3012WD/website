const geld = new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const schoon = (s) => String(s ?? '').replace(/\s+/gu, ' ').trim();
const omschrijving = (s) => schoon(s).replace(/^\d{8,}\s+\([^)]+\)\s*/, '');
const xml = (s) => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const kort = (s, lengte) => s.length <= lengte ? s : s.slice(0, lengte - 1).replace(/\s+\S*$/, '') + '…';

export function budgetdelen(werkbladen) {
  return Object.entries(werkbladen).flatMap(([naam, bron]) => {
    const blad = naam.split('/').at(-1).replace(/\.json$/, '');
    const omvang = 120, delen = Math.ceil(bron.rijen.length / omvang);
    return Array.from({ length: delen }, (_, i) => ({
      titel: bron.titel, blad, deel: i + 1, delen, start: i * omvang + 1,
      rijen: bron.rijen.slice(i * omvang, (i + 1) * omvang),
    }));
  });
}

export function begrotingsgegevens({ blad, titel, start, rijen }) {
  const bereik = 'Werkblad ' + titel + ' · rijen ' + start + '–' + (start + rijen.length - 1);
  if (['info','diensten','detail649'].includes(blad)) {
    const groep = {
      info: ['Velden in het ramingenbestand', ['ORDE','DIENST','DOMEIN']],
      diensten: ['Codes van stadsdiensten', ['AKD','COM','VPRE']],
      detail649: ['Werkingssubsidies per rekening', ['649/0900','649/0400','649/0410']],
    }[blad];
    const regels = groep[1].map(code => {
      const i = rijen.findIndex(r => r[blad === 'detail649' ? 1 : 0] === code);
      if (i < 0) throw Error('Code ontbreekt in werkblad ' + blad + ': ' + code);
      return { rij: start+i, code, naam: schoon(rijen[i][blad === 'detail649' ? 0 : 1]).replace(/^[a-g]\. /,'') };
    });
    return { bereik, kop: groep[0], eenheid:'', regels };
  }
  const kolom = blad === 'detail' ? 18 : blad === 'tabel-m2' ? 14 : 3;
  const regels = rijen.map((r,i) => ({
    rij:start+i, naam:omschrijving(r[blad === 'detail' ? 25 : 0]), waarde:r[kolom],
  })).filter(p => p.naam && Number.isFinite(p.waarde))
    .sort((a,b) => Math.abs(b.waarde) - Math.abs(a.waarde) || a.rij-b.rij).slice(0,3);
  return { bereik, kop:'Grootste bedragen op deze rijen', eenheid:'Budget 2018 na wijziging · absolute balklengte', regels };
}

export function begrotingsalt(gegevens) {
  return [gegevens.bereik, gegevens.kop, gegevens.eenheid,
    ...gegevens.regels.map(r => 'rij ' + r.rij + ', ' + r.naam + ', ' + (r.code ?? geld.format(r.waarde)))].filter(Boolean).join('. ');
}

export function tekenBegrotingsbeeld(gegevens, mobiel = false) {
  const { bereik, kop, eenheid, regels }=gegevens;
  const w=mobiel?736:1440, h=mobiel?320:360;
  const rand=mobiel?28:58;
  const tekst=(x,y,maat,inhoud,extra='') => '<text x="'+x+'" y="'+y+'" font-size="'+maat+'" '+extra+'>'+xml(inhoud)+'</text>';
  let inhoud=tekst(rand,mobiel?29:47,mobiel?20:22,bereik,'fill="#535c47" letter-spacing=".5"');
  inhoud+=tekst(rand,mobiel?61:98,mobiel?29:43,kop,'font-family="Georgia,serif" font-weight="bold"');
  if(eenheid) inhoud+=tekst(rand,mobiel?87:133,mobiel?18:21,eenheid,'fill="#505746"');
  inhoud+='<path d="M'+rand+' '+(mobiel?99:151)+'H'+(w-rand)+'" stroke="#907e58"/>';
  const maximum=Math.max(0,...regels.map(r=>Math.abs(r.waarde??0)));
  regels.forEach((r,i)=>{
    const y=(mobiel?130:186)+i*(mobiel?67:65);
    const waarde=r.code ?? geld.format(r.waarde);
    const licht=['#486a54','#a26339','#596c77'][i];
    if(mobiel){
      inhoud+=tekst(rand,y,23,kort(r.naam,43),'font-weight="bold"');
      inhoud+=tekst(w-rand,y+30,22,waarde,'text-anchor="end"');
      inhoud+=tekst(rand,y+30,18,'Rij '+r.rij,'fill="#505746"');
      if(maximum) inhoud+='<rect x="125" y="'+(y+15)+'" width="'+(Math.abs(r.waarde)/maximum*300).toFixed(1)+'" height="12" rx="2" fill="'+licht+'"/>';
    }else{
      inhoud+=tekst(rand,y,24,kort(r.naam,58),'font-weight="bold"');
      inhoud+=tekst(rand,y+24,17,'Rij '+r.rij,'fill="#535c47"');
      if(maximum) inhoud+='<rect x="816" y="'+(y-13)+'" width="'+(Math.abs(r.waarde)/maximum*320).toFixed(1)+'" height="18" rx="2" fill="'+licht+'"/>';
      inhoud+=tekst(w-rand,y+3,27,waarde,'text-anchor="end"');
    }
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'" role="img"><title>'+xml(kop)+'</title><desc>'+xml(begrotingsalt(gegevens))+'</desc><rect width="100%" height="100%" fill="#f4ecd7"/><path d="M8 0V'+h+'" stroke="#9d623e" stroke-width="10"/><g fill="#283d33" font-family="Arial, sans-serif">'+inhoud+'</g></svg>';
}
