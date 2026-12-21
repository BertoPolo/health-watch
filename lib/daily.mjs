import {median} from './analysis.mjs';
import {comparable, daysBetween} from './sleep.mjs';

// Contrato exclusivo del simulador. Los valores son agregados por episodio,
// salvo los pasos del día anterior al inicio del descanso.
export const definitions={
  pulse:['Pulso nocturno','lpm',1,300],
  hrv:['Variabilidad · RMSSD','ms',0,1000],
  spo2:['Oxígeno estimado','%',1,100],
  stress:['Índice de estrés','/100',0,100],
  steps:['Pasos previos','pasos',0,200000]
};
export function reading(n,key){
  const v=n?.metrics?.[key], [, ,min,max]=definitions[key];
  return n?.valid && n.source==='demo' && Number.isFinite(v) && v>=min && v<=max &&
    (key!=='steps'||Number.isInteger(v)) ? v : null;
}
export function daily(result){
  const {last,nights,kind}=result;
  const usable=['single','stable','pattern','baseline'].includes(kind);
  const rows=usable?nights.filter(n=>n.valid && comparable(n,last) && daysBetween(n.date,last.date)<=35):[];
  const history=rows.filter(n=>daysBetween(n.date,last.date)>2);
  const recent=rows.filter(n=>daysBetween(n.date,last.date)<=2);
  const metrics={};
  for(const [key,[label,unit]] of Object.entries(definitions)){
    const value=usable?reading(last,key):null;
    const series=history.map(n=>reading(n,key)).filter(v=>v!==null);
    const baseline=series.length>=5?median(series):null;
    let trend='';
    if(value!==null && baseline!==null && recent.length===3){
      const mad=median(series.map(v=>Math.abs(v-baseline)));
      const limit=Math.max(3*mad,1);
      for(const sign of [-1,1]){
        if(recent.every(n=>reading(n,key)!==null && sign*(reading(n,key)-baseline)>limit))
          trend=sign===1?'por encima':'por debajo';
      }
    }
    metrics[key]={label,unit,value,baseline,trend,count:series.length};
  }
  const changes=Object.values(metrics).filter(m=>m.trend).map(m=>m.label+' '+m.trend+' de su referencia durante tres descansos.');
  const pairs=rows.filter(n=>reading(n,'steps')!==null);
  return {usable,metrics,changes,pairs};
}

export const questions=[
  '¿Qué ha cambiado en el descanso?',
  '¿Qué relación hay entre pasos y WASO?',
  '¿Está cambiando el pulso?',
  '¿Qué indicadores han cambiado?',
  '¿Cómo va la recuperación?',
  '¿Qué tres cosas puedo probar?'
];
export function answer(index,result,report){
  const {metrics,changes,pairs}=report;
  if(!report.usable || result.baselineMinutes===null) return result.title+'. '+result.detail+' '+result.reasons.join(' ');
  const sleep=result.title+'. '+result.last.wasoMinutes+' min de vigilia frente a una mediana de '+result.baselineMinutes+' min en '+result.referenceCount+' descansos. No identifica la causa.';
  const pulse=metrics.pulse;
  switch(index){
    case 1:{
      if(pairs.length<14) return 'Solo hay '+pairs.length+' pares válidos de pasos y descanso. Mínimo experimental de 14.';
      const mid=median(pairs.map(n=>n.metrics.steps));
      const low=pairs.filter(n=>n.metrics.steps<mid), high=pairs.filter(n=>n.metrics.steps>mid);
      if(Math.min(low.length,high.length)<5) return 'No hay suficientes días con niveles de actividad distintos.';
      const describe=group=>median(group.map(n=>n.wasoMinutes))+' min ('+group.length+' días)';
      return 'WASO mediano tras días con menos de '+mid+' pasos, '+describe(low)+'. Con más pasos que esa mediana, '+describe(high)+'. Se excluyen empates. Esta comparación no demuestra causalidad.';
    }
    case 2:return pulse.value===null || pulse.baseline===null?'Faltan datos de pulso comparables.':
      pulse.value+' lpm frente a '+pulse.baseline+' lpm de referencia ('+pulse.count+' descansos). '+(pulse.trend?'Tres registros '+pulse.trend+'.':'Sin cambio repetido según la regla experimental.');
    case 3:return sleep+' '+(changes.join(' ')||'Sin otros cambios repetidos detectados con los sensores evaluables.');
    case 4:return sleep+' La recuperación no puede determinarse solo con estos datos. Contrasta tu energía al despertar con tu diario.';
    case 5:return sleep+' 1. Anota cómo te sientes al levantarte. 2. Revisa si coincidieron ruido o interrupciones. 3. Compara los próximos descansos del mismo turno.';
    default:return sleep;
  }
}

// Bloques retrospectivos sin imputar días perdidos. Solo descriptivo.
export function periods(nights,key,width){
  if(![7,30].includes(width)) throw RangeError('Ventana no admitida');
  const end=nights.at(-1)?.date;
  const groups=[];
  for(const n of nights){
    const age=daysBetween(n.date,end);
    if(!(age>=0 && age<width*12)) continue;
    const i=Math.floor(age/width);
    groups[i]??=[];
    if(!n.valid || !comparable(n,nights.at(-1))) continue;
    const value=['wasoMinutes','sleepMinutes'].includes(key)?n[key]:reading(n,key);
    if(value!==null) groups[i].push(value);
  }
  return Array.from({length:groups.length},(_,i)=>{
    const values=groups[i]??[];
    return {label:i*width+'–'+((i+1)*width-1)+' días atrás',count:values.length,
      median:values.length>=3?median(values):null};
  });
}
