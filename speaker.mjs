import {esc as h,get,putBatch} from './core.mjs';
import {parseLecture,textHash,transcriptSlice} from './lecture-text.mjs';
import {verifiedFile} from './source-binding.mjs';

const storageKey=u=>'lecture:'+u.lesson.hash;
const cache=new Map();
const dateLabel=s=>Number(s.slice(0,2))+'월 '+Number(s.slice(2))+'일';
const cue=s=>h(s).replace(/^\*\s+/,'• ').replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')
 .replace(/(시험(?:에| 문제)?|중요(?:한|하다|하|해|합니다|했)?|기억하|외우|반복해서|별표|노란색|꼭 알아)/g,'<mark>$1</mark>');
async function loadText(u,db){
 const key=storageKey(u);
 if(u.lesson.paragraphs)return u.lesson.paragraphs;
 if(!cache.has(key)&&db){
  const record=await get(db,'sources',key);
  if(record)cache.set(key,record.paragraphs);
 }
 return cache.get(key);
}
async function connect(files,units,db,invalidate){
 if(!db)throw Error('이 브라우저에서는 파일을 저장할 수 없습니다.');
 const sources=[],skip=[],ids=[];
 for(const file of files){
  if(/\.pdf$/i.test(file.name)){
   const unit=units.find(u=>u.size===file.size);
   if(unit){
    try{
     await verifiedFile(unit,file);
     sources.push({id:'linked:'+unit.id,type:'pdf',files:[file]});ids.push(unit.id);
     continue;
    }catch{}
   }
  }else if(/\.(md|txt)$/i.test(file.name)&&file.size<=1000000){
   const {paragraphs}=parseLecture(await file.text()),hash=await textHash(paragraphs);
   const unit=units.find(u=>u.lesson?.hash===hash);
   if(unit){sources.push({id:storageKey(unit),paragraphs});continue}
  }
  skip.push(file.name);
 }
 if(sources.length)await putBatch(db,{sources});
 ids.forEach(invalidate);
 for(const s of sources)if(s.paragraphs)cache.set(s.id,s.paragraphs);
 return [sources.length,skip.length];
}
export function connectFiles({root,units,db,invalidate,render,msg}){
 const picker=root.querySelector('[data-lecture-files]');
 if(!picker)return;
 picker.onchange=async()=>{
  picker.disabled=true;
  try{
   const [count,excluded]=await connect([...picker.files],units,db,invalidate);
   if(count)await render();
   msg((count?count+'개 파일을 이 브라우저에 연결했습니다.':'연결할 수 있는 파일이 없습니다.')+(excluded?' 판본이나 강의가 다른 파일 '+excluded+'개는 건너뛰었습니다.':''));
  }catch(error){msg(error.message)}
  finally{picker.value='';picker.disabled=false}
 };
}
export const chooser=(text='PDF와 전사본 연결')=>'<label class="action source-file lecture-picker">'+text+'<input type="file" data-lecture-files multiple accept=".pdf,.md,.txt" aria-label="'+text+'"></label>';
export function lectureMarks(u,p){
 const entry=u.lesson?.entries[p];
 return (entry?.boxes||[]).map(([x,y,w,h])=>({x,y,w,h,label:entry.note,lecture:true,topics:u.topics.map((_,i)=>i)}));
}
export function mountSpeaker({room,u,p,saved,save,db,route,ready,focus}){
 const lesson=u.lesson;
 if(!lesson)return;
 const entry=lesson.entries[p],live=!!lesson.date;
 room.classList.add('has-speaker');
 const button=document.createElement('button');
 button.type='button';button.className='speaker-toggle';button.setAttribute('aria-controls','speaker');
 button.innerHTML=live?'<span>발표자 </span>노트':'복습 필기';
 room.querySelector('.r-tools').prepend(button);
 const pane=document.createElement('aside');
 pane.id='speaker';pane.setAttribute('aria-label',live?'발표자 노트':'복습 필기');
 room.append(pane);
 function toggle(show){
  pane.hidden=!show;
  button.setAttribute('aria-expanded',String(show));
  room.classList.toggle('speaker-open',show);
  save('notesOpen',show);
 }
 button.onclick=()=>toggle(pane.hidden);
 toggle(saved('notesOpen',true));
 const key='memo/'+u.id+'/'+p;
 const jump=(n,title)=>'<a href="'+h(route(u.id,'all','all',n))+'">'+title+'</a>';
 const before=Object.keys(lesson.entries).map(Number).findLast(n=>n<p);
 const after=Object.keys(lesson.entries).map(Number).find(n=>n>p);
 const label=entry?.tag;
 const missing=live?(p>lesson.end?'제공된 전사본은 '+lesson.end+'쪽에서 끝납니다.':'이 쪽에 대응하는 전사 문단을 찾지 못했습니다.'):'이 쪽에는 연결된 퀴즈 해설이 없습니다.';
 pane.innerHTML='<div class="speaker-head"><strong>'+(live?'발표자 노트':'복습 필기')+'</strong><span>'+p+'쪽</span><button type="button" title="강의 필기 검색" class="find-note">검색</button><button type="button" aria-label="노트 닫기" class="hide-note">×</button></div>'+
  '<div class="speaker-body"><div class="note-search" hidden><input aria-label="강의 필기와 전사 검색" placeholder="이 강의에서 검색" type="search"><div></div></div><div class="note-content">'+
  (entry?'<section class="handnote" data-tag="'+h(label)+'"><div><b>'+h(label)+'</b><small>'+(entry.time?dateLabel(lesson.date):live?'슬라이드 별표':'퀴즈 해설')+'</small></div><p>'+h(entry.note)+'</p>'+
   (entry.boxes.length?'<button type="button" class="show-region">표시된 부분 확대</button>':'')+'</section>':'')+
  (live&&entry?.time?'<div class="transcript-head"><h3>강의 전사</h3><span>구간 시작 '+h(entry.time)+'</span></div><div class="speech"></div>':
   '<p class="no-voice">'+(!entry||live?missing:'이 강의는 강의자료와 퀴즈 해설을 바탕으로 정리했습니다.')+'</p>')+
  (!entry?'<nav class="nearby">'+(before?jump(before,'이전 필기 '+before+'쪽'):'')+(after?jump(after,'다음 필기 '+after+'쪽'):'')+'</nav>':'')+
  '<label class="my-note">내 필기<textarea rows="2" maxlength="5000" placeholder="이 쪽에 메모하기">'+h(saved(key,''))+'</textarea><small>이 브라우저에 자동 저장</small></label></div></div>';
 const find=s=>pane.querySelector(s);
 find('.hide-note').onclick=()=>{toggle(false);button.focus()};
 find('textarea').oninput=e=>save(key,e.target.value);
 const zoom=find('.show-region');
 if(zoom){
  let i=0;
  zoom.onclick=()=>{focus(i);i=(i+1)%entry.boxes.length;if(entry.boxes.length>1)zoom.textContent='다음 표시 확대 ('+(i+1)+'/'+entry.boxes.length+')'};
 }
 const search=find('.note-search'),field=find('input'),results=find('.note-search div');
 let paragraphs;
 const searchNotes=()=>{
  const q=field.value.trim().toLowerCase().replace(/\s/g,'');
  const hits=Object.values(lesson.entries).filter(e=>(e.note+' '+transcriptSlice(u,e,paragraphs).join(' ')).toLowerCase().replace(/\s/g,'').includes(q));
  results.innerHTML=hits.map(e=>jump(e.p,'<b>'+e.p+'쪽</b> '+h(e.note.slice(0,72)))).join('')||'<p>일치하는 쪽이 없습니다.</p>';
 };
 field.oninput=searchNotes;
 find('.find-note').onclick=e=>{
  search.hidden=!search.hidden;find('.note-content').hidden=!search.hidden;
  e.currentTarget.textContent=search.hidden?'검색':'돌아가기';
  find('.speaker-body').scrollTop=0;
  if(!search.hidden){searchNotes();field.focus()}
 };
 if(live)loadText(u,db).catch(()=>null).then(text=>{
  if(!room.isConnected)return;
  paragraphs=text;
  if(!search.hidden)searchNotes();
  const area=find('.speech');if(!area)return;
  if(!text){
   area.innerHTML='<p>이 강의의 전사본을 선택하면 원문이 여기에 표시됩니다.</p>'+chooser('전사본 연결')+'<small>첨단의료 '+lesson.date+' transcript.md</small>';
   ready();return;
  }
  const shared=Object.values(lesson.entries).some(other=>other.p!==p&&other.from<entry.to&&other.to>entry.from);
  area.innerHTML=(shared?'<small>여러 슬라이드에 걸친 설명입니다.</small>':'')+
   transcriptSlice(u,entry,text).map(line=>'<p>'+cue(line)+'</p>').join('');
 });
}
