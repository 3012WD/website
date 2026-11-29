import { categorielijst, fotoUrl } from './profiel-links.mjs';
import { bloknamen, MAX_FOTOS, MAX_GROOT, MAX_KLEIN } from '../../diensten/buurtportaal/profiel.mjs';
import { api } from './portaal-publiek.mjs';

const opslag = '3012wd-oefenbeelden-v1';
const MAX_BRON = 8 * 1024 * 1024;
const tekstvelden = [
  'verhaal',
  'contactpersoon',
  'contactmail',
  'telefoon',
  'adres',
  'uren',
  'toegankelijkheid',
];
const bestandNaarUrl = (blob) =>
  new Promise((ok, nee) => {
    const lezer = new FileReader();
    lezer.onerror = () => nee(Error('Foto lezen is mislukt.'));
    lezer.onload = () => ok(lezer.result);
    lezer.readAsDataURL(blob);
  });
function lokaleBeelden() {
  return JSON.parse(sessionStorage.getItem(opslag) || '{}');
}
export function lokaalBeeld(id, klein) {
  return lokaleBeelden()[id]?.[klein ? 'klein' : 'groot'] || '';
}
async function verklein(bitmap, maxKant, maxBytes) {
  let schaal = Math.min(1, maxKant / Math.max(bitmap.width, bitmap.height));
  for (let poging = 0; poging < 6; poging++) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * schaal));
    canvas.height = Math.max(1, Math.round(bitmap.height * schaal));
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    if (blob && blob.size <= maxBytes) return blob;
    schaal *= 0.75;
  }
  throw Error('Deze foto kon niet voldoende worden verkleind.');
}
function knop(naam, actie) {
  const k = document.createElement('button');
  k.type = 'button';
  k.textContent = naam;
  k.onclick = actie;
  return k;
}
function tekstlabel(naam, waarde, max, verplicht, wijzig) {
  const l = document.createElement('label'),
    i = document.createElement('input');
  l.append(naam, i);
  i.value = waarde;
  i.maxLength = max;
  i.required = verplicht;
  i.oninput = () => wijzig(i.value);
  return l;
}
export function profielEditor(form, token) {
  const veld = (n) => form.elements[n],
    beelden = document.getElementById('profielbeelden'),
    volg = document.getElementById('profielvolgorde'),
    melding = document.getElementById('fotostatus');
  let fotos = [],
    blokken = [],
    profiel = '',
    bezig = false,
    ververs = 0,
    urls = [];
  function ruimOp() {
    for (const url of urls) URL.revokeObjectURL(url);
    urls = [];
  }
  function verplaats(lijst, i, delta, vernieuw) {
    [lijst[i + delta], lijst[i]] = [lijst[i], lijst[i + delta]];
    vernieuw();
  }
  function knoppen(lijst, i, naam, vernieuw) {
    const groep = document.createElement('div');
    groep.className = 'portaalacties';
    for (const [tekst, delta] of [
      ['Omhoog', -1],
      ['Omlaag', 1],
    ]) {
      const k = knop(tekst, () => verplaats(lijst, i, delta, vernieuw));
      k.setAttribute('aria-label', tekst + ' · ' + naam);
      k.disabled = i + delta < 0 || i + delta >= lijst.length;
      groep.append(k);
    }
    return groep;
  }
  function tekenVolgorde() {
    volg.replaceChildren();
    blokken.forEach((b, i) => {
      const li = document.createElement('li');
      li.append(bloknamen[b], knoppen(blokken, i, bloknamen[b], tekenVolgorde));
      volg.append(li);
    });
  }
  async function tekenFotos() {
    const ronde = ++ververs;
    ruimOp();
    beelden.replaceChildren();
    for (const [i, f] of fotos.entries()) {
      const vak = document.createElement('fieldset'),
        titel = document.createElement('legend'),
        img = document.createElement('img');
      titel.textContent = 'Foto ' + (i + 1);
      img.alt = 'Voorbeeld van foto ' + (i + 1);
      img.width = 140;
      vak.append(titel, img);
      vak.append(
        tekstlabel('Alternatieve tekst', f.alt, 220, true, (v) => (f.alt = v)),
        tekstlabel('Bijschrift', f.bijschrift, 270, false, (v) => (f.bijschrift = v)),
        knoppen(fotos, i, 'foto ' + (i + 1), tekenFotos),
        knop('Verwijderen', () => {
          fotos.splice(i, 1);
          tekenFotos();
        }),
      );
      beelden.append(vak);
      if (!api) {
        img.src = lokaalBeeld(f.id, true);
        continue;
      }
      try {
        const r = await fetch(fotoUrl(f.id, true, true), {
          headers: { Authorization: 'Bearer ' + token() },
        });
        if (!r.ok) throw Error();
        const blob = await r.blob();
        if (ronde !== ververs) return;
        const url = URL.createObjectURL(blob);
        urls.push(url);
        img.src = url;
      } catch {
        img.hidden = true;
      }
    }
  }
  function kiesCategorie(soort, gekozen) {
    const s = veld('categorie');
    s.replaceChildren();
    for (const c of categorielijst(soort)) s.add(new Option(c, c));
    s.value = gekozen || 'Overig';
  }
  veld('soort').addEventListener('change', () => kiesCategorie(veld('soort').value));
  veld('fotobestand').addEventListener('change', async () => {
    const input = veld('fotobestand'),
      file = input.files[0],
      bij = profiel;
    input.value = '';
    if (!file || bezig) return;
    bezig = true;
    try {
      if (fotos.length >= MAX_FOTOS)
        throw Error('Verwijder eerst een foto om een nieuw beeld toe te voegen.');
      if (file.size > MAX_BRON || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
        throw Error('Kies een JPEG-, PNG- of WebP-afbeelding tot 8 MB.');
      melding.textContent = 'Foto verkleinen…';
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      let groot, klein;
      try {
        [groot, klein] = await Promise.all([
          verklein(bitmap, 1200, MAX_GROOT),
          verklein(bitmap, 320, MAX_KLEIN),
        ]);
      } finally {
        bitmap.close();
      }
      let id;
      if (api) {
        const kop = new Uint8Array(4);
        new DataView(kop.buffer).setUint32(0, groot.size);
        const r = await fetch(api + '/foto?profiel=' + encodeURIComponent(bij), {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/octet-stream' },
          body: new Blob([kop, groot, klein]),
        });
        const antwoord = await r.json();
        if (!r.ok) throw Error(antwoord.melding || 'Upload mislukt.');
        id = antwoord.id;
      } else {
        id = crypto.randomUUID();
        const alle = lokaleBeelden();
        alle[id] = { groot: await bestandNaarUrl(groot), klein: await bestandNaarUrl(klein) };
        try {
          sessionStorage.setItem(opslag, JSON.stringify(alle));
        } catch {
          throw Error('Dit tabblad heeft onvoldoende ruimte. Begin zo nodig een nieuwe oefensessie.');
        }
      }
      if (bij !== profiel) return;
      fotos.push({ id, alt: '', bijschrift: '' });
      await tekenFotos();
      melding.textContent = 'Foto toegevoegd. Beschrijf wat erop te zien is.';
    } catch (fout) {
      melding.textContent = fout.message;
    } finally {
      bezig = false;
    }
  });
  return {
    open(soort, rij, id) {
      profiel = id;
      const p = rij?.voorstel || {};
      kiesCategorie(soort === 'profiel' ? veld('soort').value : soort, p.categorie);
      for (const naam of tekstvelden) veld(naam).value = p[naam] || '';
      veld('indeling').value = p.indeling || 'compact';
      veld('lat').value = p.punt?.lat ?? '';
      veld('lon').value = p.punt?.lon ?? '';
      veld('sociaal').value = (p.sociaal || []).join('\n');
      melding.textContent = '';
      fotos = (p.fotos || []).map((f) => ({ ...f }));
      blokken = [...(p.blokken || Object.keys(bloknamen))];
      tekenVolgorde();
      tekenFotos();
    },
    sluit() {
      profiel = '';
      ververs++;
      ruimOp();
    },
    lees() {
      if (bezig) throw Error('Wacht tot de foto is toegevoegd.');
      if (fotos.some((f) => !f.alt.trim())) throw Error('Geef iedere foto een alternatieve tekst.');
      const lat = veld('lat').value,
        lon = veld('lon').value;
      if (Boolean(lat) !== Boolean(lon))
        throw Error('Vul beide kaartcoördinaten in of laat ze allebei leeg.');
      return {
        ...Object.fromEntries(tekstvelden.map((n) => [n, veld(n).value.trim()])),
        categorie: veld('categorie').value,
        indeling: veld('indeling').value,
        sociaal: veld('sociaal')
          .value.split(/\r?\n/)
          .map((v) => v.trim())
          .filter(Boolean),
        punt: lat ? { lat: Number(lat), lon: Number(lon) } : null,
        blokken,
        fotos,
      };
    },
  };
}
