import test from 'node:test';
import assert from 'node:assert/strict';
import {importHealth} from '../real/health.mjs';
import {report,windows,experiment,diagnostics} from '../real/report.mjs';
import {heartRate} from '../real/ble.mjs';
import {crc32,deflateRawSync} from 'node:zlib';
const now=Date.parse('2026-03-30T14:00:00Z');
const apple=(from,to,value,type='SleepAnalysis',unit='',source='Test')=>
  '<Record type="HK'+(type==='SleepAnalysis'?'Category':'Quantity')+'TypeIdentifier'+type+'" sourceName="'+source+'" startDate="'+from+'" endDate="'+to+'" value="'+value+'" unit="'+unit+'"/>';
const xml=items=>'<?xml version="1.0"?><!DOCTYPE HealthData [<!ELEMENT HealthData ANY>]><HealthData locale="es_ES">'+items.join('\n')+'</HealthData>';
const load=items=>importHealth(new Blob([xml(items)]),now);
const start='2026-03-29 01:00:00 +0100',a='2026-03-29 03:00:00 +0200',b='2026-03-29 03:10:00 +0200',end='2026-03-29 08:10:00 +0200';
const stages=[apple(start,a,'HKCategoryValueSleepAnalysisAsleepCore'),apple(a,b,'HKCategoryValueSleepAnalysisAwake'),apple(b,end,'HKCategoryValueSleepAnalysisAsleepREM')];
const pulse=(n,source)=>apple(a,a,n,'HeartRate','count/min',source);
function zip(raw,method=8){
 const buf=Buffer.from(raw),name=Buffer.from('apple_health_export/exportar.xml');
 const payload=method===8?deflateRawSync(buf):buf;
 const local=Buffer.alloc(30),dir=Buffer.alloc(46),tail=Buffer.alloc(22);
 local.writeUInt32LE(0x04034b50);local.writeUInt16LE(method,8);local.writeUInt16LE(name.length,26);
 dir.writeUInt32LE(0x02014b50);dir.writeUInt16LE(method,10);dir.writeUInt32LE(crc32(buf),16);
 dir.writeUInt32LE(payload.length,20);dir.writeUInt32LE(buf.length,24);dir.writeUInt16LE(name.length,28);
 tail.writeUInt32LE(0x06054b50);tail.writeUInt16LE(1,8);tail.writeUInt16LE(1,10);
 tail.writeUInt32LE(dir.length+name.length,12);tail.writeUInt32LE(local.length+name.length+payload.length,16);
 return Buffer.concat([local,name,payload,dir,name,tail]);
}
test('XML y ZIP con y sin compresión, vigilia y cambio de hora',async()=>{
 const raw=xml([...stages.reverse(),pulse(60)]);
 for(const data of [raw,zip(raw),zip(raw,0)]){
   const {sources}=await importHealth(new Blob([data]),now);
   const r=report(sources[0].rows,now);
   const e=r.spans[0];
   assert.deepEqual([e.sleepMinutes,e.wasoMinutes,e.awakenings,e.pulse],[360,10,1,60]);
   assert.equal(r.stale,true);
 }
});
test('el CRC inválido, XML incompleto y documentos ajenos no producen informe',async()=>{
 const bad=zip(xml(stages),0);bad[68]^=1;
 for(const data of [bad,xml(stages).slice(0,-5),'<Other/>'])await assert.rejects(importHealth(new Blob([data]),now));
});
test('no fusionar fuentes ni fechas duplicadas o contradictorias',async()=>{
 const {sources,stats}=await load([pulse(50),pulse(50),pulse(70),pulse(63,'Phone'),...stages]);
 assert.equal(stats.conflicts,1);assert.equal(stats.duplicates,1);
 assert.equal(sources.length,2);
 assert.throws(()=>report(sources.flatMap(s=>s.rows),now));
 assert.equal(report(sources[0].rows,now).spans[0].pulse,null);
});
test('solo sueño sin despertar indicado mantiene WASO desconocido',async()=>{
 const {sources,stats}=await load([apple(start,end,'HKCategoryValueSleepAnalysisInBed'),apple(start,end,'HKCategoryValueSleepAnalysisAsleep')]);
 assert.equal(stats.inBed,1);
 assert.equal(report(sources[0].rows,now).spans[0].wasoMinutes,null);
});
test('intervalos contradictorios y huecos no se convierten en vigilia',async()=>{
 const {sources}=await load([...stages,apple(start,end,'HKCategoryValueSleepAnalysisAsleep')]);
 assert.equal(report(sources[0].rows,now).spans.length,0);
 const split=await load([stages[0],stages[2]]);
 assert.equal(report(split.sources[0].rows,now).spans.length,2);
});
test('filtro de fechas, unidades y diagnóstico sin valores personales',async()=>{
 const {sources,stats}=await load([pulse(71,'Confidencial'),apple(a,b,89,'HeartRate','kg'),
  apple(a,b,0.98,'OxygenSaturation','%','Confidencial'),apple('2027-01-01T10:00Z','2027-01-01T11:00Z',1,'StepCount','count'),
  apple('2024-01-01T10:00Z','2024-01-01T11:00Z',1,'StepCount','count')]);
 assert.deepEqual([stats.invalid,stats.old],[2,1]);
 assert.equal(sources[0].rows.at(-1).value,98);
 const out=diagnostics(report(sources[0].rows,now),stats);
 assert.doesNotMatch(out,/Confidencial|71|98|2026/);
});
test('sumas con solapamiento no se interpretan',async()=>{
 const data=await load([apple(start,b,300,'StepCount','count'),apple(a,end,200,'StepCount','count')]);
 assert.equal(report(data.sources[0].rows,now).stats[0].series.length,0);
});
test('tendencias y turnos exigen cobertura y no imputan ceros',()=>{
 const rows=Array.from({length:14},(_,i)=>({date:'2026-03-'+(10+i),value:i,start:'2026-03-10T03:00Z',sleepMinutes:360+i}));
 const [current,previous]=windows(rows,rows.at(-1).date,7);
 assert.deepEqual([current.value,previous.value],[10,3]);
 assert.equal(windows(rows.slice(-2),rows.at(-1).date,7)[0].value,null);
 assert.equal(experiment(rows,new Map(rows.map((r,i)=>[r.date,i<5]))).sides[0].minutes,362);
});
test('pulso BLE de 8 y 16 bits, contacto, RR y paquetes truncados',()=>{
 const read=(...values)=>heartRate(new DataView(Uint8Array.from(values).buffer));
 assert.deepEqual(read(0,69),{bpm:69,contact:null});
 assert.deepEqual(read(7,4,1),{bpm:260,contact:true});
 assert.equal(read(4,60),null);
 assert.equal(read(16,60,1),null);
 assert.equal(read(16,60,0,4).bpm,60);
 assert.equal(read(1,50),null);
 assert.equal(read(0,0),null);
});

