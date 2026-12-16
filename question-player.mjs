import {esc, norm} from './core.mjs';
import {prepareRound, currentItem, recordAttempt, updateInitialDeck} from './practice.mjs?v=10';
import {renderTable, readTableEntry, tableResult} from './equipment-table.mjs';
import {listInputs, listResult} from './equipment-list.mjs';

export function createQuestionPlayer({main,saved,save,wrap,heading,link,readRoute,redraw,sourceActions,ready,renderFigure,examKeys,eligibleExam,questions,pool,roundsKey,learnRoute,quizRoute,practiceTitle,duration=0}){
 const examSize=examKeys.length;
 const examTitle=duration?Math.round(duration/60000)+'분 모의시험':examSize+'문항 모의시험';
 let timer;
 const choiceOrder=arr=>arr.map(item=>[Math.random(),item]).sort((a,b)=>a[0]-b[0]).map(a=>a[1]);
 const button=(label,key)=>'<button type="button" data-eq="'+key+'">'+label+'</button>';
 function actions(map){
  for(const el of main.querySelectorAll('[data-eq]'))el.onclick=()=>map[el.dataset.eq]?.();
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
  return [q.page,...(q.extraPages||[])].map(page=>link((q.unit.week?q.unit.week+'주차':'제'+q.unit.lecture+'강')+' '+page+'쪽',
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
  (q.visual.front?Promise.resolve(answered?q.visual.back:q.visual.front):renderFigure(q.unit,q.visual,answered)).then(url=>{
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
    '<div class="actions">'+button('처음부터 다시 풀기','restart')+link('퀴즈 목록',quizRoute)+'</div>');
   actions({restart(){save(storage,newLearn(id,id==='mistakes'?r.keys:undefined));redraw()}});return;
  }
  const q=id==='mistakes'?questions.get(active.key):pool(id).find(item=>item.id===active.key);
  if(!q){save(storage,newLearn(id));redraw();return}
  r.orders??={};
  if(q.options&&!r.orders[q.id])r.orders[q.id]=choiceOrder(q.options);
  save(storage,r);
  main.innerHTML=wrap(heading('',practiceTitle(id),'')+'<div class="toolbar eq-progress"><b>'+esc(q.unit.short)+'</b><span>'+
   (active.again?'오답 복습 · 남은 '+r.retry.length+'개':'첫 회차 · '+(r.at+1)+' / '+r.keys.length+'문항')+'</span></div>'+
   (!active.again&&r.retry.length?'<p class="again-note">첫 회차가 끝나면 오답 '+r.retry.length+'개를 복습합니다.</p>':'')+
   '<section class="block eq-question"><div class="sectioncap">'+
   (q.tag?'<span class="voice-tag">'+esc(q.tag)+'</span> ':'')+
   (q.list?'나열형':q.table?'표 채우기':{blank:'슬라이드 빈칸',identify:'사진·도표 문제'}[q.kind]||(q.options?'객관식':'단답형'))+'</div><h2>'+esc(q.q)+'</h2>'+
   (q.visual?'<div class="eq-figure" aria-live="polite">강의 그림을 불러오는 중입니다.</div>':'')+
   (r.mark===null?'<form id="equipment-answer">'+questionInput(q,r.orders[q.id],r.entry)+'<div class="actions"><button type="submit" class="gold" '+(q.imageRequired?'disabled':'')+'>답 확인</button>'+button('모르겠어요','skip')+'</div><p class="eq-error" role="status"></p></form>':
   feedback(q,r.entry,r.mark)+'<div class="actions">'+reviewButtons(q,r)+'</div>')+
   '</section><div class="after">'+link('퀴즈 목록',quizRoute)+'</div>');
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
   form.oninput=()=>{r.entry=readAnswer();save(storage,r)};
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
   save(roundsKey('previous-exam','all'),r);
   save(storage,null);
   r=null;
   rangeChanged=true;
  }
  const create=()=>{const order=choiceOrder(examKeys);return {started:Date.now(),at:0,keys:order,answers:{},orders:Object.fromEntries(order.filter(id=>questions.get(id).options).map(id=>[id,choiceOrder(questions.get(id).options)]))}};
  if(!r){
   main.innerHTML=wrap(heading('',examTitle,examSize+'문항을 푸는 동안 답안을 바꿀 수 있습니다.'+(duration?' 시작을 누르면 시간이 흐릅니다.':' 제출하면 채점 결과와 오답을 확인할 수 있어요.'))+
    (rangeChanged?'<p class="again-note">강조 범위가 바뀌어 새 문항으로 시작합니다.</p>':'')+
    '<div class="actions">'+button('시험 시작','start')+link('퀴즈 목록',quizRoute)+'</div>');
   actions({start(){save(storage,create());redraw()}});return;
  }
  function submit(){if(r.finished)return;r.finished=Date.now();save(storage,r);redraw()}
  if(duration&&!r.finished&&Date.now()>=r.started+duration){submit();return}
   if(r.finished){
   const wrong=r.keys.filter(id=>!answerIsCorrect(questions.get(id),r.answers[id]||''));
   main.innerHTML=wrap(heading('','시험 결과',(r.keys.length-wrong.length)+' / '+r.keys.length+'점 · 틀렸거나 비운 문제 '+wrong.length+'개')+
    '<div class="actions">'+(wrong.length?button('오답 반복 학습','mistakes'):'')+button('새 모의시험','restart')+link('퀴즈 목록',quizRoute)+
    '</div><div class="eq-review">'+r.keys.map((id,i)=>{const q=questions.get(id);return '<details class="block topic"><summary>'+(i+1)+'. '+(wrong.includes(id)?'오답 · ':'정답 · ')+esc(q.q)+'</summary>'+feedback(q,r.answers[id]||'',!wrong.includes(id))+'</details>'}).join('')+'</div>');
   actions({mistakes(){save(roundsKey('learn','mistakes'),newLearn('all',wrong));location.hash=learnRoute('learn','mistakes')},restart(){save(storage,null);redraw()}});return;
  }
  const id=r.keys[r.at],q=questions.get(id),answered=()=>Object.values(r.answers).filter(v=>v?.trim()).length;
  main.innerHTML=wrap(heading('',examTitle,'')+'<div class="toolbar eq-progress"><b>'+(r.at+1)+' / '+r.keys.length+'문항</b><span id="eq-time" role="timer"></span></div>'+
   '<section class="block eq-question"><div class="sectioncap">'+(q.options?'객관식':'단답형')+'</div><h2>'+esc(q.q)+'</h2>'+
   (q.visual?'<div class="eq-figure" aria-live="polite"></div>':'')+'<form id="equipment-exam">'+questionInput(q,r.orders[id],r.answers[id])+'</form></section>'+
   '<div class="actions after">'+(r.at>0?button('이전 문제','prev'):'')+(r.at<r.keys.length-1?button('다음 문제','next'):'')+
   button('답안 제출','submit')+'</div><div class="chips after">'+r.keys.map((key,i)=>'<button type="button" data-index="'+i+'" aria-current="'+(i===r.at?'step':'false')+'" class="'+(r.answers[key]?'filled':'')+'">'+(i+1)+'</button>').join('')+'</div>');
  figure(q,false);
  const f=main.querySelector('#equipment-exam');
  function persist(){const entry=String(new FormData(f).get('answer')||'');if(entry.trim())r.answers[id]=entry;else delete r.answers[id];save(storage,r);main.querySelector('[data-index="'+r.at+'"]').classList.toggle('filled',!!entry.trim())}
  f.oninput=persist;f.onsubmit=e=>{e.preventDefault();persist();if(r.at<r.keys.length-1)move(r.at+1)};
  function move(i){persist();r.at=i;save(storage,r);redraw()}
  actions({prev:()=>move(r.at-1),next:()=>move(r.at+1),submit:()=>{persist();if(window.confirm(answered()+' / '+r.keys.length+'문항에 답했습니다. 제출할까요?'))submit()}});
  main.querySelectorAll('[data-index]').forEach(el=>el.onclick=()=>move(Number(el.dataset.index)));
  function count(){let remaining=Math.max(0,Math.ceil((r.started+duration-Date.now())/1000));const clock=main.querySelector('#eq-time');if(clock)clock.textContent=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0');if(remaining===0){clearInterval(timer);submit()}}
  if(duration){count();if(!r.finished)timer=setInterval(count,1000)}
 }
 return {learn,exam,stop(){clearInterval(timer)}};
}
