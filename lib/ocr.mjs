// Devuelve exclusivamente campos permitidos. Nunca conservar texto libre ni números de serie.
const specs = [
  ['model','Modelo',/^(?:MODEL(?: NUMBER)?|MODELO|NUMERO DE MODELO)[: ]+([A-Z]\d{4})$/],
  ['firmware','Firmware',/^(?:FIRMWARE(?: VERSION)?|VERSION (?:DE |DEL )?FIRMWARE)[: ]+(\d{1,3}(?:\.\d{1,3}){2,3})$/],
  ['security','Ciberseguridad',/^(?:CYBER SECURITY VERSION|VERSION DE CIBERSEGURIDAD)[: ]+(\d{1,3}(?:\.\d{1,3}){2,3})$/],
  ['pulse','Pulso',/^(?:HEART RATE|FRECUENCIA CARDIACA|PULSO)[: ]+([1-9]\d{0,2}) *(?:BPM|LPM)$/,300,' lpm'],
  ['spo2','Oxígeno',/^(?:SPO2|BLOOD OXYGEN|OXIGENO EN SANGRE)[: ]+([1-9]\d{0,2}) *%$/,100,' %'],
  ['waso','Vigilia interna',/^WASO[: ]+(\d{1,3}) *MIN(?:UTES|UTOS)?$/,960,' min'],
  ['hrv','Variabilidad',/^(?:HRV|VFC)[: ]+([1-9]\d{0,2}) *MS$/,999,' ms']
];

export function fields(text){
  const lines=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase()
    .split(/\r?\n/).map(s=>s.trim().replace(/\s+/g,' ')).filter(Boolean);
  const out=[];
  for(const [key,label,pattern,max,suffix=''] of specs){
    const hits=new Set();
    for(let i=0;i<lines.length;i++){
      for(let length=1;length<=3 && i+length<=lines.length;length++){
        const match=lines.slice(i,i+length).join(' ').match(pattern);
        if(match) hits.add(match[1]);
      }
    }
    const [value]=hits;
    if(hits.size===1 && (!max || Number(value)<=max)) out.push({key,label,value:value+suffix});
  }
  return out;
}

// Nunca resolver desacuerdos entre pasadas por mayoría.
export function consensus(reads){
  return reads[0].filter(field=>reads.every(pass=>pass.some(other=>other.key===field.key && other.value===field.value)));
}
