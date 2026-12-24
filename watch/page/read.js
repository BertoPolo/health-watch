function optional(get){
  try{return get()}catch{return null}
}
function number(n,min,max){
  return typeof n==='number' && n%1===0 && n>=min && n<=max?n:null
}
export function readWatch(sensors){
  const wear=optional(()=>new sensors.Wear().getStatus())
  const sleep=optional(()=>new sensors.Sleep())
  const summary=optional(()=>sleep.getInfo())
  const phases=optional(()=>sleep.getStage())
  const steps=optional(()=>new sensors.Step().getCurrent())
  const pulse=optional(()=>new sensors.HeartRate().getLast())
  const oxygen=optional(()=>new sensors.BloodOxygen().getCurrent())
  const stress=optional(()=>new sensors.Stress().getCurrent())
  return {
    wear:wear===1?'Puesto':wear===0?'Quitado':wear===2?'En movimiento':'Incierto',
    steps:number(steps,0,250000),
    minutes:number(summary && summary.totalTime,1,1440),
    stages:Array.isArray(phases)&&phases.length?phases.length:null,
    pulse:wear===1?number(pulse,1,300):null,
    oxygen:wear===1 && oxygen && oxygen.retCode===2?number(oxygen.value,1,100):null,
    stress:wear===1 && stress?number(stress.value,1,100):null
  }
}
