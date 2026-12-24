import test from 'node:test';
import assert from 'node:assert/strict';
import {readWatch} from '../watch/page/read.js';
const sensor=(method,value)=>class{[method](){return value}};
const devices={
 Wear:sensor('getStatus',1),Step:sensor('getCurrent',0),Sleep:class{getInfo(){return {totalTime:390}} getStage(){return [{},{}]}},
 HeartRate:sensor('getLast',55),BloodOxygen:sensor('getCurrent',{value:97,retCode:2}),
 Stress:sensor('getCurrent',{value:82})
};
test('reloj con pasos cero y sensores disponibles',()=>{
 assert.deepEqual(readWatch(devices),{wear:'Puesto',steps:0,minutes:390,stages:2,pulse:55,oxygen:97,stress:82});
});
test('reloj fuera de la muñeca o incierto oculta valores fisiológicos residuales',()=>{
 for(const wear of [0,2,3,undefined]){
   const s=readWatch({...devices,Wear:sensor('getStatus',wear)});
   assert.deepEqual([s.pulse,s.oxygen,s.stress],[null,null,null]);
   assert.equal(s.minutes,390);
 }
});
test('sin permisos o con medición de oxígeno fallida',()=>{
 assert.equal(readWatch({}).minutes,null);
 assert.equal(readWatch({...devices,BloodOxygen:sensor('getCurrent',{value:98,retCode:4})}).oxygen,null);
});
