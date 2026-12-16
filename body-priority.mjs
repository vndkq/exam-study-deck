import {esc} from './core.mjs';
import {themes,prompts,termsByParagraph} from './body-priority-data.mjs?v=33';

const names={tier1:'1티어 필수 암기',tier2:'2티어 잠재 출제',forecast:'예상 배분 52제'};
const link=(mode,id)=>'#/body/play/'+mode+'/'+id;
const pageLink=(unit,page)=>'#/read/'+unit+'/scope/all/'+page;
const count=(a,f)=>a.filter(f).length;
const unique=a=>[...new Set(a)];
const label=k=>k==='!'?'강조':k==='+'?'재설명':'근거';
const order=[5,18,20,9,29,23,3,17,19,11,14,6,12,22,26,30,32,0,1,2,4,7,8,10,13,15,16,21,24,25,27,28,31,33,34,35];
const pageKey=(u,p)=>u+'/'+p;

function picture(page,boxes){
 const x=Math.max(0,Math.min(...boxes.map(b=>b[0]))-.29),y=Math.max(0,Math.min(...boxes.map(b=>b[1]))-.25);
 const r=Math.min(1,Math.max(...boxes.map(b=>b[0]+b[2]))+.29),d=Math.min(1,Math.max(...boxes.map(b=>b[1]+b[3]))+.25);
 return {page,crop:{x,y,w:r-x,h:d-y},boxes:boxes.map(([x,y,w,h])=>({x,y,w,h}))};
}
export function buildPriorities({course,questions,deck,teaching}){
 const sources=new Map(deck.map(c=>[c.key,c])),byPage=new Map(),sets={},cards=[];
 const topics=themes.map((v,i)=>({...v,i,rows:[],direct:count(v.signals,s=>s[2]==='!'),again:v.signals.some(s=>s[2]==='+')}));
 const docs=Object.fromEntries(course.units.map(u=>[u.id,u]));
 for(const [i,id,tier,img,prompt] of prompts){
  const src=questions.get(id),topic=topics[i],unit=src.unit.id,page=src.page;
  const card=sources.get(id);
  // The BPH label has a reader annotation but no legacy drill.
  const boxes=card?.boxes||teaching.marks[unit][page].filter(m=>m.label==='전립선 이행대').map(({x,y,w,h})=>[x,y,w,h]);
  const key='predict-'+id,tag=tier+'티어',stamp=src.unit.lesson?.entries[page]?.passages?.[0]?.anchor||card?.stamp;
  const note=src.unit.lesson?.entries[page]?.note;
  const question={...src,id:key,q:prompt,visual:img?picture(page,boxes):null,kind:img?'identify':undefined,
    tag,extraPages:[],why:[topic.name+' · 예상 '+topic.n+'문항',topic.why,note||src.why,id==='f4ae66f2763b'?'이번 문항은 CCK 전체 명칭을 연습합니다.':'',stamp?'강의록 '+stamp:''].filter(Boolean).join('  ')};
  if(id==='f4ae66f2763b')question.aliases=question.aliases.filter(a=>a!=='CCK');
  const row={id,key,page,unit,tier,topic:i,answer:src.a,prompt,boxes,stamp,question};
  cards.push({key,unit,page,prompt,image:card?.image,answer:card?.answer||src.a,boxes,tag,stamp});
  topic.rows.push(row);
  const pk=pageKey(unit,page);
  if(!byPage.has(pk))byPage.set(pk,[]);
  byPage.get(pk).push(row);
 }
 const markPhrase=(unit,n,phrase)=>{
  const line=docs[unit]?.lesson?.manuscript?.lines[n];
  if(line&&!line.highlights?.includes(phrase))(line.highlights??=[]).push(phrase);
 };
 for(const args of termsByParagraph)markPhrase(...args);
 for(const topic of topics){
  topic.rows.sort((a,b)=>a.tier-b.tier);
  sets['theme'+topic.i]=topic.rows;
  for(const [unit,n,,phrase] of topic.signals)markPhrase(unit,n,phrase);
 }
 const ranked=order.flatMap(i=>topics[i].rows);
 for(const tier of [1,2])sets['tier'+tier]=ranked.filter(r=>r.tier===tier);
 // Pick distinct tasks for multi-question themes, such as filtering vs identifying a vessel.
 const samples={3:[0,2],6:[0,2],9:[1,2,4],12:[0,1],14:[1,2],15:[1,3],17:[0,2],18:[0,2],19:[0,2],20:[0,1],22:[0,2],29:[0,2]};
 sets.forecast=topics.flatMap(t=>samples[t.i]?.map(i=>t.rows[i])||t.rows.slice(0,t.n));
 for(const u of course.units){
  if(u.week<10||u.week>15)continue;
  u.priorityPages={};
  for(const p of u.pages){
   const rows=byPage.get(pageKey(u.id,p));if(!rows)continue;
   const points=rows.slice().sort((a,b)=>a.tier-b.tier).map(r=>({
    tier:r.tier,id:r.id,answer:r.answer,prompt:r.prompt,boxes:r.boxes,topic:topics[r.topic].j,
    name:topics[r.topic].name,reason:topics[r.topic].why,slug:'theme'+r.topic
   }));
   u.priorityPages[p]=points;
  }
 }
 const units=course.units.filter(u=>u.priorityPages).map(u=>{
  const list=topics.filter(t=>t.w===u.week),rows=list.flatMap(t=>t.rows);
  return {u:u.id,w:u.week,title:u.short,list,rows,pages:unique(rows.map(r=>r.page)).length,
   direct:list.reduce((n,t)=>n+t.direct,0),again:count(list,t=>t.again),
   expected:list.reduce((n,t)=>n+t.n,0)};
 });
 const sourcesByUnit=Object.fromEntries(course.units.map(u=>[u.id,u.lesson?.manuscript]));
 const direct=units.reduce((n,g)=>n+g.direct,0),directThemes=count(topics,t=>t.direct>0);
 return {topics,units,sets,cards,direct,directThemes,sources:sourcesByUnit,pages:byPage.size,byPage,
  title:id=>names[id]||(sets[id]?'테마별 연습':null),
  pool:id=>sets[id]?.map(r=>r.question),
  slides:id=>sets[id]?.map(r=>cards.find(c=>c.key===r.key))};
}

