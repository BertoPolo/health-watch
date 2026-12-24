import {importHealth} from './health.mjs';
import {report} from './report.mjs';
let imported;
self.onmessage=async({data})=>{
  try{
    if(data.file){
      imported=await importHealth(data.file,Date.now(),progress=>postMessage({progress}));
      postMessage({sources:imported.sources.map(s=>({name:s.name,count:s.rows.length})),stats:imported.stats});
    }else{
      const dataSet=imported.sources[data.index];
      postMessage({report:report(dataSet.rows),index:data.index});
    }
  }catch{
    postMessage({error:'No se pudo validar el archivo. Prueba con el XML principal de Salud descomprimido en Archivos. No uses el XML clínico CDA. Límite de 2 GB y 300 000 registros recientes.'});
  }
};
