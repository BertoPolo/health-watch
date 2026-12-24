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
