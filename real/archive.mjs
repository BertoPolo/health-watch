// Lector secuencial. Solo abre el XML principal. Nunca extrae rutas al disco.
const cap=2*1024**3;
const table=Uint32Array.from({length:256},(_,byte)=>{
  let v=byte;
  for(let i=0;i<8;i++) v=(v>>>1)^((v&1)?0xedb88320:0);
  return v;
});
const view=async(blob,start,size)=>new DataView(await blob.slice(start,start+size).arrayBuffer());
const bad=()=>{throw Error('Archivo incompleto o formato no compatible. Selecciona el XML principal de Salud.');};
async function zipEntry(file){
  const offset=Math.max(0,file.size-65557);
  const tail=await view(file,offset,file.size-offset);
  let p=tail.byteLength-22;
  while(p>=0 && (tail.getUint32(p,true)!==0x06054b50 || p+22+tail.getUint16(p+20,true)!==tail.byteLength))p--;
  if(p<0||tail.getUint32(p+4,true)!==0) bad();
  const count=tail.getUint16(p+10,true), size=tail.getUint32(p+12,true), start=tail.getUint32(p+16,true);
  if(count===65535||size>16000000||size+start!==offset+p)bad();
  const dir=await view(file,start,size);
  const entries=[];
  for(let i=0,j=0;i<count;i++){
    if(dir.getUint32(j,true)!==0x02014b50)bad();
    const length=dir.getUint16(j+28,true);
    const name=new TextDecoder().decode(new Uint8Array(dir.buffer,j+46,length)).split('/').pop();
    if(/\.xml$/i.test(name)&&!name.startsWith('.')&&!/cda/i.test(name)){
      entries.push({name,flags:dir.getUint16(j+8,true),method:dir.getUint16(j+10,true),
        crc:dir.getUint32(j+16,true),bytes:dir.getUint32(j+20,true),
        raw:dir.getUint32(j+24,true),pos:dir.getUint32(j+42,true)});
    }
    j+=46+length+dir.getUint16(j+30,true)+dir.getUint16(j+32,true);
  }
  if(entries.length!==1) bad();
  const e=entries[0];
  if(e.flags&1||![0,8].includes(e.method)||e.raw>cap||!e.raw)bad();
  const local=await view(file,e.pos,30);
  if(local.getUint32(0,true)!==0x04034b50||local.getUint16(8,true)!==e.method)bad();
  const from=e.pos+30+local.getUint16(26,true)+local.getUint16(28,true);
  if(from+e.bytes>start)bad();
  let stream=file.slice(from,from+e.bytes).stream();
  if(e.method===8){
    try{stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));}
    catch{throw Error('Descomprime el ZIP en Archivos y abre el XML principal.');}
  }
  return {...e,stream};
}

export async function* xmlChunks(file,progress=()=>{}){
  if(!file?.size || file.size>cap) bad();
  const zip=(await view(file,0,4)).getUint32(0,true)===0x04034b50;
  const {stream,raw,crc}=zip?await zipEntry(file):{stream:file.stream(),raw:file.size};
  const reader=stream.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
  let sum=-1,total=0,last=0;
  try{
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      total+=value.length;
      if(total>raw) bad();
      if(zip) for(let i=0;i<value.length;i++) sum=(sum>>>8)^table[(sum^value[i])&255];
      yield decoder.decode(value,{stream:true});
      const percent=Math.floor(total/raw*100);
      if(percent>last){progress(percent);last=percent;}
    }
    yield decoder.decode();
    if(total!==raw || (zip && ((~sum)>>>0)!==crc))bad();
  }finally{await reader.cancel().catch(()=>{});}
}
