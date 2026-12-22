import './reader.mjs';
import {routine,stressContext} from '../lib/context.mjs';
import { analyse, POLICY } from '../lib/analysis.mjs';
import { scenarioOptions, buildScenario } from '../lib/scenarios.mjs';
import { prepareAiEvidence } from '../lib/ai-contract.mjs';
const el = id => document.getElementById(id);
import {periods, daily, reading, definitions, answer, questions} from '../lib/daily.mjs';
let now = new Date();
const select = el('scenario');
for (const option of scenarioOptions) { const node = document.createElement('option'); node.value = option.id; node.textContent = option.label; select.append(node); }
select.value = 'stable';
const diaryKey = 'health-watch-demo-journal-v1';
function setText(id, text) { el(id).textContent = String(text); }
function ageText(n) { return n === null ? 'No disponible' : (n < 1 ? Math.round(n*60)+' minutos' : Math.round(n)+' horas')+' atrás'; }
function renderCheck(parent, ok, text) { const d = document.createElement('div');d.className='check'+(ok?'':' bad');const i=document.createElement('i');i.textContent=ok?'✓':'!';const span=document.createElement('span');span.textContent=text;d.append(i,span);parent.append(d); }
function renderAudit(result) {
  const checks = el('quality-checks');checks.replaceChildren();
  renderCheck(checks,result.syncAgeHours!==null && result.syncAgeHours<=POLICY.maxSyncAgeHours,'Sincronización reciente (máximo 24 h)');
  renderCheck(checks,result.last?.worn===true && result.last.wearCoverage>=POLICY.minCoverage,'Cobertura de uso conocida ≥ 80 %');
  renderCheck(checks,!!result.last && result.last.valid,'Duración, WASO y coherencia del registro');
  renderCheck(checks,result.baselineMinutes!==null,'Historial de comparación disponible');
  const audit=el('audit');audit.replaceChildren();
  const steps=[
    ['Fuente','Simulador, nunca un reloj real',true],
    ['Frescura','Última sincronización: '+ageText(result.syncAgeHours),result.syncAgeHours!==null&&result.syncAgeHours<=24],
    ['Última noche', result.last ? result.last.date+' · '+(result.last.valid?'datos aptos':result.last.issues.join('; ')):'Sin registro',!!result.last?.valid],
    ['Referencia',result.baselineMinutes===null?'No calculable con las condiciones actuales':result.baselineMinutes+' min WASO (mediana histórica)',result.baselineMinutes!==null],
    ['Decisión',result.reasons[0] || result.title,result.kind==='pattern'||result.kind==='stable']
  ];
  for(const [title,body,ok] of steps){const box=document.createElement('div');box.className='audit-item'+(ok?'':' blocked');const badge=document.createElement('div');badge.className='status';badge.textContent=(ok?'✓':'○')+' '+title.toUpperCase();const p=document.createElement('p');p.textContent=body;box.append(badge,p);audit.append(box);}
}
function renderBars(result){
 const root=el('bars');root.replaceChildren();
 const nights=result.nights.slice(-11);
 for(const night of nights){const column=document.createElement('div');column.className='bar-col'+(night.valid?'':' invalid');const bar=document.createElement('div');bar.className='bar';const minutes=typeof night.wasoMinutes==='number' && Number.isFinite(night.wasoMinutes)?night.wasoMinutes:0;bar.style.height=Math.max(3,Math.min(100,minutes/90*100))+'%';bar.title=night.date+': '+(night.valid?night.wasoMinutes+' min':'registro excluido');const val=document.createElement('span');val.className='value';val.textContent=night.valid?Math.round(minutes):'—';const tick=document.createElement('small');tick.textContent=night.date.slice(-2);column.append(bar,val,tick);root.append(column);}
}
function render(){
 now=new Date();
 const choice=select.value, data=buildScenario(choice,now);
 const key='pulso:excluded:'+choice+':'+data.nights.map(n=>n.date).sort().at(-1);
 let excluded=false;
 try { excluded=localStorage.getItem(key)==='1'; } catch {}
 const latest=analyse(data,now).last;
 for(const n of data.nights) if(n.date===latest?.date) n.excluded=excluded;
 const result=analyse(data,now);
 const toggle=el('exclude');
 toggle.hidden=!latest?.valid;
 toggle.textContent=excluded?'Volver a incluir el descanso':'Marcar registro erróneo y excluir';
 toggle.onclick=()=>{
   try {
     if(excluded) localStorage.removeItem(key); else localStorage.setItem(key,'1');
   } catch { setText('feedback','No se pudo guardar la exclusión.');return; }
   render();
 };
 setText('feedback',excluded?'Excluido de la simulación en este navegador.':'');
 renderDaily(result,data);
 const option=scenarioOptions.find(x=>x.id===choice);
 setText('scenario-description',option.description);setText('phone-date',new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'long',year:'numeric'}).format(now));
 setText('insight-title',result.title);setText('insight-detail',result.detail);setText('insight-advice',result.recommendation);
 setText('insight-grade',result.kind==='pattern'?'PATRÓN · REVISIÓN RECOMENDADA':result.grade==='sin-datos'?'NO CONCLUYENTE · NO GENERAR ALERTA':'INFORMACIÓN · SIN ALARMA');
 // Nunca mostrar valores históricos o parciales como si fueran una medición válida de anoche.
 const last=result.last, allowed=last?.valid && !['stale','stale-night','invalid'].includes(result.kind);
 setText('sleep-val',allowed?Math.floor(last.sleepMinutes/60)+' h '+last.sleepMinutes%60+' m':'—');
 setText('waso-val',allowed?Math.round(last.wasoMinutes)+' min':'—');
 setText('last-sync',ageText(result.syncAgeHours));setText('valid-nights',result.validCount+'/'+result.nights.length);
 setText('baseline',result.baselineMinutes===null?'No disponible':Math.round(result.baselineMinutes)+' min');
 renderBars(result);renderAudit(result);renderAiPreview(data);
}
select.addEventListener('change',render);
document.querySelectorAll('.tab').forEach(tab=>tab.addEventListener('click',()=>{const name=tab.dataset.tab;document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t===tab));document.querySelectorAll('.phone-view').forEach(v=>v.classList.toggle('active',v.id==='view-'+name));}));
function loadNotes(){try{const obj=JSON.parse(localStorage.getItem(diaryKey)||'[]');return Array.isArray(obj)?obj.filter(x=>x&&typeof x.text==='string'&&typeof x.createdAt==='string').slice(-20):[]}catch{return []}}
let notes=loadNotes();
function showNotes(){const node=el('journal-entries');node.replaceChildren();for(const item of notes.slice().reverse()){const card=document.createElement('div');card.className='entry';const small=document.createElement('small');small.textContent=new Date(item.createdAt).toLocaleString('es-ES');const body=document.createElement('div');body.textContent=item.text;card.append(small,body);node.append(card)}}
el('journal-form').addEventListener('submit',evt=>{evt.preventDefault();const text=el('journal-note').value.trim();if(!text)return;if(notes.length>=20){setText('journal-status','Diario de prueba lleno. Se conservan las notas anteriores.');return;}const updated=[...notes,{text:text.slice(0,500),createdAt:new Date().toISOString()}].slice(-20);try{localStorage.setItem(diaryKey,JSON.stringify(updated));notes=updated;el('journal-note').value='';setText('journal-status','Nota guardada únicamente en este navegador.');showNotes()}catch{setText('journal-status','Error: no se ha podido guardar la nota.');}});


