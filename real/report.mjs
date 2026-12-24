import {episodes,daysBetween,clock} from '../lib/sleep.mjs';
import {median} from '../lib/analysis.mjs';
import {types} from './health.mjs';

const summed=new Set(['StepCount','ActiveEnergyBurned','DistanceWalkingRunning','AppleExerciseTime']);
const typical=values=>values.length?median(values):null;
const shift=(a,b)=>Math.min(Math.abs(a-b),1440-Math.abs(a-b));
const groups=(arr,key)=>{
  const map=new Map();
  for(const item of arr){
    const id=key(item);
    if(!map.has(id))map.set(id,[]);
    map.get(id).push(item);
  }
  return map;
};

function segments(rows){
  const blocks=[];
  let previous=null,skipped=0;
  for(const r of rows){
    if(previous && r.t<previous.to){
      previous.bad=true;
      previous.to=Math.max(previous.to,r.u);
    }else if(previous && r.t===previous.to){
      previous.items.push(r);
      previous.to=r.u;
    }else{
      previous={items:[r],to:r.u};
      blocks.push(previous);
    }
  }
  const spans=[];
  for(const block of blocks){
    if(block.bad){skipped++;continue;}
    const [e]=episodes(block.items.map(r=>({start:r.start,end:r.end,stage:r.value})));
    if(!e)continue;
    // Un resumen de sueño sin vigilia explícita no demuestra WASO cero.
    if(!e.awakenings){e.wasoMinutes=null;e.awakenings=null;}
    spans.push(e);
  }
  return {spans,skipped};
}

function dailySeries(type,rows){
  const series=[];
  let skipped=0;
  for(const [date,items] of groups(rows,r=>r.start.slice(0,10))){
    if(summed.has(type) && items.some((r,i)=>(i>0&&items[i-1].u>r.t)||
      (r.end.slice(0,10)!==date && r.end.slice(11,19)!=='00:00:00'))){skipped++;continue;}
    const values=items.map(r=>r.value);
    series.push({date,value:summed.has(type)?values.reduce((a,b)=>a+b,0):median(values)});
  }
  return {series,skipped};
}

export function windows(series,anchor,width){
  return [0,1].map(n=>{
    const values=series.filter(d=>{
      const age=daysBetween(d.date,anchor);
      return age>=n*width && age<(n+1)*width;
    }).map(r=>r.value);
    return {days:values.length,value:values.length>=Math.ceil(width/2)?median(values):null};
  });
}
function during(spans,pulse){
  let i=0;
  for(const e of spans){
    const a=Date.parse(e.start),b=Date.parse(e.end),values=[];
    while(i<pulse.length && pulse[i].t<a)i++;
    while(i<pulse.length && pulse[i].t<b){
      if(pulse[i].u<=b)values.push(pulse[i].value);
      i++;
    }
    e.pulse=typical(values);
    e.samples=values.length;
  }
}
export function report(rows,now=Date.now()){
  const ordered=[...rows].sort((a,b)=>a.t-b.t);
  if(!ordered.length||new Set(rows.map(r=>r.source)).size!==1)throw Error('Selecciona un único origen.');
  const grouped=groups(ordered,r=>r.type);
  const last=ordered.reduce((a,b)=>a.u>b.u?a:b);
  const {spans,skipped}=segments(grouped.get('SleepAnalysis')||[]);
  during(spans,grouped.get('HeartRate')||[]);
  const latest=spans.at(-1),stats=[];
  for(const [type,items] of grouped){
    if(type==='SleepAnalysis')continue;
    const {series,skipped}=dailySeries(type,items);
    stats.push({type,label:types[type][0],unit:types[type][1],series,skipped,
      count:items.length,latest:items.at(-1).end});
  }
  const days=groups(spans,e=>e.date);
  const single=spans.filter(e=>days.get(e.date).length===1);
  if(single.length){
    stats.unshift({type:'sleep',label:'Sueño observado · un bloque',unit:'min',count:single.length,
      series:single.map(e=>({date:e.date,value:e.sleepMinutes})),skipped:days.size-single.length,latest:single.at(-1).end});
  }
  const shifts=[];
  for(let i=1;i<single.length;i++){
    if(daysBetween(single[i-1].date,single[i].date)===1)
      shifts.push(shift(clock(single[i].start),clock(single[i-1].start)));
  }
  return {stats,spans,skipped,anchor:last.end.slice(0,10),last:last.end,
    stale:!latest||now-Date.parse(latest.end)>86400000,
    sleepCount:grouped.get('SleepAnalysis')?.length||0,
    timing:shifts.length>=5?median(shifts):null,pairs:shifts.length};
}