export function priorityMarks(u,p,topic){
 const points=(u.priorityPages?.[p]||[]).filter(pt=>topic==null||pt.topic===topic);
 const marks=[];
 for(const pt of points)for(const [x,y,w,h] of pt.boxes){
  marks.push({x,y,w,h,priority:pt.tier,pid:pt.id,topics:[pt.topic],label:pt.tier+'티어 · '+pt.answer});
 }
 return marks;
}
export function priorityMenu(data,status){
 const run=(mode,id,txt)=>'<a href="'+link(mode,id)+'">'+txt+'</a>';
 const start=(id,title)=>'<div class="study-rank '+id+'"><strong>'+title+'</strong>'+
   run('learn',id,'퀴즈 '+status('learn',id,data.sets[id].length,'문항'))+
   run('slides',id,'가리기 '+status('slides',id,data.sets[id].length,'장'))+'</div>';
 const explain='<p>기말 메모의 33개 항목에서 포도당과 아미노산 흡수, 담즙 배출과 유화를 각각 나눠 35개 테마로 봤어요. 글리파틱 2문항을 따로 두고 나머지 50문항을 배분했습니다.</p>'+
  '<p>35개 테마에 하나씩, 추가 15문항은 평활근에 두 개, 나머지 13개 테마에 하나씩 더했어요. 강의에서 다시 짚은 내용과 그림·순서·명칭을 따로 물을 만한 지점을 우선했습니다. 실제 시험에서는 여러 테마가 한 문제에 묶일 수 있어요.</p>'+
  '<p>강조는 암기 지시와 중요하다는 발언을 골라 같은 문단을 한 번만 셌어요. 재설명은 같은 내용을 다른 대목에서 다시 짚은 테마입니다. 두 수치는 겹칠 수 있어요. 12주차의 영양소 복습 발언은 11주차 흡수에 한 번만 반영했습니다.</p>';
 const theme=t=>{
  const pages=unique(t.rows.map(r=>r.page)).sort((a,b)=>a-b);
  const first=count(t.rows,r=>r.tier===1);
  return '<article><div><b>'+esc(t.name)+'</b><strong>예상 '+t.n+'문항</strong></div><p>'+esc(t.why)+'</p>'+
   (t.signals.length?'<div class="support">'+t.signals.map(([u,n,k,x])=>{
    const ref=data.sources?.[u]?.lines[n];
    return '<small>'+label(k)+'　'+u.slice(1)+'주차 '+esc(ref?.anchor||'')+'　“'+esc(x)+'”</small>';
   }).join('')+'</div>':'<small>전사본 없음 · 기말 메모와 슬라이드 기준</small>')+
   '<nav>'+pages.map(p=>'<a href="'+pageLink('w'+t.w,p)+'">'+p+'쪽</a>').join('')+
   run('learn','theme'+t.i,'테마 퀴즈 '+t.rows.length+'문항')+'</nav><small>1티어 '+first+'개　2티어 '+(t.rows.length-first)+'개</small></article>';
 };
 return '<div class="priorities"><div class="rank-heading"><h2>기말 출제 예상</h2><span>52문항 기준</span></div>'+
  '<p>슬라이드 '+data.pages+'장으로 만든 '+data.cards.length+'문항입니다. <a href="#/body/scope">기말 핵심 노트 76쪽</a>에서는 시험 언급과 암기 지시가 있는 부분을 보라색 실선으로, 범위에서 고른 연습 부분을 점선으로 표시합니다.</p>'+
  '<div class="rank-weights">'+data.units.map(g=>'<div>'+esc(g.title)+'<b>'+g.expected+'</b></div>').join('')+'</div>'+
  start('tier1','1티어 · 필수 암기')+start('tier2','2티어 · 잠재 출제')+
  '<div class="rank-foot">'+run('learn','forecast','예상 배분 52제 풀기 →')+'<span>글리파틱 2문항 외에는 학습용 추정치입니다.</span></div>'+
  '<details class="distribution"><summary>테마별 예상 문항 수와 강의 근거</summary>'+
  '<p>강의록 5편에서 직접 강조한 '+data.direct+'곳은 '+data.directThemes+'개 테마에 걸쳐 있어요. 아래에서 단원을 열면 강의 발언과 원본 쪽을 확인할 수 있습니다.</p>'+
  data.units.map(g=>'<details class="unit-rank"><summary><b>'+esc(g.title)+'</b><span>'+(g.w===15?'메모 지정':'강조 '+g.direct+'곳 · 재설명 '+g.again+'개')+'</span><strong>'+g.expected+'문항</strong></summary>'+g.list.map(theme).join('')+'</details>').join('')+
  '<details class="basis"><summary>어떻게 계산했나요?</summary>'+explain+'</details></details></div>';
}
