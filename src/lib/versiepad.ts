import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pad } from './paden';

const versies = new Map<string, string>();

export function versiepad(bestand: string) {
  const naam = bestand.replace(/^\//, '');
  if (import.meta.env.DEV || !versies.has(naam)) {
    const inhoud = readFileSync(join('public', naam));
    versies.set(naam, createHash('sha256').update(inhoud).digest('hex').slice(0, 12));
  }
  return pad(naam) + '?v=' + versies.get(naam);
}