export function experiment(spans,labels){
  const days=groups(spans,e=>e.date);
  const tagged=spans.filter(s=>days.get(s.date).length===1 && [true,false].includes(labels.get(s.date)));
  if(!tagged.length)return null;
  const reference=clock(tagged.at(-1).start);
  const eligible=tagged.filter(s=>shift(clock(s.start),reference)<=120);
  const sides=[true,false].map(flag=>{
    const samples=eligible.filter(e=>labels.get(e.date)===flag);
    return {n:samples.length,minutes:samples.length>=5?median(samples.map(e=>e.sleepMinutes)):null};
  });
  return {sides,omitted:tagged.length-eligible.length};
}

// Diagnóstico voluntario. Sin nombres, fechas, identificadores ni valores de salud.
export function diagnostics(data,stats){
  const bucket=n=>!n?'ninguno':n<5?'1–4':n<30?'5–29':'30+';
  return ['Pulso · compatibilidad de exportación',...data.stats.map(m=>m.label+' · días utilizables '+bucket(m.series.length)),
    'Bloques de sueño '+bucket(data.spans.length),'Vigilia interna explícita '+bucket(data.spans.filter(s=>s.wasoMinutes!==null).length),
    'Solapamientos '+bucket(data.skipped),'Descartes generales '+bucket(stats.invalid+stats.conflicts)].join('\n');
}

function dateBefore(date){
  return new Date(Date.parse(date)-86400000).toISOString().slice(0,10);
}

// Pasos del día civil previo al inicio. Sin cruces de fuentes ni imputación.
export function activityPairs(data){
  const steps=data.stats.find(m=>m.type==='StepCount');
  if(!steps)return null;
  const counts=groups(data.spans,e=>e.date);
  const starts=groups(data.spans,e=>e.start.slice(0,10));
  const map=new Map(steps.series.map(s=>[s.date,s.value]));
  const pairs=[];
  for(const [date,spans] of starts){
    const e=spans[0],value=map.get(dateBefore(date));
    if(spans.length!==1||counts.get(e.date).length!==1||value===undefined)continue;
    pairs.push({date,steps:value,sleep:e.sleepMinutes,start:clock(e.start)});
  }
  const eligible=pairs.filter(p=>shift(p.start,pairs.at(-1).start)<=120);
  const middle=typical(eligible.map(p=>p.steps));
  const low=eligible.filter(p=>p.steps<middle),high=eligible.filter(p=>p.steps>middle);
  const enough=eligible.length>=14 && Math.min(low.length,high.length)>=5;
  return {count:eligible.length,middle,low:low.length,high:high.length,
    less:enough?median(low.map(p=>p.sleep)):null,more:enough?median(high.map(p=>p.sleep)):null};
}

export function explain(data,question){
  const latest=data.spans.at(-1);
  if(question==='quality')return 'Hay '+data.sleepCount+' intervalos de sueño y '+data.spans.length+' bloques. '+
    (data.skipped?'Se han descartado bloques superpuestos. ':'')+
    (data.stale?'No hay un bloque válido de las últimas 24 horas. ':'')+
    'La exportación no confirma el tiempo de uso del reloj. Para revisar una diferencia, compara el mismo día y origen en Zepp y Salud.';
  if(question==='activity'){
    const a=activityPairs(data);
    if(!a)return 'Este origen no aporta pasos. No se combinan con los del teléfono.';
    if(a.less===null)return 'Hay '+a.count+' pares de días con pasos y descanso de horario similar. Se necesitan 14, con al menos cinco a cada lado de la mediana de pasos.';
    return 'Sueño registrado tras días con menos de '+a.middle+' pasos · '+Math.round(a.less)+' min ('+a.low+' días). Con más pasos · '+Math.round(a.more)+' min ('+a.high+' días). Se excluyen empates. Se compara el día civil previo al inicio, que puede cortar un turno nocturno. No prueba causalidad ni cobertura completa.';
  }
  if(question==='pulse'){
    const metric=data.stats.find(m=>m.type==='RestingHeartRate');
    if(!metric)return 'Falta pulso en reposo. El pulso de todo el día incluye actividad y no sustituye al de reposo.';
    const [current,previous]=windows(metric.series,data.anchor,7);
    if(current.value===null||previous.value===null)return 'Pulso en reposo disponible en '+current.days+' y '+previous.days+' días de cada semana. Se requieren cuatro por semana.';
    return 'Hasta '+data.anchor+', mediana de pulso en reposo de '+current.value+' lpm ('+current.days+' días), frente a '+previous.value+' lpm ('+previous.days+' días anteriores). Esta diferencia no permite determinar la recuperación.';
  }
  if(!latest||data.stale)return 'Falta un descanso reciente. Revisa la sincronización de Zepp antes de extraer otro archivo.';
  if(latest.wasoMinutes===null)return 'No hay vigilia explícita dentro del último bloque. No se puede concluir que durmieras sin interrupciones.';
  return 'En el último bloque se registraron '+latest.awakenings+' interrupciones y '+Math.round(latest.wasoMinutes)+' min de vigilia interna. Los huecos se mantienen separados. Contrasta este dato con cómo recuerdas el descanso.';
}
