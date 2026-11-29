import { redactieAgenda } from '../../lib/agenda-inhoud';
import { ics } from '../../lib/agenda.mjs';

export function getStaticPaths() {
  return redactieAgenda.map(item => ({ params: { slug: item.id }, props: { item } }));
}
export function GET({ props }) {
  return new Response(ics(props.item), { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
}
