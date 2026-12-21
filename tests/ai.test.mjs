import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScenario } from '../lib/scenarios.mjs';
import { prepareAiEvidence, validateAiReport } from '../lib/ai-contract.mjs';
import { GET, POST } from '../api/insights.mjs';

const now = new Date('2026-11-06T14:00:00+01:00');
test('No se envía al modelo un registro sin reloj',()=>assert.equal(prepareAiEvidence(buildScenario('no-watch',now),now).allowed,false));
test('No se envía al modelo una noche parcial',()=>assert.equal(prepareAiEvidence(buildScenario('partial',now),now).allowed,false));
test('No se envía al modelo una noche con cobertura desconocida',()=>assert.equal(prepareAiEvidence(buildScenario('unknown',now),now).allowed,false));
test('No se envían datos sin sincronización',()=>assert.equal(prepareAiEvidence(buildScenario('no-sync',now),now).allowed,false));
test('Un patrón con calidad admite preparación local',()=>{
 const r=prepareAiEvidence(buildScenario('pattern',now),now);
 assert.equal(r.allowed,true);assert.equal(r.kind,'pattern');
 assert.ok(r.evidence.night.wasoMinutes>50);
 assert.equal(r.evidence.provenance,'reloj-no-verificado');
});
test('Rechazar información que no pertenece al contrato',()=>{
 const data=buildScenario('stable',now);
 data.nights[0].wasoMinutes=Infinity;
 assert.equal(validateAiReport(data).ok,false);
});
test('No conservar notas ni PII en evidencia enviada',()=>{
 const data=buildScenario('stable',now);
 data.secret='una contraseña';data.nights[0].note='información privada';
 const out=prepareAiEvidence(data,now);
 assert.equal(out.allowed,true);assert.equal(JSON.stringify(out).includes('información privada'),false);
 assert.equal(JSON.stringify(out).includes('una contraseña'),false);
});
test('GET anuncia desactivación si faltan permisos',async()=>{
 const answer=await GET(new Request('https://example.test/api/insights'));
 const data=await answer.json();
 assert.equal(typeof data.available,'boolean');
 assert.equal(data.automaticUploads,false);
});
test('POST no admite cargos cuando falta configuración',async()=>{
 const answer=await POST(new Request('https://example.test/api/insights',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({source:'simulation',report:buildScenario('pattern',now)})}));
 assert.equal(answer.status,503);
});
test('las variables del entorno no activan proveedores en esta versión', async t=>{
  const env={...process.env,HEALTH_WATCH_AI_ENABLED:'1',HEALTH_WATCH_AI_BUDGET_CONFIRMED:'1',
    HEALTH_WATCH_AI_ACCESS_TOKEN:'x'.repeat(32),AI_GATEWAY_MODEL:'demo',AI_GATEWAY_API_KEY:'demo'};
  const previous=process.env;
  t.after(()=>{process.env=previous;});
  process.env=env;
  const outbound=t.mock.method(globalThis,'fetch',()=>{throw Error('No se permiten solicitudes');});
  assert.equal((await GET().json()).available,false);
  assert.equal((await POST(new Request('https://example.test',{method:'POST'}))).status,503);
  assert.equal(outbound.mock.callCount(),0);
});
