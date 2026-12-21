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
