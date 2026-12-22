import test from 'node:test';
import assert from 'node:assert/strict';
import {analyse,inspectNight} from '../lib/analysis.mjs';
import {buildScenario} from '../lib/scenarios.mjs';
import {daily,answer} from '../lib/daily.mjs';
import {prepareAiEvidence} from '../lib/ai-contract.mjs';
import {episodes,instant} from '../lib/sleep.mjs';

const now=new Date('2026-03-29T18:00Z');
const data=id=>buildScenario(id,now);
const run=id=>analyse(data(id),now);
for(const [id,kind] of Object.entries({empty:'invalid',away:'invalid',short:'invalid',day:'stable',
  shift:'baseline',nap:'stable',duplicate:'invalid',shuffle:'stable',sensor:'stable',pulse:'stable',long:'pattern'})){
  test(id,()=>assert.equal(run(id).kind,kind));
}
test('una copia no confirma un patrón',()=>{
  const r=data('single');r.nights.push({...r.nights.at(-1)});
  assert.equal(analyse(r,now).kind,'invalid');
  assert.equal(prepareAiEvidence(r,now).allowed,false);
});
test('uso, fecha, duración y exclusiones',()=>{
  const n=data('stable').nights[0];
  for(const patch of [{date:'2026-02-31',start:undefined,end:undefined},{worn:null},{sleepMinutes:439},{excluded:true},{complete:false},{end:3}]){
    assert.equal(inspectNight({...n,...patch}).valid,false);
  }
  assert.ok(Number.isNaN(instant('2026-02-31T12:00Z')));
});
test('no mezclar una elevación antigua con una aislada',()=>{
  const r=data('pattern');r.nights.splice(-3,2);
  assert.equal(analyse(r,now).kind,'single');
});
test('sincronizar no rejuvenece la medición',()=>{
  const r=data('pattern');r.nights.splice(-2);
  assert.equal(analyse(r,now).kind,'stale-night');
  r.lastSyncAt='2026-03-29T19:00Z';
  assert.equal(analyse(r,now).kind,'stale');
});
test('la sincronización debe incluir el final',()=>{
  const r=data('pattern');r.lastSyncAt='2026-03-29T09:00Z';
  assert.equal(analyse(r,now).kind,'invalid');
});
test('vigilia interna, horario de verano, orden, medianoche y cortes',()=>{
  const times=['28T23:00+01:00','28T23:30+01:00','29T01:55+01:00','29T03:05+02:00','29T04:05+02:00','29T04:10+02:00'].map(t=>'2026-03-'+t);
  const parts=['awake','light','awake','deep','awake'].map((stage,i)=>({stage,start:times[i],end:times[i+1]}));
  const [e]=episodes([...parts,parts[2]].reverse());
  assert.deepEqual([e.sleepMinutes,e.wasoMinutes,e.awakenings,e.date],[205,10,1,'2026-03-29']);
  assert.equal(episodes([parts[1],parts[3]]).length,2);
  assert.throws(()=>episodes([...parts,{...parts[1],stage:'awake'}]));
});
test('sin interpretación secundaria ni exportación al abstenerse',()=>{
  for(const id of ['empty','partial','away','unknown','no-sync','duplicate']){
    assert.ok(Object.values(daily(run(id)).metrics).every(m=>m.value===null));
    assert.equal(prepareAiEvidence(data(id),now).allowed,false);
  }
});
test('calidad por sensor, tendencia y comparación con actividad',()=>{
  assert.equal(daily(run('pulse')).metrics.pulse.trend,'por encima');
  assert.ok(Object.values(daily(run('sensor')).metrics).every(m=>m.value===null));
  for(const [id,re] of [['long',/causalidad/],['stable',/Mínimo/]]) assert.match(answer(1,run(id),daily(run(id))),re);
});

import {periods} from '../lib/daily.mjs';
test('los bloques no imputan ceros ni comparan horarios incompatibles',()=>{
  const months=periods(run('long').nights,'wasoMinutes',30);
  assert.deepEqual(months.map(m=>m.count),[30,30,30]);
  assert.equal(periods(run('shift').nights,'sleepMinutes',7)[0].median,null);
  assert.equal(periods(run('sensor').nights,'pulse',7)[0].count,6);
});
test('un registro sin horas, con huecos o sin origen no basta',()=>{
  const r=data('pattern');
  for(const patch of [{start:undefined,end:undefined},{sleepMinutes:100},{source:''},{complete:null}]){
    const copy=structuredClone(r);
    Object.assign(copy.nights.at(-1),patch);
    assert.equal(analyse(copy,now).kind,'invalid');
    assert.equal(prepareAiEvidence(copy,now).allowed,false);
  }
});
test('no contar dos veces periodos simultáneos de fechas distintas',()=>{
  const r=data('pattern');
  const prev=r.nights.at(-2);
  Object.assign(prev,{start:'2026-03-28T16:39:00-10:00',end:'2026-03-28T23:59:00-10:00'});
  assert.equal(analyse(r,now).kind,'invalid');
});

import {routine,stressContext} from '../lib/context.mjs';
test('la regularidad considera medianoche, ausencias y turnos',()=>{
  const r=run('stable');
  r.nights.forEach((n,i)=>n.start=n.date+(i%2?'T23:55:00Z':'T00:05:00Z'));
  assert.equal(routine(r).minutes,10);
  r.nights.at(-2).valid=false;
  assert.equal(routine(r).count,8);
  assert.equal(routine(r).current,false);
  assert.equal(routine(run('shift')).last,420);
  assert.equal(routine(run('unknown')),null);
});
test('el sensor no invalida una sensación de calma',()=>{
  assert.match(stressContext('calm',{value:89}),/tranquilo/);
  assert.match(stressContext('tense',{value:null}),/Sin lectura/);
});
test('el mismo WASO puede reunir despertares distintos',()=>{
  const a=run('brief').last,b=run('extended').last;
  assert.deepEqual([a.awakenings,b.awakenings],[6,1]);
  assert.equal(a.wasoMinutes,36);
  assert.equal(a.wasoMinutes,b.wasoMinutes);
  assert.equal(a.sleepMinutes,b.sleepMinutes);
  assert.equal(daily(run('stress')).metrics.stress.trend,'por encima');
});
