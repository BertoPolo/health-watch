import test from 'node:test';
import assert from 'node:assert/strict';
import {fields,consensus} from '../lib/ocr.mjs';

test('OCR separa versiones y omite identificadores',()=>{
 const rows=fields('NUMBER 12345678901234\nFirmware version 2.4.0.1\nCyber Security\nVersion 1.2.3.4');
 assert.deepEqual(rows.map(r=>r.value),['2.4.0.1','1.2.3.4']);
});
test('OCR requiere etiquetas, límites y unidades',()=>{
 assert.deepEqual(fields('SpO2 110%\nWASO 100\nHRV 67 bpm\nNUMBER A0001\nFirmware version 1.0x\nPulso 501 lpm'),[]);
 assert.deepEqual(fields('Modelo: A0001\nFrecuencia cardíaca 64 lpm\nWASO 25 min\nSpO2 97%\nVFC 40 ms').map(r=>r.value),['A0001','64 lpm','97 %','25 min','40 ms']);
});
test('OCR bloquea conflictos dentro de la foto y entre lecturas',()=>{
 assert.deepEqual(fields('WASO 10 min\nWASO 40 min'),[]);
 assert.deepEqual(consensus([fields('Pulso 58 lpm'),fields('Pulso 68 lpm')]),[]);
 assert.deepEqual(consensus([fields('Pulso 58 lpm'),[]]),[]);
});
