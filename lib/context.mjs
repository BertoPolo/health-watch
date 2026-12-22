import {median} from './analysis.mjs';
import {clock,daysBetween} from './sleep.mjs';

export function routine(result){
  const {last,nights,kind}=result;
  if(!['single','stable','baseline','pattern'].includes(kind)) return null;
  const rows=nights.filter(n=>n.valid && n.source===last.source && daysBetween(n.date,last.date)<14);
  const gaps=[];
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i];
    if(daysBetween(a.date,b.date)!==1) continue;
    const d=Math.abs(clock(a.start)-clock(b.start));
    gaps.push(Math.min(d,1440-d));
  }
  if(gaps.length<5) return null;
  return {count:gaps.length,minutes:median(gaps),last:gaps.at(-1),current:rows.at(-2) && daysBetween(rows.at(-2).date,last.date)===1};
}

export function stressContext(feeling,metric){
  if(metric.value===null) return 'Sin lectura fiable. Tu percepción se mantiene separada.';
  if(feeling==='calm') return 'Te sientes tranquilo. El índice del reloj no determina tu estado emocional. Si te interesa el cambio, revisa la actividad previa y el ajuste del reloj.';
  if(feeling==='tense') return 'Tu sensación importa aunque el índice no cambie. Revisa qué ocurría en ese momento. El sensor no identifica la causa.';
  return 'El índice del sensor no mide directamente cómo te sientes.';
}
