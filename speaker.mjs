import {examPanel,tierList} from './exam-notes.mjs?v=36';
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
 const assigned=!!u.lesson?.assigned;
 const keyPoint=assigned&&['강조','반복'].includes(entry?.tag);
 return (entry?.boxes||[]).map(([x,y,w,h])=>({x,y,w,h,label:entry.note,lecture:true,assigned,keyPoint,topics:u.topics.map((_,i)=>i)}));
}
// Escape the transcript before inserting markup. Only mark phrases present in the current passage.
function priorityText(text,points,highlights=[]){
 const phrases=[...highlights,...points.flatMap(pt=>pt.answer.split(/ → | · |, /))].filter(x=>x.length>1&&text.includes(x));
 if(!phrases.length)return cue(text);
 const escaped=h(text);
 const hits=[];
 for(const phrase of phrases.sort((a,b)=>b.length-a.length)){
  const target=h(phrase),start=escaped.indexOf(target),end=start+target.length;
  if(start>=0&&!hits.some(t=>start<t.end&&end>t.start))hits.push({start,end});
 }
 let marked=escaped;
 for(const {start,end} of hits.sort((a,b)=>b.start-a.start)){
  marked=marked.slice(0,start)+'<mark class="priority-quote">'+marked.slice(start,end)+'</mark>'+marked.slice(end);
 }
 return marked.replace(/^\*\s+/,'• ').replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');
}
export function mountSpeaker({room,u,p,saved,save,db,route,ready,focus,marks=[],exam}){
 const points=(u.priorityPages?.[p]||[]).filter(pt=>marks.some(m=>m.pid===pt.id));
 const lesson=u.lesson||(!exam&&!points.length?null:{entries:{[p]:{p,tag:'기말 범위',note:'글리파틱 경로 그림에서 교환되는 액체와 물 통로를 구별합니다.'}}});
 if(!lesson)return;
 const entry=lesson.entries[p],video=!!lesson.video,manuscript=lesson.manuscript,body=video||!!manuscript,live=body||!!lesson.date;
 const passages=entry?.passages||[];
 const regions=body?marks.filter(m=>m.label):entry?.boxes||[];
 const notesKey=body?'bodyNotesOpen':'notesOpen';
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
  save(notesKey,show);
 }
 button.onclick=()=>toggle(pane.hidden);
 toggle(u.exam?true:saved(notesKey,true));
 const key='memo/'+u.id+'/'+p;
 const jump=(n,title)=>'<a href="'+h(route(u.id,'all','all',n))+'">'+title+'</a>';
 const before=Object.keys(lesson.entries).map(Number).findLast(n=>n<p);
 const after=Object.keys(lesson.entries).map(Number).find(n=>n>p);
 const label=u.exam?'슬라이드 요약':entry?.tag;
 const missing=manuscript&&!video?'이 부분은 첨부 강의록이 끝난 뒤의 슬라이드입니다.':video?(entry?.time?'이 구간에서는 별도 음성 설명을 확인하지 못했습니다.':'영상에서 이 슬라이드에 해당하는 구간을 확인하지 못했습니다.'):lesson.assigned?(entry?'녹취에서 이 부분을 확인하기 어려워 지정 슬라이드로 정리했습니다.':'이 페이지와 일치하는 발언을 확인하지 못했습니다.'):live?(p>lesson.end?'제공된 전사본은 '+lesson.end+'쪽에서 끝납니다.':'이 쪽에 대응하는 전사 문단을 찾지 못했습니다.'):'이 쪽에는 연결된 퀴즈 해설이 없습니다.';
 const source=passages.length?u.week+'주차 첨부 강의록':manuscript&&!video?'원본 슬라이드':video?(entry?.from===entry?.to&&entry?.time?entry.time:u.week+'주차 강의 영상'):entry?.time?dateLabel(lesson.date)+(lesson.assigned&&u.pages.includes(p)?' · 시험 범위':''):lesson.assigned?'슬라이드':live?'슬라이드 별표':'퀴즈 해설';
 pane.innerHTML='<div class="speaker-head"><strong>'+(exam?'시험 노트':live?'발표자 노트':'복습 필기')+'</strong><span>'+p+'쪽</span><button type="button" title="강의 필기 검색" class="find-note">검색</button><button type="button" aria-label="노트 닫기" class="hide-note">×</button></div>'+
  '<div class="speaker-body"><div class="note-search" hidden><input aria-label="강의 필기와 전사 검색" placeholder="이 강의에서 검색" type="search"><div></div></div><div class="note-content">'+
  (u.exam&&!exam?tierList(u,p):'')+
  (exam?examPanel(u,exam):entry?'<section class="handnote" data-tag="'+h(label)+'"><div><b>'+h(label)+'</b><small>'+h(source)+'</small></div><p>'+h(entry.note)+'</p>'+
   (regions.length?'<button type="button" class="show-region">표시된 부분 확대</button>':'')+'</section>':'')+
  (body&&entry?.reference?'<div class="recording-reference"><b>강의 외 참고</b> '+h(entry.reference.text)+' <a target="_blank" rel="noopener noreferrer" href="'+h(entry.reference.url)+'">'+h(entry.reference.name)+'</a></div>':'')+
  (exam?'':passages.length?'<div class="transcript-head"><h3>강의록</h3><span>소제목 시작 시각</span></div><div class="speech"></div>':live&&entry?.time&&(!body||entry.to>entry.from)?'<div class="transcript-head"><h3>'+(video?'강의록 <small>자동 전사</small>':entry.summary?'발언 요지':'강의 전사')+'</h3><span>'+(video?'':'구간 시작 ')+h(entry.time)+'</span></div><div class="speech"></div>':
   '<p class="no-voice">'+(!entry||live?missing:'이 강의는 강의자료와 퀴즈 해설을 바탕으로 정리했습니다.')+'</p>')+
  (!entry&&!exam?'<nav class="nearby">'+(before?jump(before,'이전 필기 '+before+'쪽'):'')+(after?jump(after,'다음 필기 '+after+'쪽'):'')+'</nav>':'')+
  '<label class="my-note">내 필기<textarea rows="2" maxlength="5000" placeholder="이 쪽에 메모하기">'+h(saved(key,''))+'</textarea><small>이 브라우저에 자동 저장</small></label></div></div>';
 const find=s=>pane.querySelector(s);
 if(exam){
  let next=0;
  find('.pin-point').onclick=e=>{
   focus(next);
   room.querySelectorAll('.emphasis-box').forEach((box,i)=>box.classList.toggle('pin-active',i===next));
   next=(next+1)%exam.boxes.length;
   if(exam.boxes.length>1)e.currentTarget.textContent='다음 표시 확대 ('+(next+1)+'/'+exam.boxes.length+')';
  };
 }
 if(points.length){
  const card=document.createElement('section');card.className='priority-notes';
  card.innerHTML='<h3>출제 포인트 <small>'+points.length+'개</small></h3>'+
   points.map((pt,i)=>'<button type="button" class="pin-point rank-'+pt.tier+'" data-pin="'+i+'"><b>'+pt.tier+'티어</b><span>'+h(pt.answer)+'</span></button>').join('')+
   [...new Set(points.map(pt=>pt.slug))].map(slug=>{
    const pt=points.find(x=>x.slug===slug);
    return '<p>'+h(pt.reason)+'</p><a href="#/body/play/learn/'+slug+'">'+h(pt.name)+' 퀴즈 →</a>';
   }).join('');
  find('.note-content').prepend(card);
  for(const b of card.querySelectorAll('[data-pin]')){
   const pt=points[Number(b.dataset.pin)],indices=marks.map((m,i)=>m.pid===pt.id?i:-1).filter(i=>i>=0);
   let next=0;
   b.onclick=()=>{
    const idx=indices[next++%indices.length];focus(idx);
    for(const [i,box] of room.querySelectorAll('.emphasis-layer .emphasis-box').entries())box.classList.toggle('pin-active',i===idx);
   };
  }
 }
 find('.hide-note').onclick=()=>{toggle(false);button.focus()};
 find('textarea').oninput=e=>save(key,e.target.value);
 const zoom=find('.show-region');
 if(zoom){
  let i=0;
  zoom.onclick=()=>{focus(body?marks.indexOf(regions[i]):i);i=(i+1)%regions.length;if(regions.length>1)zoom.textContent='다음 표시 확대 ('+(i+1)+'/'+regions.length+')'};
 }
 const search=find('.note-search'),field=find('input'),results=find('.note-search div');
 let paragraphs;
 const searchNotes=()=>{
  const q=field.value.trim().toLowerCase().replace(/\s/g,'');
  const hits=Object.values(lesson.entries).map(e=>{
   const r=u.exam?.find(row=>row.p===e.p);
   return r?{p:e.p,tag:r.type,note:r.q,passages:[r.line,r.extra?.line].filter(Boolean),raw:[r.n,r.ans,r.extra?.n||'']}:u.exam?{...e,tag:''}:e;
  }).filter(e=>(e.tag+' '+e.note+' '+transcriptSlice(u,e,paragraphs).join(' ')+' '+(e.passages||[]).map(v=>v.chapter+' '+v.text).join(' ')+' '+(e.raw||[]).join(' ')).toLowerCase().replace(/\s/g,'').includes(q));
  results.innerHTML=hits.map(e=>jump(e.p,'<b>'+e.p+'쪽'+(body&&e.time?' · '+h(e.time):lesson.assigned?' · '+h(e.tag):'')+'</b> '+h(e.note.slice(0,72)))).join('')||'<p>일치하는 쪽이 없습니다.</p>';
 };
 field.oninput=searchNotes;
 find('.find-note').onclick=e=>{
  search.hidden=!search.hidden;find('.note-content').hidden=!search.hidden;
  e.currentTarget.textContent=search.hidden?'검색':'돌아가기';
  find('.speaker-body').scrollTop=0;
  if(!search.hidden){searchNotes();field.focus()}
 };
 if(live)(manuscript&&!video?Promise.resolve([]):loadText(u,db)).catch(()=>null).then(text=>{
  if(!room.isConnected)return;
  paragraphs=text;
  if(!search.hidden)searchNotes();
  if(exam&&!video)return;
  const area=find('.speech');if(!area)return;
  if(exam){
   const lines=text?transcriptSlice(u,entry,text):[];
   if(lines.length)area.insertAdjacentHTML('beforeend','<details open class="voice-original"><summary>관련 영상 자동 전사 · '+h(entry.time)+'</summary>'+lines.map((line,i)=>'<p><time>'+h(lesson.times[entry.from+i])+'</time>'+h(line)+'</p>').join('')+'</details>');
   return;
  }
  if(u.exam){
   const title=find('.transcript-head h3');if(title)title.textContent='인접 강의 구간';
   const lines=passages.length?passages.map(v=>[v.anchor,v.text]):text?transcriptSlice(u,entry,text).map((line,i)=>[lesson.times[entry.from+i],line]):[];
   area.innerHTML=lines.length?'<details open class="voice-original"><summary><time>'+h(lines[0][0])+'</time>전사 보기 · 여러 쪽의 설명이 섞일 수 있습니다</summary>'+lines.map(([time,line])=>'<p><time>'+h(time)+'</time>'+h(line).replaceAll('**','')+'</p>').join('')+'</details>':'';
   return;
  }
  if(passages.length){
   const timed=video&&text?transcriptSlice(u,entry,text):[];
   area.innerHTML=passages.map(({text,anchor,chapter,clip,highlights},i)=>{
    const label=i===0||anchor!==passages[i-1].anchor?'<time>'+h(anchor)+'</time>'+h(chapter):'';
    return (label?'<p><b>'+label+'</b></p>':'')+'<p>'+(clip?'<small>재생 영상 </small>':'')+priorityText(text,points,highlights)+'</p>';
   }).join('')+'<small>첨부본의 소제목이나 재생 영상이 시작하는 시각입니다. 한 설명이 여러 그림에 걸쳐 있을 수 있어요.</small>'+
    (timed.length?'<details class="voice-original"><summary>기존 영상 전사 · '+h(entry.time)+'</summary>'+
      timed.map((line,i)=>'<p><time>'+h(lesson.times[entry.from+i])+'</time>'+cue(line)+'</p>').join('')+
      (entry.raw?.length?'<details><summary>교정 전 자동 전사</summary>'+entry.raw.map(line=>'<p>'+h(line)+'</p>').join('')+'</details>':'')+'</details>':'');
   return;
  }
  if(!text){
   area.innerHTML='<p>이 강의의 전사본을 선택하면 원문이 여기에 표시됩니다.</p>'+chooser('전사본 연결')+'<small>첨단의료 '+lesson.date+' transcript.md</small>';
   ready();return;
  }
  if(video){
   const lines=transcriptSlice(u,entry,text);
   area.innerHTML=lines.map((line,i)=>'<p><time>'+h(lesson.times[entry.from+i])+'</time>'+cue(line)+'</p>').join('')+
    '<small>강의 음성을 자동 전사하고 일부 용어를 슬라이드 표기에 맞췄습니다. 전문용어와 숫자는 원본을 함께 확인하세요.</small>'+
    (entry.raw?.length?'<details class="voice-original"><summary>교정 전 자동 전사</summary>'+entry.raw.map(line=>'<p>'+h(line)+'</p>').join('')+'</details>':'');
   return;
  }
  const shared=Object.values(lesson.entries).some(other=>other.p!==p&&other.from<entry.to&&other.to>entry.from);
  area.innerHTML=(shared?'<small>여러 슬라이드에 걸친 설명입니다.</small>':'')+
   transcriptSlice(u,entry,text).map(line=>'<p>'+cue(line)+'</p>').join('')+
   (entry.raw?.length?'<details class="voice-original"><summary>자동 전사 원문</summary><small>자동 전사 과정에서 전문용어나 숫자가 잘못 인식될 수 있습니다. 필기의 용어는 강의자료와 대조했습니다.</small>'+entry.raw.map(line=>'<p>'+h(line)+'</p>').join('')+'</details>':'');
 });
}