import {connectPanel} from '../real/ble.mjs';
test('conexión BLE simulada, pulso, pérdida de contacto y desconexión',async t=>{
  const buttons={connect:{},disconnect:{},bleStatus:{}};
  const field=new EventTarget();
  field.startNotifications=async()=>{};
  const device=new EventTarget();
  device.gatt={
    connected:false,disconnect(){this.connected=false;},
    async connect(){this.connected=true;return this;},
    async getPrimaryService(name){if(name!=='heart_rate')throw Error('Sin servicio');return {getCharacteristic:async()=>field};}
  };
  Object.assign(globalThis,{window:new EventTarget(),document:new EventTarget()});
  Object.defineProperty(navigator,'bluetooth',{value:{requestDevice:async()=>device},configurable:true});
  t.after(()=>{delete navigator.bluetooth;delete globalThis.window;delete globalThis.document;buttons.disconnect.onclick();});
  connectPanel(id=>buttons[id]);
  await buttons.connect.onclick();
  field.value=new DataView(Uint8Array.from([6,68]).buffer);
  field.dispatchEvent(new Event('characteristicvaluechanged'));
  assert.match(buttons.bleStatus.textContent,/68 lpm/);
  field.value=new DataView(Uint8Array.from([4,68]).buffer);
  field.dispatchEvent(new Event('characteristicvaluechanged'));
  assert.doesNotMatch(buttons.bleStatus.textContent,/68 lpm/);
  device.dispatchEvent(new Event('gattserverdisconnected'));
  assert.equal(device.gatt.connected,false);
  assert.match(buttons.bleStatus.textContent,/perdió/);
});

import {activityPairs,explain} from '../real/report.mjs';
test('actividad del día anterior sin crear pares de datos ausentes',()=>{
 const spans=Array.from({length:14},(_,i)=>({date:'2026-03-'+(11+i),start:'2026-03-'+(11+i)+'T03:00Z',sleepMinutes:360+i}));
 const series=spans.map((e,i)=>({date:'2026-03-'+(10+i),value:5000+i}));
 const r={spans,stats:[{type:'StepCount',series}]};
 assert.equal(activityPairs(r).more,370);
 assert.match(explain(r,'activity'),/causalidad/);
 series.shift();
 assert.equal(activityPairs(r).more,null);
 assert.match(explain(r,'pulse'),/Falta/);
 assert.match(explain({...r,stale:true},'sleep'),/Falta/);
});
