import {connectPanel} from './ble.mjs';
import {diagnostics,experiment,windows,explain} from './report.mjs';
const $=id=>document.getElementById(id);
const set=(id,text)=>{$(id).textContent=text;};
const node=(tag,text='',cls='')=>{
  const elem=document.createElement(tag);elem.textContent=text;elem.className=cls;return elem;
};
const duration=min=>{
  const n=Math.round(min);
  return Math.floor(n/60)+' h '+n%60+' min';
};
const fmt=v=>v.toLocaleString('es-ES',{maximumFractionDigits:2});
const stamp=date=>date.slice(0,10)+' · '+date.slice(11,16);
const tile=(label,value)=>{
  const t=node('div',label,'tile');t.append(node('strong',value));return t;
};
let worker,data,stats,limit=10;
const marks=new Map();
function reset(){
  worker?.terminate();worker=data=stats=null;
  marks.clear();limit=10;
  for(const id of ['answer','source','metrics','overview','sleep','diagnostic','impact','counts','fresh','reason','title','anchor','timing','copied']) set(id,'');
  for(const id of ['selector','results','clear','progress'])$(id).hidden=true;
  $('file').value='';
  set('status','Sin archivo seleccionado.');
}
$('clear').onclick=reset;
window.addEventListener('pagehide',reset);
$('file').onchange=()=>{
  const file=$('file').files[0];
  if(!file)return;
  reset();
  $('clear').hidden=false;
  $('progress').value=0;
  $('progress').hidden=false;
  set('status','Procesando en el dispositivo…');
  const current=worker=new Worker('/real/import-worker.mjs',{type:'module'});
  const fail=msg=>{reset();set('status',msg);};
  current.onerror=()=>{if(current===worker)fail('No se pudo iniciar la lectura local. Prueba a recargar.');};
  current.onmessage=({data:r})=>{
    if(current!==worker)return;
    if(r.error){fail(r.error);return;}
    if(r.progress!==undefined){$('progress').value=r.progress;return;}
    $('progress').hidden=true;
    if(r.sources){
      stats=r.stats;
      if(!r.sources.length){
        fail('Sin registros compatibles recientes. Comprueba los permisos de Zepp en Salud y sincroniza antes de exportar.');return;
      }
      $('selector').hidden=false;
      $('source').add(new Option('Selecciona el origen…',''));
      r.sources.forEach(({name,count},i)=>$('source').add(new Option(name+' · '+count+' registros',i)));
      set('counts','En todo el archivo, '+stats.duplicates+' duplicados, '+stats.conflicts+' conflictos, '+stats.invalid+' descartes por formato, fecha o unidad, '+stats.inBed+' intervalos en cama y '+stats.old+' registros antiguos excluidos.');
      set('status','Archivo leído. Elige Zepp si aparece. No mezclamos orígenes.');
    }else if(r.report && String(r.index)===$('source').value){
      data=r.report;render();
    }
  };
  worker.postMessage({file});
};
$('source').onchange=()=>{
  $('results').hidden=true;
  data=null;marks.clear();limit=10;set('copied','');set('diagnostic','');
  if($('source').value!=='')worker.postMessage({index:Number($('source').value)});
};
function render(){
  $('results').hidden=false;
  const e=data.spans.at(-1);
  set('title',e?'Último bloque de sueño':'Sin sueño interpretable');
  set('fresh','Última medición de cualquier tipo · '+stamp(data.last)+'. Fechas y horas según el archivo.');
  $('overview').replaceChildren();
  if(e){
    const grid=node('div','','grid');
    grid.append(tile('Sueño registrado',duration(e.sleepMinutes)),tile('Vigilia interna',e.wasoMinutes===null?'Sin dato':fmt(e.wasoMinutes)+' min'));
    $('overview').append(node('p',stamp(e.start)+' → '+stamp(e.end)),grid);
  }
  set('reason',(e?(data.stale?'El último bloque tiene más de 24 horas. ':''):'Faltan intervalos de sueño compatibles. ')+
    'El archivo no acredita el uso continuo del reloj ni la sincronización actual. No calificamos el descanso. Bloques con solapamientos excluidos · '+data.skipped+'.');
  set('timing',data.timing===null?'Faltan cinco pares de días consecutivos con un solo bloque para comparar horarios.':
    'Cambio mediano de la hora de inicio · '+fmt(data.timing)+' min entre '+data.pairs+' pares de días consecutivos con un solo bloque.');
  set('diagnostic',diagnostics(data,stats));
  metrics();sleep();impact();ask();
}
function ask(){if(data)set('answer',explain(data,$('question').value));}
$('question').onchange=ask;
function metrics(){
  if(!data)return;
  const width=Number($('period').value);
  set('anchor','Hasta el '+data.anchor+' inclusive. El último día puede estar incompleto.');
  $('metrics').replaceChildren();
  for(const m of data.stats){
    const article=node('article'),grid=node('div','','grid');
    const periods=windows(m.series,data.anchor,width);
    for(const [i,w] of periods.entries()){
      const label=(i?'Anterior':'Reciente')+' · '+w.days+'/'+width+' días';
      grid.append(tile(label,w.value===null?'Sin base':m.type==='sleep'?duration(w.value):fmt(w.value)+' '+m.unit));
    }
    article.append(node('h3',m.label),grid);
    if(periods.every(w=>w.value!==null)){
      const diff=periods[0].value-periods[1].value;
      article.append(node('p','Diferencia entre medianas · '+(diff>0?'+':'')+fmt(diff)+' '+(m.unit==='%'?'puntos porcentuales':m.unit)));
    }
    article.append(node('p',m.count+' registros · último '+stamp(m.latest)+' · '+m.skipped+' días excluidos.'));
    $('metrics').append(article);
  }
}
function sleep(){
  $('sleep').replaceChildren();
  const dates=new Map();
  for(const e of data.spans)dates.set(e.date,(dates.get(e.date)||0)+1);
  for(const e of data.spans.slice(-limit).reverse()){
    const item=node('article');
    item.append(node('h3',stamp(e.start)+' → '+stamp(e.end)),
      node('p',duration(e.sleepMinutes)+' de sueño · '+(e.awakenings===null?'sin vigilia explícita':e.awakenings+' interrupciones · '+fmt(e.wasoMinutes)+' min despierto')));
    if(e.pulse!==null)item.append(node('p','Pulso mediano en el bloque · '+fmt(e.pulse)+' lpm ('+e.samples+' muestras).'));
    if(e.stages.deep+e.stages.light+e.stages.rem>0)item.append(node('p','Ligero '+fmt(e.stages.light)+' · profundo '+fmt(e.stages.deep)+' · REM '+fmt(e.stages.rem)+' · sin fase '+fmt(e.stages.asleep)+' min.'));
    if(dates.get(e.date)===1){
      const label=node('label','¿Habías trabajado antes de dormir?'),select=node('select');
      for(const [value,name] of [['','Sin indicar'],['yes','Sí'],['no','No']])select.add(new Option(name,value));
      select.value=marks.has(e.date)?marks.get(e.date)?'yes':'no':'';
      select.onchange=()=>{
        if(select.value==='')marks.delete(e.date);else marks.set(e.date,select.value==='yes');
        impact();
      };
      label.append(select);item.append(label);
    }else item.append(node('p','Varios bloques con esta fecha de fin. Excluidos de la comparación de turnos.'));
    $('sleep').append(item);
  }
  $('more').hidden=data.spans.length<=limit;
  $('habits').hidden=!data.spans.length;
}
function impact(){
  const result=experiment(data.spans,marks);
  if(!result){set('impact','Usa las preguntas de cada bloque para empezar.');return;}
  const [yes,no]=result.sides;
  set('impact','Con trabajo · '+yes.n+' días. Sin trabajo · '+no.n+' días. Fuera de horario comparable · '+result.omitted+'.\n'+
    (yes.minutes===null||no.minutes===null?'Para comparar hacen falta cinco días de cada grupo.':
      'Sueño mediano registrado tras trabajar · '+duration(yes.minutes)+'. Sin trabajo · '+duration(no.minutes)+'. Puede haber registros parciales. La diferencia no demuestra causalidad.'));
}
$('period').onchange=metrics;
$('more').onclick=()=>{limit+=10;sleep();};
$('copyReport').onclick=async()=>{
  if(!data)return;
  try{await navigator.clipboard.writeText($('diagnostic').textContent);set('copied','Copiado al portapapeles. No se ha enviado.');}
  catch{set('copied','Selecciona el texto y cópialo manualmente.');}
};
connectPanel($);
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
