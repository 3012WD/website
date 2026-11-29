import MarkdownIt from 'markdown-it';
import contacten from '../data/contacten.json' with { type: 'json' };
const contactadressen = new Set(['3012wd@gmail.com', ...Object.values(contacten).map(p => p.mail)]);

// Brontekst en redactietekst delen één weergave. HTML en externe afbeeldingen
// horen niet bij het gecontroleerde tekstarchief.
export function maakDorpsweergave(basis = '/') {
  const lokaal = basis.replace(/\/$/, '');
  const markdown = new MarkdownIt({ html: false, linkify: false, typographer: false });
  markdown.disable('image');
  markdown.core.ruler.after('block', 'paginatitel', ({ tokens }) => {
    for (const token of tokens) if (token.tag === 'h1') token.tag = 'h2';
  });
  markdown.validateLink = (waarde) => {
    if (waarde.startsWith('mailto:')) {
      const match = /^mailto:([^?]+)(?:\?subject=[^&]*)?$/i.exec(waarde);
      return Boolean(match && contactadressen.has(match[1].toLowerCase()));
    }
    if (/^\/(?!\/)/.test(waarde)) return !/[\\\u0000-\u001f]/.test(waarde);
    if (waarde.startsWith('#')) return true;
    try {
      const url = new URL(waarde);
      return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
    } catch { return false; }
  };
  markdown.renderer.rules.link_open = (tokens, index, opties, omgeving, renderer) => {
    const token = tokens[index];
    const href = token.attrGet('href');
    if (href?.startsWith('/')) token.attrSet('href', lokaal + href);
    return renderer.renderToken(tokens, index, opties);
  };
  return (tekst) => markdown.render(tekst);
}
