// Los escenarios son enteramente ficticios y usan fechas relativas para probarse cualquier día.
export const scenarioOptions = [
  {id:'no-watch',label:'Sin reloj durante un día',description:'No lleva el reloj. El motor no debe llamar anomalía a la ausencia de datos.'},
  {id:'partial',label:'Noche registrada parcialmente',description:'Existe un valor de WASO llamativo pero el registro solo cubre una parte de la noche.'},
  {id:'single',label:'WASO alto una noche',description:'Muchos minutos de vigilia en un solo descanso.'},
  {id:'pattern',label:'WASO alto tres noches',description:'Varias noches completas muestran una elevación consistente.'},
  {id:'stable',label:'Noche habitual',description:'Datos recientes y calidad suficiente, sin cambios llamativos.'},
  {id:'unknown',label:'Cobertura desconocida',description:'Hay minutos de sueño, pero no sabemos si se llevaba correctamente el reloj.'},
  {id:'no-sync',label:'Sincronización antigua',description:'Datos que pueden parecer completos pero llevan días sin actualizarse.'},
  ...[
    ['brief','Seis despertares breves','36 minutos de vigilia repartidos en seis interrupciones.'],
    ['extended','Un despertar prolongado','Los mismos 36 minutos de vigilia en una sola interrupción.'],
    ['stress','Índice de estrés elevado','En Salud puedes indicar cómo te sientes y contrastarlo con el sensor.'],
    ['empty','Sin mediciones','Sin registros de sueño ni sensores.'],
    ['away','Tres días sin reloj','Ausencia confirmada aunque hay sincronización.'],
    ['short','Descanso corto','Tres horas registradas. El filtro conservador bloquea la comparación.'],
    ['day','Sueño diurno','Horario habitual de día, sin penalización por la hora.'],
    ['shift','Cambio de turno','El horario nuevo aún no tiene referencia propia.'],
    ['nap','Descanso y siesta','La siesta etiquetada se conserva por separado.'],
    ['duplicate','Fecha duplicada','Dos versiones de la última noche. Se excluyen ambas.'],
    ['shuffle','Datos desordenados','La cronología se reconstruye antes del análisis.'],
    ['sensor','Error de sensor','Valores imposibles o incompletos sin invalidar el sueño.'],
    ['pulse','Cambio de pulso','Tres noches con pulso más alto. No determina una causa.'],
    ['long','Tres meses de historial','Cambio sostenido en la última semana.']
  ].map(([id,label,description])=>({id,label,description}))
];

import { episodes } from './sleep.mjs';
function createNight(wake,waso,length=440,interruptions=2){
  let t=wake-length*60000;
  const chunks=interruptions===2?[
    ['light',60],['awake',Math.floor(waso/2)],['deep',40],
    ['awake',Math.ceil(waso/2)],['rem',30],['light',length-130-waso]
  ]:[
    ['deep',40],
    ...Array.from({length:interruptions},()=>[['light',45],['awake',waso/interruptions]]).flat(),
    ['rem',30],['light',length-70-45*interruptions-waso]
  ];
  const samples=chunks.map(([stage,duration])=>{
    const start=new Date(t).toISOString();
    t+=duration*60000;
    return {start,end:new Date(t).toISOString(),stage};
  });
  return {...episodes(samples)[0],chunks,source:'demo',worn:true,wearCoverage:0.96,complete:true};
}

export function buildScenario(id, now = new Date()) {
  const count=id==='empty'?0:id==='long'?90:11;
  // Reloj ficticio en UTC, nunca se toma la zona del servidor como hora del usuario.
  const wake=new Date(now);
  wake.setUTCHours(['day','shift'].includes(id)?17:10,0,0,0);
  if(wake>now) wake.setUTCDate(wake.getUTCDate()-1);
  const nights=[];
  for(let i=count-1;i>=0;i--){
    const waso=(id==='pattern' && i<3 || id==='long' && i<7 || id==='single' && !i)
      ? 71-i*3 : [22,25,21,18,24,17,20][i%7];
    const end=+wake-i*86400000-(id==='shift' && i?7*3600000:0);
    const night=createNight(end,waso,id==='short' && !i?180:440);
    if(i===0 && ['brief','extended'].includes(id)) Object.assign(night,createNight(end,36,440,id==='brief'?6:1));
    night.metrics={pulse:55+i%5+(id==='pulse' && i<3?16:0),hrv:43+i%7,
      spo2:96+i%3,stress:id==="stress" && i<3?84:30+i%10,steps:4000+(i*1721)%8500};
    if(id==='away' && i<3 || id==='no-watch' && !i){
      nights.push({date:night.date,worn:false,wearCoverage:0,recordedMinutes:0,sleepMinutes:null,wasoMinutes:null});
    } else nights.push(night);
  }
  const last=nights.at(-1), naps=[];
  if(id==='partial') Object.assign(last,createNight(+wake,78),{wearCoverage:0.34,complete:false});
  if(id==='unknown') last.worn=null;
  if(id==='duplicate') nights.push({...last});
  if(id==='shuffle') nights.reverse();
  if(id==='sensor') last.metrics={pulse:-4,hrv:null,spo2:104,stress:NaN,steps:-1};
  if(id==='nap'){
    const end=+wake-12*3600000;
    naps.push(episodes([{stage:'asleep',start:new Date(end-1800000).toISOString(),end:new Date(end).toISOString()}])[0]);
  }
  const age=id==='no-watch'?30:id==='no-sync'?55:0;
  return {id,source:'SIMULACIÓN · DATOS FICTICIOS',lastSyncAt:new Date(+now-age*3600000).toISOString(),nights,naps};
}
