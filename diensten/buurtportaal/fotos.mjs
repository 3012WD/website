import { eis, isOrganisatie, isId } from './model.mjs';
import { MAX_GROOT, MAX_KLEIN } from './profiel.mjs';

// De browser normaliseert foto's naar baseline JPEG. Bewaar uitsluitend de
// beeldsegmenten en sluit bijgevoegde metadata en gegevens na de afbeelding uit.
export function schoneJpeg(bytes, maxKant, maxBytes) {
  const geldig = (b) => eis(b, 400, 'Lever de verkleinde JPEG-webkopieën uit het uploadveld.');
  geldig(bytes.length <= maxBytes && bytes[0] === 255 && bytes[1] === 216);
  const delen = [bytes.subarray(0, 2)];
  let i = 2,
    breed = 0,
    hoog = 0,
    scan = false;
  while (i < bytes.length - 1) {
    const start = i;
    geldig(bytes[i++] === 255);
    const marker = bytes[i++];
    if (marker === 217) {
      geldig(scan && i === bytes.length);
      delen.push(bytes.subarray(start, i));
      break;
    }
    geldig(!scan && i + 2 <= bytes.length);
    const lengte = bytes[i] * 256 + bytes[i + 1],
      einde = i + lengte;
    geldig(lengte >= 2 && einde <= bytes.length);
    if (marker === 192) {
      geldig(lengte >= 8);
      hoog = bytes[i + 3] * 256 + bytes[i + 4];
      breed = bytes[i + 5] * 256 + bytes[i + 6];
      geldig(breed > 0 && hoog > 0 && breed <= maxKant && hoog <= maxKant);
    }
    const essentieel = [192, 196, 219, 221, 218].includes(marker);
    geldig(essentieel || (marker >= 224 && marker <= 239) || marker === 254);
    if (essentieel) delen.push(bytes.subarray(start, einde));
    i = einde;
    if (marker === 218) {
      geldig(breed > 0 && hoog > 0);
      scan = true;
      const begin = i;
      while (i < bytes.length - 1) {
        if (bytes[i] !== 255) {
          i++;
          continue;
        }
        const code = bytes[i + 1];
        if (code === 0 || (code >= 208 && code <= 215)) {
          i += 2;
          continue;
        }
        break;
      }
      geldig(i + 2 === bytes.length && bytes[i] === 255 && bytes[i + 1] === 217);
      delen.push(bytes.subarray(begin, i));
    }
  }
  geldig(scan && i === bytes.length);
  const beeld = new Uint8Array(delen.reduce((n, b) => n + b.byteLength, 0));
  let p = 0;
  for (const deel of delen) {
    beeld.set(deel, p);
    p += deel.length;
  }
  return beeld;
}

export async function leesBeeldpakket(request) {
  const max = 4 + MAX_GROOT + MAX_KLEIN;
  eis(
    request.headers.get('Content-Type') === 'application/octet-stream',
    415,
    'Verstuur de webkopieën uit het uploadveld.',
  );
  const reader = request.body?.getReader();
  eis(reader, 400, 'Selecteer een foto.');
  const buffer = new Uint8Array(max);
  let n = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (n + value.length > max) {
      await reader.cancel();
      eis(false, 413, 'De webkopieën zijn te groot.');
    }
    buffer.set(value, n);
    n += value.length;
  }
  eis(n > 4, 400, 'Ongeldige webkopieën.');
  const scheiding = 4 + new DataView(buffer.buffer).getUint32(0);
  eis(scheiding > 4 && scheiding < n, 400, 'Ongeldig beeldpakket.');
  return [
    schoneJpeg(buffer.subarray(4, scheiding), 1200, MAX_GROOT),
    schoneJpeg(buffer.subarray(scheiding, n), 320, MAX_KLEIN),
  ];
}
const gebruikt = (kolom) =>
  'EXISTS(SELECT 1 FROM json_each(b.' +
  kolom +
  ", '$.fotos') f WHERE json_extract(f.value,'$.id')=foto.id)";
export async function uploadFoto(db, opslag, u, profiel, request) {
  eis(isId(profiel), 400, 'Open eerst het profielformulier.');
  const org = await opslag.vind(profiel);
  eis(!org || (isOrganisatie(org) && org.eigenaar === u.uid), 403, 'Je kunt dit profiel niet beheren.');
  const [groot, klein] = await leesBeeldpakket(request),
    id = crypto.randomUUID();
  await db
    .prepare(
      'DELETE FROM foto WHERE gemaakt < unixepoch()-86400 AND NOT EXISTS(SELECT 1 FROM bijdragen b WHERE b.id=foto.profiel AND (' +
        gebruikt('voorstel') +
        ' OR ' +
        gebruikt('publiek') +
        '))',
    )
    .run();
  const res = await db
    .prepare(
      "INSERT INTO foto(id,profiel,eigenaar,groot,klein) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM foto)<1500 AND (SELECT COUNT(*) FROM foto WHERE profiel=?)<10 AND (SELECT COUNT(*) FROM foto WHERE eigenaar=? AND gemaakt>unixepoch()-86400)<30 AND NOT EXISTS(SELECT 1 FROM bijdragen WHERE id=? AND (eigenaar IS NOT ? OR soort NOT IN ('vereniging','ondernemer')))",
    )
    .bind(id, profiel, u.uid, groot.buffer, klein.buffer, profiel, u.uid, profiel, u.uid)
    .run();
  eis(
    res.meta.changes === 1,
    429,
    'Het uploadquotum is bereikt of de profielrechten zijn gewijzigd. Probeer het later opnieuw.',
  );
  return id;
}
export async function controleerFotos(db, rij) {
  const ids = rij.voorstel?.fotos?.map((f) => f.id) || [];
  if (!ids.length) return;
  const aantal = await db
    .prepare(
      'SELECT COUNT(*) AS n FROM foto WHERE profiel=? AND id IN (' + ids.map(() => '?').join(',') + ')',
    )
    .bind(rij.id, ...ids)
    .first();
  eis(
    aantal?.n === ids.length,
    400,
    'Een foto hoort niet meer bij dit profiel. Selecteer die foto opnieuw.',
  );
}
export async function leesFoto(db, id, klein, u = null) {
  const kolom = klein ? 'klein' : 'groot';
  const sql = u
    ? 'SELECT foto.' +
      kolom +
      ' AS beeld FROM foto LEFT JOIN bijdragen b ON b.id=foto.profiel WHERE foto.id=? AND (?=1 OR b.eigenaar=? OR (b.id IS NULL AND foto.eigenaar=?))'
    : 'SELECT foto.' +
      kolom +
      ' AS beeld FROM foto JOIN bijdragen b ON b.id=foto.profiel WHERE foto.id=? AND ' +
      gebruikt('publiek');
  const q = db.prepare(sql);
  const r = await (u ? q.bind(id, u.redacteur ? 1 : 0, u.uid, u.uid) : q.bind(id)).first();
  eis(r, 404, 'Foto niet beschikbaar.');
  return new Uint8Array(r.beeld);
}
