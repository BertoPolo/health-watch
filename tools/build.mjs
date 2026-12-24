import {mkdir,cp,copyFile,readFile,writeFile} from 'node:fs/promises';
await mkdir('dist/ocr',{recursive:true});
for(const file of ['index.html','styles.css','manifest.webmanifest','sw.js','lib','src','assets','real']){
  await cp(file,'dist/'+file,{recursive:true});
}
for(const path of ['tesseract.js/dist/tesseract.min.js','tesseract.js/dist/worker.min.js',
 'tesseract.js-core/tesseract-core-lstm.wasm.js','@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz']){
  await copyFile('node_modules/'+path,'dist/ocr/'+path.split('/').at(-1));
}
const license=await readFile('node_modules/tesseract.js/LICENSE.md','utf8').catch(()=>readFile('node_modules/tesseract.js/LICENSE','utf8'));
await writeFile('dist/ocr/LICENSE.txt','Tesseract.js, Tesseract.js-core, Tesseract and English tessdata\n'+license);
