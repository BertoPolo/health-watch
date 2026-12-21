import { timingSafeEqual } from 'node:crypto';
import { prepareAiEvidence, AI_SYSTEM_INSTRUCTIONS } from '../lib/ai-contract.mjs';

// La versión de simulación no puede activar proveedores mediante variables de entorno.
const REMOTE_APPROVED = false;
const configured = () => (
  REMOTE_APPROVED &&
  process.env.HEALTH_WATCH_AI_ENABLED === '1' &&
  process.env.HEALTH_WATCH_AI_BUDGET_CONFIRMED === '1' &&
  typeof process.env.HEALTH_WATCH_AI_ACCESS_TOKEN === 'string' &&
  process.env.HEALTH_WATCH_AI_ACCESS_TOKEN.length >= 24 &&
  Boolean(process.env.AI_GATEWAY_MODEL) &&
  Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN)
);
function json(data,status=200) { return Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}}); }
function secretMatches(value) {
  const expected=process.env.HEALTH_WATCH_AI_ACCESS_TOKEN;
  if (!expected || typeof value!=='string') return false;
  const a=Buffer.from(value,'utf8'), b=Buffer.from(expected,'utf8');
  return a.length===b.length && timingSafeEqual(a,b);
}
function sameOrigin(request) {
  const origin=request.headers.get('origin');
  if (!origin) return true; // clients without Origin still require private access token
  try {return new URL(origin).origin===new URL(request.url).origin;} catch {return false;}
}
export function GET() {
  // Public status never reveals secrets or model names.
  return json({available:configured(),provider:'Vercel AI Gateway',automaticUploads:false});
}
export async function POST(request) {
  if (!configured()) return json({error:'IA no activada. No se realizará ninguna llamada de pago.'},503);
  if (!sameOrigin(request)) return json({error:'Origen no autorizado'},403);
  const authorization=request.headers.get('authorization')||'';
  if (!authorization.startsWith('Bearer ') || !secretMatches(authorization.slice(7))) return json({error:'Acceso no autorizado'},401);
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return json({error:'Se requiere JSON'},415);
  if (Number(request.headers.get('content-length'))>13000) return json({error:'Solicitud demasiado grande'},413);
  let body;
  try {const raw=await request.text();if(raw.length>13000)return json({error:'Solicitud demasiado grande'},413);body=JSON.parse(raw);}
  catch {return json({error:'JSON inválido'},400);}
  // Bloquear escenarios simulados en producción evita dar consejos aparentemente personalizados basados en datos ficticios.
  if (body?.source !== 'real-consented') return json({error:'Solo se admitirán datos reales y autorizados; los escenarios ficticios usan el análisis local.'},422);
  const result=prepareAiEvidence(body.report,new Date());
  if (!result.allowed) return json({error:'Análisis con IA omitido: faltan datos fiables.',kind:result.kind,detail:result.reason},422);
  const bearer=process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
  const upstreamBody={
    model:process.env.AI_GATEWAY_MODEL,
    messages:[{role:'system',content:AI_SYSTEM_INSTRUCTIONS},{role:'user',content:JSON.stringify(result.evidence)}],
    max_completion_tokens:450
  };
  try {
    const response=await fetch('https://ai-gateway.vercel.sh/v1/chat/completions',{
      method:'POST',
      headers:{'Authorization':'Bearer '+bearer,'Content-Type':'application/json'},
      body:JSON.stringify(upstreamBody),signal:AbortSignal.timeout(18000)
    });
    if(!response.ok) return json({error:'La IA no está disponible (saldo, límite, credenciales o proveedor). No se repite automáticamente.'},502);
    const completion=await response.json();
    const text=completion?.choices?.[0]?.message?.content;
    if(typeof text!=='string'||!text.trim())return json({error:'La IA no devolvió un texto válido'},502);
    return json({status:'ok',text:text.trim().slice(0,2400),model:'Configurado por el propietario',source:'IA externa con datos mínimos agregados',evidence:result.evidence});
  } catch {
    return json({error:'No se pudo completar la consulta. Sin reintentos automáticos.'},502);
  }
}
