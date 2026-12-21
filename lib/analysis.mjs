// Motor puro y sin dependencias. Umbrales de demostración, no validados clínicamente.
import { calendarDay, instant, daysBetween, comparable } from './sleep.mjs';
export const POLICY = Object.freeze({ maxSyncAgeHours: 24, minCoverage: 0.80, minRecordedMinutes: 240, minSleepMinutes: 120, minBaselineNights: 3, minWasoMinutes: 45, minWasoIncreaseMinutes: 20, minWasoMultiplier: 1.5 });

const validNumber = (value) => typeof value === 'number' && Number.isFinite(value);
export const median = (values) => { const s = [...values].sort((a,b)=>a-b); return s.length % 2 ? s[(s.length-1)/2] : (s[s.length/2-1]+s[s.length/2])/2; };
const hoursSince = (when, now) => {
  const time = instant(when);
  return !Number.isFinite(now?.getTime?.()) || !Number.isFinite(time) || time > now.getTime() ? null : (now.getTime()-time)/3600000;
};

export function inspectNight(night) {
  const issues = [];
  if (!calendarDay(night?.date)) issues.push('Fecha inválida');
  if (night?.worn !== true && night?.worn !== false) issues.push('Uso del reloj desconocido');
  if (night?.excluded) issues.push('Excluida por el usuario');
  if (night?.complete !== true) issues.push('Episodio incompleto');
  if(typeof night?.source!=='string' || !night.source.trim()) issues.push('Falta el origen');
  if(typeof night?.start!=='string' || typeof night?.end!=='string') issues.push('Faltan horas verificables');
  else {
    const duration=(instant(night.end)-instant(night.start))/60000;
    if (duration!==night.recordedMinutes || night.end?.slice?.(0,10)!==night.date)
      issues.push('Intervalo incoherente');
  }
  if (night?.worn === false) issues.push('Reloj no utilizado (declarado)');
  if (night?.wearCoverage === null || night?.wearCoverage === undefined) issues.push('Cobertura de uso desconocida');
  else if (!validNumber(night.wearCoverage) || night.wearCoverage < POLICY.minCoverage || night.wearCoverage > 1) issues.push('Cobertura de uso insuficiente o inválida');
  if (!validNumber(night?.recordedMinutes) || night.recordedMinutes < POLICY.minRecordedMinutes || night.recordedMinutes > 960) issues.push('Registro nocturno insuficiente o inválido');
  if (!validNumber(night?.sleepMinutes) || night.sleepMinutes < POLICY.minSleepMinutes || night.sleepMinutes > 960) issues.push('Sueño registrado insuficiente o inválido');
  if (!validNumber(night?.wasoMinutes) || night.wasoMinutes < 0 || night.wasoMinutes > 960) issues.push('WASO no disponible o inválido');
  if (validNumber(night?.recordedMinutes) && validNumber(night?.sleepMinutes) && validNumber(night?.wasoMinutes) && night.sleepMinutes + night.wasoMinutes !== night.recordedMinutes) issues.push('Minutos de sueño y WASO incoherentes');
  if (![night?.recordedMinutes,night?.sleepMinutes,night?.wasoMinutes].every(Number.isInteger)) issues.push('Minutos no enteros');
  return { ...night, valid: issues.length === 0, issues };
}

