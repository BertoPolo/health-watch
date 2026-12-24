import {instant} from '../lib/sleep.mjs';
import {xmlChunks} from './archive.mjs';

const day=86400000;
export const types={
  SleepAnalysis:['Sueño','fase'],
  HeartRate:['Pulso','lpm','count/min',1,300],
  RestingHeartRate:['Pulso en reposo','lpm','count/min',1,300],
  HeartRateVariabilitySDNN:['Variabilidad SDNN','ms','ms',0,2000],
  OxygenSaturation:['Oxígeno','%','%',1,100],
  RespiratoryRate:['Respiración','resp/min','count/min',1,120],
  StepCount:['Pasos','pasos','count',0,250000],
  ActiveEnergyBurned:['Energía activa','kcal','kcal',0,20000],
  DistanceWalkingRunning:['A pie o corriendo','km','km',0,1000],
  AppleExerciseTime:['Ejercicio','min','min',0,1440],
  WalkingHeartRateAverage:['Pulso caminando','lpm','count/min',1,300]
};
const phases={Asleep:'asleep',AsleepUnspecified:'asleep',AsleepCore:'light',AsleepDeep:'deep',AsleepREM:'rem',Awake:'awake'};
const iso=s=>s?.replace(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d) ([+-]\d\d)(\d\d)$/,'$1T$2$3:$4');
const decode=s=>s.replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');
export function record(tag,now,stats){
  const a=Object.create(null);
  for(const [,key,value] of tag.matchAll(/\s(\w+)="([^"]*)"/g)) a[key]=value;
  const type=a.type?.replace(/^HK(?:Category|Quantity)TypeIdentifier/,'');
  if(!Object.hasOwn(types,type))return;
  const start=iso(a.startDate),end=iso(a.endDate),t=instant(start),u=instant(end);
  if(u<now-91*day){stats.old++;return;}
  if(!a.sourceName?.trim()||a.sourceName.length>160||!(u>=t)||u>now||u-t>day){stats.invalid++;return;}
  const source=decode(a.sourceName);
  let value;
  if(type==='SleepAnalysis'){
    const stage=a.value?.replace(/^HKCategoryValueSleepAnalysis/,'');
    if(stage==='InBed'){stats.inBed++;return;}
    if(!Object.hasOwn(phases,stage)||u===t){stats.invalid++;return;}
    value=phases[stage];
  }else{
    const [,,unit,min,max]=types[type];
    value=Number(a.value);
    if(type==='DistanceWalkingRunning'&&a.unit==='m'){value/=1000;a.unit='km';}
    if(type==='ActiveEnergyBurned'&&a.unit==='kJ'){value/=4.184;a.unit='kcal';}
    if(type==='OxygenSaturation' && value>0 && value<1) value*=100;
    if(!/^\d+(?:\.\d+)?$/.test(a.value)||a.unit!==unit||!(value>=min&&value<=max)||
      (type==='StepCount'&&!Number.isInteger(value))){stats.invalid++;return;}
  }
  return {source,type,start,end,t,u,value};
}

// Solo etiquetas Record de Apple. Sin DOM, resolución de entidades, metadatos ni rutas GPS.
export async function importHealth(file,now=Date.now(),progress){
  const stats={old:0,invalid:0,inBed:0,duplicates:0,conflicts:0};
  const groups=new Map(), seen=new Map();
  let buffer='',root=false,closed=false,total=0;
  for await(const part of xmlChunks(file,progress)){
    buffer+=part;
    let i=0;
    while(true){
      const open=buffer.indexOf('<',i);
      if(open<0){i=buffer.length;break;}
      const comment=buffer.startsWith('<!--',open);
      const end=buffer.indexOf(comment?'-->':'>',open);
      if(end<0){i=open;break;}
      i=end+(comment?3:1);
      if(comment)continue;
      const tag=buffer.slice(open,i);
      if(/^<HealthData(?:\s|>)/.test(tag)){if(root)throw Error('XML ambiguo');root=true;continue;}
      if(tag==='</HealthData>'){closed=true;continue;}
      if(!root||closed||!/^<Record\s/.test(tag))continue;
      const r=record(tag,now,stats);
      if(!r)continue;
      const key=JSON.stringify([r.source,r.type,r.t,r.u]);
      if(seen.has(key)){
        const prior=seen.get(key);
        if(prior.value!==r.value){prior.conflict=true;stats.conflicts++;}
        else stats.duplicates++;
        continue;
      }
      if(++total>300000||groups.size>100)throw Error('Demasiadas muestras para la memoria del navegador.');
      seen.set(key,r);
      if(!groups.has(r.source))groups.set(r.source,[]);
      groups.get(r.source).push(r);
    }
    buffer=buffer.slice(i);
    if(buffer.length>1048576)throw Error('Etiqueta XML demasiado grande.');
  }
  if(!root||!closed||buffer.trim())throw Error('No se pudo verificar un XML completo de Salud.');
  const sources=[];
  for(const [name,rows] of groups){
    const data=rows.filter(r=>!r.conflict).sort((a,b)=>a.t-b.t);
    if(data.length)sources.push({name,rows:data});
  }
  return {sources,stats};
}
