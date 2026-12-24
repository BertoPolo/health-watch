// Bluetooth SIG HRS 1.0, Heart Rate Measurement (2A37). No convertir RR en HRV.
export function heartRate(view){
  if(view.byteLength<2)return null;
  const flags=view.getUint8(0);
  if(flags&224 || (flags&6)===4)return null;
  let p=flags&1?3:2;
  if(view.byteLength<p)return null;
  const bpm=flags&1?view.getUint16(1,true):view.getUint8(1);
  if(!bpm||bpm>300)return null;
  if(flags&8)p+=2;
  const remaining=view.byteLength-p;
  if(flags&16?remaining<2||remaining%2:remaining!==0)return null;
  return {bpm,contact:(flags&4)?true:null};
}
export function connectPanel(el){
  const connect=el('connect'),end=el('disconnect'),note=el('bleStatus');
  let session;
  const status=text=>{note.textContent=text;};
  function stop(message='Conexión cerrada.'){
    const s=session;
    session=null;
    clearTimeout(s?.timer);
    clearTimeout(s?.stale);
    s?.sensor?.removeEventListener('characteristicvaluechanged',s.update);
    s?.device?.removeEventListener('gattserverdisconnected',s.lost);
    if(s?.device?.gatt?.connected)s.device.gatt.disconnect();
    connect.disabled=false;end.disabled=true;
    status(message);
  }
  if(!navigator.bluetooth?.requestDevice){
    status('Este navegador no ofrece Bluetooth web. Para esta prueba usa Chrome o Edge en Windows.');
    connect.disabled=true;return;
  }
  end.onclick=()=>stop();
  window.addEventListener('pagehide',()=>{if(session)stop();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&session?.device)stop();});
  connect.onclick=async()=>{
    if(session)return;
    const s=session={count:0};
    connect.disabled=true;end.disabled=false;
    try{
      status('Selecciona únicamente tu reloj. Cancela si pide vincular.');
      const device=await navigator.bluetooth.requestDevice({
        filters:[{services:['heart_rate']},{namePrefix:'Amazfit'}],
        optionalServices:['heart_rate','battery_service','device_information']
      });
      if(session!==s)return;
      s.device=device;
      s.lost=()=>{if(session===s)stop('Se perdió la conexión. Sin lectura actual.');};
      device.addEventListener('gattserverdisconnected',s.lost);
      status('Conectando…');
      s.timer=setTimeout(()=>{if(session===s)stop('Fin de la prueba de 60 segundos.');},60000);
      const server=await device.gatt.connect();
      if(session!==s){if(session?.device!==device)server.disconnect();return;}
      const info=[];
      async function field(service,id){
        const svc=await server.getPrimaryService(service);
        const ch=await svc.getCharacteristic(id);
        if(ch.properties.read)return ch.readValue();
      }
      try{
        const model=await field('device_information','model_number_string');
        if(model){
          const name=new TextDecoder().decode(model).trim();
          if(/^A\d{4}$/.test(name)) info.push('Modelo '+name);
        }
      }catch{}
      if(session!==s)return;
      try{
        const battery=await field('battery_service','battery_level');
        if(battery?.byteLength===1&&battery.getUint8(0)<=100)info.push('Batería '+battery.getUint8(0)+' %');
      }catch{}
      if(session!==s)return;
      const display=text=>{if(session===s)status([...info,text].join(' · '));};
      display('Buscando servicio estándar de pulso…');
      try{
        const service=await server.getPrimaryService('heart_rate');
        s.sensor=await service.getCharacteristic('heart_rate_measurement');
        if(session!==s)return;
        s.update=event=>{
          if(session!==s)return;
          const sample=heartRate(event.target.value);
          clearTimeout(s.stale);
          if(!sample){display('Sin muestra fiable. Comprueba el contacto.');return;}
          display(sample.bpm+' lpm · recepción '+new Date().toLocaleTimeString('es-ES')+
            ' · '+(++s.count)+' muestras'+(sample.contact?' · contacto indicado':' · contacto desconocido'));
          s.stale=setTimeout(()=>display('Sin lectura reciente.'),10000);
        };
        s.sensor.addEventListener('characteristicvaluechanged',s.update);
        await s.sensor.startNotifications();
        if(!s.count)display('Esperando pulso. No hay lectura todavía.');
      }catch{
        if(session===s)stop([...info,'Pulso estándar no accesible. Sesión cerrada.'].join(' · '));
      }
    }catch(error){
      if(session===s)stop(error.name==='NotFoundError'?'Selección cancelada o reloj no visible.':'Conexión no disponible. Mantén Zepp vinculado.');
    }
  };
}
