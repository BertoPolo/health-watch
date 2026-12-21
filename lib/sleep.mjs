// Cada instante conserva el desplazamiento UTC de la fuente.
export function calendarDay(value) {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
}
export function instant(value) {
  if(typeof value !== 'string' || !calendarDay(value.slice(0,10)) ||
    !/T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(value.slice(10))) return NaN;
  return Date.parse(value);
}
export const daysBetween = (a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
export const clock = t=>Number(t.slice(11,13))*60+Number(t.slice(14,16));
export function comparable(a,b) {
  if (!!a.start !== !!b.start || a.source !== b.source) return false;
  if (!a.start) return true;
  const delta=Math.abs(clock(a.start)-clock(b.start));
  return Math.min(delta,1440-delta)<=120;
}

// Solo intervalos etiquetados. Un hueco nunca se rellena como sueño o vigilia.
export function episodes(samples) {
  const ordered=[...samples].sort((a,b)=>instant(a.start)-instant(b.start));
  const groups=[];
  for(const s of ordered){
    const from=instant(s.start), to=instant(s.end);
    if(!(to>from) || !['awake','light','deep','rem','asleep'].includes(s.stage))
      throw RangeError('Intervalo o fase inválida');
    const group=groups.at(-1), previous=group?.at(-1);
    if(previous && from<instant(previous.end)){
      if(previous.start===s.start && previous.end===s.end && previous.stage===s.stage) continue;
      throw RangeError('Intervalos solapados');
    }
    if(!previous || from!==instant(previous.end)) groups.push([s]);
    else group.push(s);
  }
  return groups.flatMap(group=>{
    const sleeping=s=>s.stage!=='awake';
    const parts=group.slice(group.findIndex(sleeping),group.findLastIndex(sleeping)+1);
    if(!parts.length) return [];
    const stages={awake:0,light:0,deep:0,rem:0,asleep:0};
    let awakenings=0;
    parts.forEach((s,i)=>{
      stages[s.stage]+=(instant(s.end)-instant(s.start))/60000;
      if(!sleeping(s) && sleeping(parts[i-1])) awakenings++;
    });
    const start=parts[0].start,end=parts.at(-1).end;
    const recordedMinutes=(instant(end)-instant(start))/60000;
    return [{start,end,date:end.slice(0,10),recordedMinutes,stages,awakenings,
      sleepMinutes:recordedMinutes-stages.awake,wasoMinutes:stages.awake}];
  });
}
