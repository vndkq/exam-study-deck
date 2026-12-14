import {extremeStudy,extremeMenu} from './extreme.mjs?v=23';
import {slideStudy,slideMenu} from './slide-study.mjs?v=21';
import {chooser} from './speaker.mjs?v=20';
import {esc, norm, compact} from './core.mjs';
import {prepareRound, currentItem, recordAttempt, updateInitialDeck} from './practice.mjs?v=10';
import {renderTable, readTableEntry, tableResult} from './equipment-table.mjs';
import {listInputs, listResult} from './equipment-list.mjs';

export function createEquipment({main, data, saved, save, wrap, heading, link, readRoute, redraw, sourceActions, ready, renderFigure,getSource,pdfCanvas,notify}){
 const units=data.units;
 const extreme=extremeStudy({main,units,saved,save,readRoute,getSource,sourceActions,ready,redraw,pdfCanvas,notify});
 const slides=slideStudy({main,units,saved,save,readRoute,getSource,sourceActions,ready,redraw,pdfCanvas,notify});
 const priority={expanded:2,recall:1};
 const byId=new Map(units.map(unit=>[unit.id,unit]));
 const examKeys=units.flatMap(unit=>unit.questions.map(q=>q.id));
 const examSize=examKeys.length;
 const examMultiple=units.flatMap(unit=>unit.questions).filter(q=>q.options).length;
 const eligibleExam=new Set(examKeys);
 const practiceDecks=new Map(units.map(unit=>[
  unit.id,
  [...unit.questions,...(unit.practice||[])].sort((a,b)=>(priority[b.focus]||0)-(priority[a.focus]||0)||a.page-b.page).map(q=>({...q,unit}))
 ]));
 const deck=[...practiceDecks.values()].flat();
 const archived=units.flatMap(unit=>(unit.legacyExam||[]).map(q=>({...q,unit})));
 const questions=new Map([...archived,...deck].map(q=>[q.id,q]));
 let timer;
 const roundsKey=(mode,id)=>'equipment/'+mode+'/'+id;
 const duration=3600_000;
 const choiceOrder=arr=>arr.map(item=>[Math.random(),item]).sort((a,b)=>a[0]-b[0]).map(a=>a[1]);
 const learnRoute=(mode,id)=>'#/equipment/play/'+mode+'/'+id;
 const pool=id=>id==='all'?deck:practiceDecks.get(id)||[];
 const button=(label,key)=>'<button type="button" data-eq="'+key+'">'+label+'</button>';
 function actions(map){
  for(const el of main.querySelectorAll('[data-eq]'))el.onclick=()=>map[el.dataset.eq]?.();
 }
 function coverage(unit){
  const pages=new Map(unit.pages.map(page=>[page,0]));
  for(const q of pool(unit.id)){
   for(const page of new Set([q.page,...(q.extraPages||[])]))pages.set(page,(pages.get(page)||0)+1);
  }
  const covered=unit.pages.filter(page=>pages.get(page)>0);
  const itemLinks=values=>values.map(page=>link(page+'쪽',readRoute(unit.id,'scope','all',page),'source')).join(' ');
  return '<details class="eq-coverage"><summary>강조 문항의 출처 · '+covered.length+'쪽</summary>'+
   '<p>'+itemLinks(covered)+'</p></details>';
 }
 function rows(mode){
  const scope=mode==='scope';
  const rowsFor=group=>group.map(unit=>{
   const voice=!!unit.lesson.date;
   const count=Object.values(unit.lesson.entries).filter(e=>e.time).length;
   const pages=unit.pages.length+'쪽';
   return '<section class="equipment-row lecture-row"><div><span class="lecture-no">'+unit.lecture+'강</span><h2>'+esc(unit.short)+'</h2></div>'+
    '<p class="muted">원본 '+unit.count+'쪽 · '+(voice?'전사 '+count+'쪽 · 강조와 반복 '+pages:'지정 범위 '+pages)+'</p>'+
    (scope?'<details class="topic block"><summary>주제별 쪽수 보기</summary>'+unit.topics.map((topic,i)=>link(esc(topic.name)+' <small>'+esc(compact(topic.pages))+'쪽</small>',readRoute(unit.id,'scope',i),'')).join('')+'</details>':'')+
    '<div class="actions">'+link(scope?(voice?'강조와 반복 보기':'지정 범위 보기'):(voice?'발표자 노트 열기':'강의 열기'),readRoute(unit.id,mode))+
    (voice&&!scope?link('강조와 반복 보기',readRoute(unit.id,'scope')):voice?'':link('이 강의 문제 풀기',learnRoute('learn',unit.id)))+'</div>'+sourceActions(unit)+'</section>';
  }).join('');
  const narrated=units.filter(u=>u.lesson.date);
  return (units.some(u=>!u.files?.length)?'<div class="lecture-connect">'+chooser()+'<span>여러 파일을 한 번에 선택할 수 있어요. 이 브라우저에만 저장됩니다.</span></div>':'')+
   '<h2 class="lecture-heading">'+(scope?'강의 중 강조하거나 반복한 내용':'발표자 노트')+'</h2>'+rowsFor(narrated)+
   '<h2 class="lecture-heading">'+(scope?'교수님 지정 시험 범위':'강의자료와 복습 필기')+'</h2>'+rowsFor(units.filter(u=>!u.lesson.date));
 }
 function index(page){
  if(page==='all'||page==='scope'){
   main.innerHTML=wrap(heading('',page==='all'?'단원별 파일 열람':'중요 범위만 열람',page==='scope'?'8–10강의 강의 필기와 7·11·12강의 지정 범위를 구분했습니다.':'슬라이드를 넘기면 해당 쪽의 필기와 전사가 함께 바뀝니다.')+'<div class="filelist">'+rows(page)+'</div>');ready();return;
  }
  if(page==='quiz'){
   const round=saved(roundsKey('exam','all'),null),ongoing=round&&!round.finished&&round.keys.every(id=>eligibleExam.has(id));
   const unitLinks=units.filter(u=>u.questions.length||u.practice?.length).map(unit=>{
    const set=pool(unit.id),visuals=set.filter(q=>q.visual).length,lists=set.filter(q=>q.list).length;
    return '<div>'+link('<span><strong>'+esc(unit.short)+'</strong><span class="desc">'+set.length+'문항 · 나열형 '+lists+'문항 · 그림 '+visuals+'문항</span></span>',
     learnRoute('learn',unit.id),'episode deck-link')+coverage(unit)+'</div>';
   });
   main.innerHTML=wrap(heading('','첨단의료장비 퀴즈','익스트림 모드 · 슬라이드 외우기 · 강의별 암기 · 60분 모의시험')+
    extremeMenu(units,saved,link)+slideMenu(units,saved,link)+'<section class="termsetup"><h2>강의별 암기</h2><p>7·11·12강의 지정된 시험 쪽에서 강조한 내용과 핵심 도판으로 구성했습니다.</p><div class="episodes">'+
    unitLinks.join('')+'</div><div class="after">'+link('전체 '+deck.length+'문항 풀기',learnRoute('learn','all'),'action gold')+'</div></section>'+
    '<section class="termsetup"><h2>60분 모의시험</h2><p>단답형 '+(examSize-examMultiple)+'문항과 5지선다 '+examMultiple+'문항을 풀고, 제출한 뒤 점수와 해설을 확인합니다.</p>'+
    link(ongoing?'모의시험 이어 풀기':'모의시험 열기',learnRoute('exam','all'))+'</section>');return;
  }
  main.innerHTML='<section class="detail"><div class="detail-cover equipment-cover"><div class="detail-caption"><span>기말고사</span><h1>첨단의료장비</h1><p>7–12강 · 강의자료와 발표자 노트</p></div></div><div class="detail-body"><h2>학습하기</h2><div class="thumbgrid">'+
   [['단원별 파일 열람','강의 6개','all'],['중요 범위만 열람','강의 강조와 지정 범위','scope'],['기말 퀴즈','암기 '+deck.length+'문항','quiz']].map(([name,desc,to])=>link('<img src="art/tech-cover.webp" alt=""><strong>'+name+'</strong><small>'+desc+'</small>','#/equipment/'+to,'episode studytile')).join('')+
   '</div>'+(data.schedule?'<p class="equipment-info">'+esc(data.schedule)+'</p>':'')+'</div></section>';
 }
 function feedback(q,entry,correct){
  if(q.list){
   const result=listResult(q.list,entry);
   const names={correct:'맞음',incorrect:'다시 보기',duplicate:'중복'};
   const checked=Array.isArray(entry)?entry.map((value,i)=>value?
    '<li>'+esc(value)+' · '+names[result.checks[i]]+'</li>':'').join(''):'';
   return '<div class="feedback"><b>'+result.correct+' / '+result.total+'개 정답</b>'+
    (checked?'<ul>'+checked+'</ul>':'')+'<p><strong>인정 답안</strong> '+esc(q.list.items.map(x=>x.answer).join(' · '))+
    '</p><p>'+esc(q.why)+'</p>'+reference(q)+'</div>';
  }
  if(q.table){
   const score=tableResult(q.table,entry);
   return '<div class="feedback"><b>'+score.correct+' / '+score.total+'칸 정답</b>'+
    renderTable(q.table,entry,true)+'<p>'+esc(q.why)+'</p>'+reference(q)+'</div>';
  }
  return '<div class="feedback"><b>'+(correct?'정답입니다.':entry?'정답을 확인하세요.':'답안을 쓰지 않았습니다.')+'</b>'+
   (entry?'<p>내 답 '+esc(entry)+'</p>':'')+'<p><strong>정답 '+esc(q.a)+'</strong></p><p>'+esc(q.why)+'</p>'+
   reference(q)+'</div>';
 }
 function reference(q){
  return [q.page,...(q.extraPages||[])].map(page=>link('제'+q.unit.lecture+'강 '+page+'쪽',
   readRoute(q.unit.id,'scope','all',page),'source')).join(' ');
 }
 function answerIsCorrect(q, answer){
  if(q.list)return listResult(q.list,answer).all;
  if(q.table)return tableResult(q.table,answer).all;
  return q.options?answer===q.options[0]:[q.a,...(q.aliases||[])].some(item=>norm(item)===norm(answer));
 }
 function questionInput(q, order, entry=''){
  if(q.list)return listInputs(q.list,entry);
  if(q.table)return renderTable(q.table,entry);
  return q.options?'<fieldset class="eq-options"><legend class="sr">선택지</legend>'+order.map((value,i)=>'<label><input type="radio" name="answer" value="'+esc(value)+'" '+(value===entry?'checked':'')+'><span>'+(i+1)+'. '+esc(value)+'</span></label>').join('')+'</fieldset>':
   '<label class="field"><span>단답형 답안</span><input name="answer" type="text" autocomplete="off" value="'+esc(entry)+'"></label>';
 }
 function newLearn(id, keys=pool(id).map(q=>q.id)){
  return prepareRound({kind:'learn',keys,at:0,wrong:[],entry:'',mark:null,orders:{}});
 }
 function figure(q, answered){
  const slot=main.querySelector('.eq-figure');
  if(!slot)return;
  renderFigure(q.unit,q.visual,answered).then(url=>{
   if(!slot.isConnected)return;
   slot.innerHTML='<img alt="문제에 쓰인 강의 원본 일부"><button type="button" class="eq-enlarge">그림 크게 보기</button>'+
    '<dialog class="photo-dialog"><div class="utility-head"><h2>강의 원본 일부</h2><button type="button">닫기</button></div><img class="large-photo" alt="문제에 쓰인 강의 원본 일부"></dialog>';
   for(const image of slot.querySelectorAll('img'))image.src=url;
   const dialog=slot.querySelector('dialog');
   slot.querySelector('.eq-enlarge').onclick=()=>dialog.showModal();
   dialog.querySelector('button').onclick=()=>dialog.close();
   if(q.imageRequired&&!answered){
    const submit=main.querySelector('#equipment-answer button[type=submit]');
    slot.querySelector('img').decode().then(()=>{
     if(submit?.isConnected)submit.disabled=false;
    }).catch(()=>{});
   }
  }).catch(error=>{
   if(!slot.isConnected)return;
   slot.textContent=error.needsSource?'강의 PDF를 연결하면 원본 그림을 볼 수 있습니다.':'그림을 열 수 없습니다.';
   if(error.needsSource){slot.insertAdjacentHTML('beforeend',sourceActions(q.unit));ready()}
  });
 }
 function reviewButtons(q,r){
  return button('다음 문제','next')+(!r.mark&&!q.options&&!q.table&&!q.list&&r.entry?button('같은 답으로 인정','accept'):'');
 }
 function learn(id){
  const storage=roundsKey('learn',id);
  const r=prepareRound(saved(storage,null)||newLearn(id));
  const available=id==='mistakes'?r.keys.filter(key=>questions.has(key)):pool(id).map(q=>q.id);
  updateInitialDeck(r,available,id!=='mistakes');
  const active=currentItem(r);
  if(!active){
   main.innerHTML=wrap(heading('','연습 완료','첫 시도 정답 '+(r.keys.length-r.firstMiss.length)+' / '+r.keys.length+'문항. '+(r.wrong.length?'틀린 '+r.wrong.length+'문항도 다시 맞혔습니다.':''))+
    '<div class="actions">'+button('처음부터 다시 풀기','restart')+link('퀴즈 목록','#/equipment/quiz')+'</div>');
   actions({restart(){save(storage,newLearn(id));redraw()}});return;
  }
  const q=questions.get(active.key);
  if(!q){save(storage,newLearn(id));redraw();return}
  r.orders??={};
  if(q.options&&!r.orders[q.id])r.orders[q.id]=choiceOrder(q.options);
  save(storage,r);
  main.innerHTML=wrap(heading('','첨단의료장비 연습','')+'<div class="toolbar eq-progress"><b>'+esc(q.unit.short)+'</b><span>'+
   (active.again?'오답 복습 · 남은 '+r.retry.length+'개':'첫 회차 · '+(r.at+1)+' / '+r.keys.length+'문항')+'</span></div>'+
   (!active.again&&r.retry.length?'<p class="again-note">첫 회차가 끝나면 오답 '+r.retry.length+'개를 복습합니다.</p>':'')+
   '<section class="block eq-question"><div class="sectioncap">'+
   (q.list?'나열형':q.table?'표 채우기':{blank:'슬라이드 빈칸',identify:'사진·도표 문제'}[q.kind]||(q.options?'객관식':'단답형'))+'</div><h2>'+esc(q.q)+'</h2>'+
   (q.visual?'<div class="eq-figure" aria-live="polite">강의 그림을 불러오는 중입니다.</div>':'')+
   (r.mark===null?'<form id="equipment-answer">'+questionInput(q,r.orders[q.id],r.entry)+'<div class="actions"><button type="submit" class="gold" '+(q.imageRequired?'disabled':'')+'>답 확인</button>'+button('모르겠어요','skip')+'</div><p class="eq-error" role="status"></p></form>':
   feedback(q,r.entry,r.mark)+'<div class="actions">'+reviewButtons(q,r)+'</div>')+
   '</section><div class="after">'+link('퀴즈 목록','#/equipment/quiz')+'</div>');
  function grade(answer){r.entry=answer;r.mark=answerIsCorrect(q,answer);save(storage,r);redraw()}
  const form=main.querySelector('#equipment-answer');
  const multipleFields=q.table||q.list;
  const readAnswer=()=>{
   if(q.table)return readTableEntry(form);
   const fields=new FormData(form);
   if(q.list)return fields.getAll('answer').map(value=>String(value).trim());
   return String(fields.get('answer')||'').trim();
  };
  if(form){
   if(multipleFields)form.oninput=()=>{r.entry=readAnswer();save(storage,r)};
   form.onsubmit=e=>{
    e.preventDefault();
    if(form.querySelector('button[type=submit]').disabled)return;
    const answer=readAnswer();
    if(!(Array.isArray(answer)?answer.some(Boolean):answer)){
     form.querySelector('.eq-error').textContent='답을 입력하거나 모르겠어요를 눌러 주세요.';
     return;
    }
    grade(answer);
   };
  }
  function advance(correct){recordAttempt(r,correct);save(storage,r);redraw()}
  actions({skip:()=>grade(multipleFields?readAnswer():''),next:()=>advance(r.mark),accept:()=>advance(true)});
  figure(q,r.mark!==null);
 }
 function exam(){
  const storage=roundsKey('exam','all');let r=saved(storage,null);
  let rangeChanged=false;
  if(r&&!r.keys.every(id=>eligibleExam.has(id))){
   save('equipment/previous-exam',r);
   save(storage,null);
   r=null;
   rangeChanged=true;
  }
  const create=()=>{const order=choiceOrder(examKeys);return {started:Date.now(),at:0,keys:order,answers:{},orders:Object.fromEntries(order.filter(id=>questions.get(id).options).map(id=>[id,choiceOrder(questions.get(id).options)]))}};
  if(!r){
   main.innerHTML=wrap(heading('','60분 모의시험',examSize+'문항을 푸는 동안 답안을 바꿀 수 있습니다. 시작을 누르면 시간이 흐릅니다.')+
    (rangeChanged?'<p class="again-note">강조 범위가 바뀌어 새 문항으로 시작합니다.</p>':'')+
    '<div class="actions">'+button('시험 시작','start')+link('퀴즈 목록','#/equipment/quiz')+'</div>');
   actions({start(){save(storage,create());redraw()}});return;
  }
  function submit(){if(r.finished)return;r.finished=Date.now();save(storage,r);redraw()}
  if(!r.finished&&Date.now()>=r.started+duration){submit();return}
  if(r.finished){
   const wrong=r.keys.filter(id=>!answerIsCorrect(questions.get(id),r.answers[id]||''));
   main.innerHTML=wrap(heading('','시험 결과',(r.keys.length-wrong.length)+' / '+r.keys.length+'점 · 틀렸거나 비운 문제 '+wrong.length+'개')+
    '<div class="actions">'+(wrong.length?button('오답 반복 학습','mistakes'):'')+button('새 모의시험','restart')+link('퀴즈 목록','#/equipment/quiz')+
    '</div><div class="eq-review">'+r.keys.map((id,i)=>{const q=questions.get(id);return '<details class="block topic"><summary>'+(i+1)+'. '+(wrong.includes(id)?'오답 · ':'정답 · ')+esc(q.q)+'</summary>'+feedback(q,r.answers[id]||'',!wrong.includes(id))+'</details>'}).join('')+'</div>');
   actions({mistakes(){save(roundsKey('learn','mistakes'),newLearn('all',wrong));location.hash=learnRoute('learn','mistakes')},restart(){save(storage,null);redraw()}});return;
  }
  const id=r.keys[r.at],q=questions.get(id),answered=()=>Object.values(r.answers).filter(v=>v?.trim()).length;
  main.innerHTML=wrap(heading('','60분 모의시험','')+'<div class="toolbar eq-progress"><b>'+(r.at+1)+' / '+r.keys.length+'문항</b><span id="eq-time" role="timer"></span></div>'+
   '<section class="block eq-question"><div class="sectioncap">'+(q.options?'객관식':'단답형')+'</div><h2>'+esc(q.q)+'</h2>'+
   '<form id="equipment-exam">'+questionInput(q,r.orders[id],r.answers[id])+'</form></section>'+
   '<div class="actions after">'+(r.at>0?button('이전 문제','prev'):'')+(r.at<r.keys.length-1?button('다음 문제','next'):'')+
   button('답안 제출','submit')+'</div><div class="chips after">'+r.keys.map((key,i)=>'<button type="button" data-index="'+i+'" aria-current="'+(i===r.at?'step':'false')+'" class="'+(r.answers[key]?'filled':'')+'">'+(i+1)+'</button>').join('')+'</div>');
  const f=main.querySelector('#equipment-exam');
  function persist(){const entry=String(new FormData(f).get('answer')||'');if(entry.trim())r.answers[id]=entry;else delete r.answers[id];save(storage,r);main.querySelector('[data-index="'+r.at+'"]').classList.toggle('filled',!!entry.trim())}
  f.oninput=persist;f.onsubmit=e=>{e.preventDefault();persist();if(r.at<r.keys.length-1)move(r.at+1)};
  function move(i){persist();r.at=i;save(storage,r);redraw()}
  actions({prev:()=>move(r.at-1),next:()=>move(r.at+1),submit:()=>{persist();if(window.confirm(answered()+' / '+r.keys.length+'문항에 답했습니다. 제출할까요?'))submit()}});
  main.querySelectorAll('[data-index]').forEach(el=>el.onclick=()=>move(Number(el.dataset.index)));
  function count(){let remaining=Math.max(0,Math.ceil((r.started+duration-Date.now())/1000));const clock=main.querySelector('#eq-time');if(clock)clock.textContent=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0');if(remaining===0){clearInterval(timer);submit()}}
  count();if(!r.finished)timer=setInterval(count,1000);
 }
 return {
  stop(){clearInterval(timer);slides.stop();extreme.stop()},
  show(page,kind,id,request){if(page==='play'&&kind==='extreme'){extreme.show(id,request);return}if(page==='play'&&kind==='slides'){slides.show(id);return}if(page!=='play'){index(page);return}if(kind==='exam'){exam();return}if(id==='mistakes'&&!saved(roundsKey('learn',id),null)){location.hash='#/equipment/quiz';return}learn(byId.has(id)||id==='mistakes'?id:'all')}
 }
}

