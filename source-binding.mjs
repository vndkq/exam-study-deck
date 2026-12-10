import {get, putBatch, esc} from './core.mjs';
import {openPDF} from './pdf.mjs';

export async function verifiedFile(unit,file){
 if(file.size!==unit.size)throw Error('같은 강의의 다른 버전일 수 있습니다. '+unit.filename+' 파일을 선택해 주세요.');
 const bytes=await file.arrayBuffer();
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 const fingerprint=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
 if(fingerprint!==unit.sha256)throw Error('강의 원본과 일치하지 않습니다. '+unit.filename+' 파일을 선택해 주세요.');
 return file;
}
export async function linkedFile(db,unit){
 if(db){
  const saved=await get(db,'sources','linked:'+unit.id);
  if(saved?.files?.[0])return saved.files[0];
 }
 if(location.hostname==='127.0.0.1'||location.hostname==='localhost'){
  const response=await fetch('/_local-study/pdf/'+encodeURIComponent(unit.id),{cache:'no-store'});
  if(response.ok&&response.headers.get('content-type')?.startsWith('application/pdf'))return verifiedFile(unit,await response.blob());
 }
 return null;
}
export function sourceActions(unit){
 if(!unit.attachable||unit.files?.length)return '';
 return '<div class="source-bind"><label class="action source-file">내 PDF 연결<input type="file" data-study-source="'+esc(unit.id)+'" accept=".pdf,application/pdf" aria-label="'+esc(unit.short)+' PDF 선택"></label><small class="source-bind-status" role="status">'+esc(unit.filename||'해당 강의 PDF')+'</small></div>';
}
export function wireSourceActions(root,getUnit,db,invalidate,reopen){
 root.querySelectorAll('[data-study-source]').forEach(el=>{
  el.onchange=async()=>{
   const unit=getUnit(el.dataset.studySource),file=el.files[0],label=el.closest('.source-bind').querySelector('[role=status]');
   if(!unit||!file)return;
   el.disabled=true;label.textContent='PDF 원본을 대조하는 중입니다.';
   try{
    if(!db)throw Error('이 브라우저에서 PDF 저장 공간을 열 수 없습니다.');
    const original=await verifiedFile(unit,file),pdf=await openPDF(original),count=pdf.numPages;await pdf.destroy();
    if(count!==unit.count)throw Error('PDF 쪽수가 강의 자료와 일치하지 않습니다.');
    await putBatch(db,{sources:[{id:'linked:'+unit.id,type:'pdf',files:[original]}]});
    invalidate(unit.id);label.textContent='이 브라우저에 연결했습니다.';reopen(unit);
   }catch(err){label.textContent=err.message}
   finally{el.disabled=false;el.value=''}
  };
 });
}

