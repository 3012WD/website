import { z } from 'zod';
const schema = z.object({ titel:z.string().trim().min(1), datum:z.iso.date(), inhoud:z.string().trim().min(1) });
const edities = import.meta.glob('../../redactie/nieuwsbrieven/*.json', { eager:true, import:'default' });
export const nieuwsbrieven = Object.entries(edities).map(([pad, editie]) => {
  const id = pad.split('/').at(-1)!.replace(/\.json$/, '');
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error('De bestandsnaam van de nieuwsbrief is ongeldig.');
  return { ...schema.parse(editie), id };
}).sort((a,b) => b.datum.localeCompare(a.datum));