function renderAiPreview(data) {
  const snapshot=prepareAiEvidence(data,now);
  el('copy').disabled=!snapshot.allowed;setText('copied','');
  setText('ai-verdict-status',snapshot.allowed?'Apto para preparar':'Análisis bloqueado');
  setText('ai-verdict',snapshot.allowed
    ? 'Resumen disponible para copiar. Sigue siendo una simulación.'
    : 'No se utilizaría IA para interpretar esta medición: '+(snapshot.reason||'Datos insuficientes.'));
  setText('ai-preview',snapshot.allowed
    ? 'SIMULACIÓN · No son datos personales. Explica sin diagnosticar.\n'+JSON.stringify(snapshot.evidence,null,2)
    : 'No se prepara ninguna solicitud externa con estos datos.');
}
function row(root,label,value){
  const line=document.createElement('div');
  const name=document.createElement('span'), v=document.createElement('strong');
  name.textContent=label;v.textContent=value;
  line.append(name,v);root.append(line);
}
const options={wasoMinutes:['WASO','min'],sleepMinutes:['Sueño','min'],...definitions};
for(const [id,[label]] of Object.entries(options)) el('metric').add(new Option(label,id));
questions.forEach((q,i)=>el('question').add(new Option(q,i)));

function renderDaily(result,data){
  const report=daily(result), n=result.last;
  const timing=routine(result);
  setText('routine',timing?
    'Cambio habitual de '+timing.minutes+' min entre días consecutivos (mediana de '+timing.count+' pares en 14 días). '+
      (timing.current?'Último cambio de '+timing.last+' min.':'Falta el día anterior.') :
    'Sin comparación. Se necesitan cinco pares de días consecutivos y un descanso reciente válido.');
  const feeling=el('feeling');
  if(feeling.dataset.scenario!==data.id) feeling.value='';
  feeling.dataset.scenario=data.id;
  feeling.onchange=()=>setText('context',stressContext(feeling.value,report.metrics.stress));
  feeling.onchange();
  const episode=el('episode');
  episode.replaceChildren();
  const timeline=el('timeline');
  timeline.replaceChildren();
  timeline.hidden=!report.usable;
  setText('interruptions','');
  if(report.usable){
    const labels={light:'Ligero',deep:'Profundo',rem:'REM',awake:'Vigilia'};
    for(const [stage,length] of n.chunks){
      const segment=document.createElement('span');
      segment.className=stage;
      segment.style.flexGrow=length;
      segment.title=labels[stage]+' · '+length+' min';
      timeline.append(segment);
    }
    const pauses=n.chunks.filter(([stage])=>stage==='awake').map(([,length])=>length);
    const description=pauses.length?
      'En naranja, '+pauses.length+' '+(pauses.length===1?'interrupción':'interrupciones')+' de '+pauses.join(' + ')+' min. Total de '+n.wasoMinutes+' min de vigilia.':'Sin vigilia interna registrada.';
    timeline.setAttribute('aria-label',description);
    setText('interruptions',description);
    row(episode,n.date,n.start.slice(11,16)+' – '+n.end.slice(11,16));
    row(episode,'Despertares',n.awakenings);
    row(episode,'Ligero · profundo · REM',[n.stages.light,n.stages.deep,n.stages.rem].join(' · ')+' min');
    for(const nap of data.naps) row(episode,'Siesta separada · '+nap.date,nap.sleepMinutes+' min');
  } else row(episode,'Sin evaluar',result.reasons[0]);
  const sensors=el('sensors');
  sensors.replaceChildren();
  for(const m of Object.values(report.metrics)){
    const card=document.createElement('div');card.className='data-box';
    row(card,m.label,m.value===null?'Sin dato fiable':m.value+' '+m.unit);
    row(card,'Mediana · '+m.count+' registros',m.baseline===null?'—':m.baseline+' '+m.unit);
    if(m.trend) row(card,'Tres descansos',m.trend);
    sensors.append(card);
  }
  const {pulse,steps}=report.metrics;
  const summary=[pulse,steps].map(m=>m.label+' · '+(m.value===null?'sin dato fiable':m.value+' '+m.unit));
  setText('daily',report.usable?[...summary,...report.changes].join('\n'):'No se interpretan los sensores de este descanso. '+result.reasons[0]);
  const ask=()=>setText('answer',answer(Number(el('question').value),result,report));
  el('question').onchange=ask;ask();
  function history(){
    const root=el('history'),key=el('metric').value;
    root.replaceChildren();
    if(!result.nights.length) root.textContent='Sin registros';
    const width=Number(el('window').value);
    if(width>1){
      for(const group of periods(result.nights,key,width)){
        const line=document.createElement('div');
        line.className='history-line';
        row(line,group.label+' · '+group.count+' registros',group.median===null?'—':group.median+' '+options[key][1]);
        root.append(line);
      }
      return;
    }
    for(const night of result.nights.slice().reverse()){
      const v=key in definitions?reading(night,key):night[key];
      const line=document.createElement('div');
      line.className='history-line';
      row(line,night.date,!night.valid?'Excluido':v===null?'Sin dato':v+' '+options[key][1]);
      root.append(line);
    }
  }
  el('window').onchange=history;el('metric').onchange=history;history();
}
el('copy').onclick=async()=>{
  render();
  if(el('copy').disabled) return;
  try {
    await navigator.clipboard.writeText(el('ai-preview').textContent);
    setText('copied','Copiado. No se ha enviado nada.');
  } catch { setText('copied','Abre el resumen y selecciona el texto para copiarlo manualmente.'); }
};
render();showNotes();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();});
if('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>setText('feedback','Sin caché para uso sin conexión.'));
