import { budgetdelen, begrotingsgegevens, tekenBegrotingsbeeld } from '../../../../lib/begrotingsbeeld.mjs';

export function getStaticPaths() {
  const bronnen = import.meta.glob('../../../../data/begroting/*.json', { eager:true, import:'default' });
  return budgetdelen(bronnen).flatMap(deel => [false,true].map(mobiel => ({
    params:{blad:deel.blad,beeld:String(deel.deel)+(mobiel?'-mobiel':'')},
    props:{ gegevens:begrotingsgegevens(deel), mobiel },
  })));
}

export function GET({props}) {
  return new Response(tekenBegrotingsbeeld(props.gegevens, props.mobiel), { headers:{'Content-Type':'image/svg+xml;charset=utf-8'} });
}
