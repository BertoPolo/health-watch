import {fields,consensus} from '../lib/ocr.mjs';

const $=id=>document.getElementById(id);
let engine;
function loadEngine(){
  if(!engine)engine=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='/ocr/tesseract.min.js';
    script.onload=()=>resolve(window.Tesseract);
    script.onerror=()=>{engine=null;reject(Error('Motor no disponible'));};
    document.head.append(script);
  });
  return engine;
}

async function recognize(file){
  if(!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size>12000000)
    throw Error('Formato o tamaño');
  const img=new Image();
  const url=URL.createObjectURL(file);
  let worker;
  try{
    img.src=url;
    await img.decode();
    if(img.naturalWidth*img.naturalHeight>16000000) throw Error('Imagen demasiado grande');
    const canvas=document.createElement('canvas');
    const scale=Math.min(2,1800/Math.max(img.naturalWidth,img.naturalHeight));
    canvas.width=Math.round(img.naturalWidth*scale);
    canvas.height=Math.round(img.naturalHeight*scale);
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const frame=ctx.getImageData(0,0,canvas.width,canvas.height);
    const p=frame.data;
    let luminance=0;
    for(let i=0;i<p.length;i+=4) luminance+=p[i+1];
    const dark=luminance/(p.length/4)<128;
    const t=await loadEngine();
    const base=location.origin+'/ocr';
    worker=await t.createWorker('eng',1,{
      workerPath:base+'/worker.min.js',corePath:base+'/tesseract-core-lstm.wasm.js',
      langPath:base,workerBlobURL:false,cacheMethod:'none',errorHandler:()=>{}
    });
    await worker.setParameters({tessedit_pageseg_mode:'6'});
    const passes=[];
    for(const gain of [1.65,1.15]){
      for(let i=0;i<p.length;i+=4){
        const y=(p[i]+2*p[i+1]+p[i+2])/4;
        const v=dark && passes.length===0?255-y:y;
        p[i]=p[i+1]=p[i+2]=(v-128)*gain+128;
      }
      ctx.putImageData(frame,0,0);
      passes.push(fields((await worker.recognize(canvas)).data.text));
      if(!passes[0].length) return [];
    }
    return consensus(passes);
  }finally{
    URL.revokeObjectURL(url);
    if(worker) await worker.terminate();
  }
}

const input=$('photo');
function clear(){
  input.value='';
  $('readings').replaceChildren();
  $('ocr-status').textContent='';
}
$('forget').onclick=clear;
input.addEventListener('change',async()=>{
  const file=input.files[0];
  clear();
  if(!file) return;
  input.disabled=$('forget').disabled=true;
  const status=$('ocr-status');
  status.textContent='Leyendo en este dispositivo…';
  try{
    const rows=await recognize(file);
    for(const {label,value} of rows){
      const line=document.createElement('div'),name=document.createElement('span'),number=document.createElement('strong');
      name.textContent=label;number.textContent=value;
      line.append(name,number);$('readings').append(line);
    }
    status.textContent=rows.length?'Dos lecturas coinciden. Verifica cada valor con el original.':'Sin campos coincidentes. Prueba con una captura nítida, sin recortar las etiquetas.';
  }catch{
    status.textContent='No se pudo leer. Comprueba la conexión inicial y usa PNG, JPEG o WebP de hasta 12 MB y 16 megapíxeles.';
  }finally{input.disabled=$('forget').disabled=false;}
});