export function analyse(report, now = new Date()) {
  const nights = (Array.isArray(report?.nights) ? report.nights : []).map(inspectNight).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  for (const [i,n] of nights.entries()) {
    if (n.date===nights[i-1]?.date || n.date===nights[i+1]?.date) {
      n.valid=false;
      n.issues.push('Fecha duplicada o ambigua');
    }
    if (n.end && instant(n.end)>instant(report.lastSyncAt)){
      n.valid=false;
      n.issues.push('Medición posterior a la sincronización');
    }
  }
  // Un intervalo solapado no puede acreditar dos descansos independientes.
  const timed=nights.filter(n=>n.valid).sort((a,b)=>instant(a.start)-instant(b.start));
  let previous;
  for(const n of timed){
    if(previous && instant(n.start)<instant(previous.end)){
      for(const row of [previous,n]){
        row.valid=false;
        row.issues.push('Descansos solapados');
      }
    }
    if(!previous || instant(n.end)>instant(previous.end)) previous=n;
  }
  const last = nights[nights.length - 1] ?? null;
  const syncAge = report?.lastSyncAt ? hoursSince(report.lastSyncAt, now) : null;
  const validNights = nights.filter(n=>n.valid);
  const base = { nights, last, syncAgeHours: syncAge, validCount: validNights.length, baselineMinutes: null, kind: 'indeterminate', grade: 'sin-datos', title: 'No hay datos suficientes', detail: '', recommendation: 'Comprueba el estado de la conexión y vuelve a registrar una noche completa.', reasons: [] };
  if (syncAge === null || syncAge > POLICY.maxSyncAgeHours) return { ...base, kind: 'stale', title: 'Datos no actualizados', detail: 'La última sincronización es antigua o desconocida. No analizamos cambios de sueño con datos desactualizados.', reasons: ['Sincronización fuera del intervalo de 24 horas'] };
  if (!last || !last.valid) return { ...base, kind: 'invalid', title: last?.worn===false?'Reloj sin usar':last?.excluded?'Descanso excluido':last?.worn===null?'Uso del reloj desconocido':'Noche sin datos fiables', detail: 'No calculamos anomalías cuando falta la medición o no se puede verificar su calidad.', reasons: last?.issues ?? ['No hay noches registradas'] };
  const age=hoursSince(last.end,now);
  if (age===null || age>24)
    return { ...base, kind:'stale-night', title:'Falta un descanso reciente', detail:'Sincronizar no actualiza la fecha de la medición.', reasons:['Último registro: '+last.date] };
  const history=validNights.filter(n=>n.date<last.date && daysBetween(n.date,last.date)<=35 && comparable(n,last));
  const reference=history.filter(n=>daysBetween(n.date,last.date)>2);
  base.referenceCount=reference.length;
  if(reference.length<POLICY.minBaselineNights) return { ...base, kind:'baseline', grade:'informacion', title:'Falta una referencia comparable', detail:'Se necesitan tres descansos previos del mismo origen y horario similar, fuera de los últimos tres días.', reasons:[reference.length+' descansos de referencia'], recommendation:'Espera a reunir más registros comparables.' };
  const baseline = median(reference.map(n=>n.wasoMinutes));
  const elevated = n => n.wasoMinutes >= POLICY.minWasoMinutes && n.wasoMinutes >= baseline * POLICY.minWasoMultiplier && n.wasoMinutes - baseline >= POLICY.minWasoIncreaseMinutes;
  const lastThree = [...history.filter(n=>daysBetween(n.date,last.date)<=2),last];
  const repeated = lastThree.filter(n=>elevated(n)).length >= 2;
  if (elevated(last) && repeated) return { ...base, kind: 'pattern', grade:'tendencia', baselineMinutes: baseline, title:'Varias noches con WASO elevado', detail:'Se observa una diferencia repetida frente a tus noches de referencia. No prueba una enfermedad ni una causa concreta.', recommendation:'Revisa horarios, interrupciones y sensación al despertar. Si el problema persiste o hay somnolencia importante, consulta a un profesional.', reasons:['2 o más de las noches comparables en 3 días superan la referencia experimental'] };
  if (elevated(last)) return { ...base, kind: 'single', grade:'informacion', baselineMinutes: baseline, title:'Cambio puntual de WASO', detail:'La última noche fue distinta, pero todavía no hay un patrón consistente.', recommendation:'Añade una nota sobre la noche y observa las siguientes mediciones antes de sacar conclusiones.', reasons:['Un episodio aislado no equivale a una tendencia'] };
  return { ...base, kind:'stable', grade:'informacion', baselineMinutes: baseline, title:'Sin cambio repetido de WASO', detail:'No aparece una elevación repetida en las noches comparables disponibles.', recommendation:'Continúa registrando el descanso y cómo te sientes. La ausencia de alerta no garantiza una buena calidad del sueño.', reasons:['Comparación realizada solo con noches que superan los filtros de calidad'] };
}
