import bank,{focusPages} from './slide-deck.mjs?v=25';
import {prepareRound,recordAttempt,currentItem,updateInitialDeck} from './practice.mjs?v=10';
import {esc} from './core.mjs';

export const cards=Object.entries(bank).flatMap(([unit,rows])=>rows.map(([page,prompt,boxes])=>({
 unit,page,prompt,boxes,key:unit+'-'+page+'-'+boxes.flat().reduce((n,v)=>Math.imul(n^Math.round(v*1e6),16777619)>>>0,2166136261).toString(36)
})));
const byKey=new Map(cards.map(c=>[c.key,c]));
const storage=id=>'equipment/slides/'+id;
const href=id=>'#/equipment/play/slides/'+id;
export const focusGroups=new Map([['focus11',['eq11']],['focus12',['eq12']],['focus',['eq11','eq12']]]);
export function inFocus(id,unit,page){
 return focusGroups.get(id)?.includes(unit)&&focusPages[unit]?.includes(page);
}
export function focusQuestions(deck,id){
 return deck.filter(q=>[q.page,...(q.extraPages||[]),...(q.visual?[q.visual.page]:[])].every(p=>inFocus(id,q.unit.id,p)));
}
export const keysFor=id=>cards.filter(c=>id==='all'||c.unit===id||inFocus(id,c.unit,c.page)).map(c=>c.key);

export function freshRound(id,shuffle=false,cycle=1,keys=keysFor(id)){
 if(shuffle)for(let i=keys.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));[keys[i],keys[j]]=[keys[j],keys[i]];
 }
 return prepareRound({kind:'slides',id,keys,at:0,cycle,shuffle,revealed:false});
}
export function gradeSlide(r,good,loop,nextKeys){
 if(!r.revealed||!currentItem(r))return r;
 recordAttempt(r,good);
 if(!currentItem(r)&&loop)return freshRound(r.id,r.shuffle,r.cycle+1,nextKeys);
 return r;
}
export function slideMenu(units,saved,link){
 const row=(id,label)=>{
  const r=saved(storage(id),null),count=keysFor(id).length;
  const status=r&&currentItem(r)?(r.at<r.keys.length?(r.at+1)+' / '+count+'장 이어서':'복습 '+r.retry.length+'장'):count+'장';
  return link('<strong>'+esc(label)+'</strong><span>'+status+'</span>',href(id),'slide-link');
 };
 return '<section class="slide-menu"><h2>슬라이드 외우기</h2><p>가린 부분을 떠올리고 답을 확인하세요. 한 바퀴를 마치면 ‘몰라요’만 다시 나옵니다.</p>'+
 row('all','전체 강의')+'<div>'+units.map(u=>row(u.id,u.lecture+'강　'+u.short)).join('')+'</div></section>';
}

export function slideStudy({main,units,saved,save,readRoute,getSource,sourceActions,ready,redraw,pdfCanvas,notify,deck,selectDeck,section='equipment'}){
 const lookup=deck?new Map(deck.map(c=>[c.key,c])):byKey;
 const keys=id=>selectDeck?selectDeck(id).map(c=>c.key):keysFor(id);
 const root='#/'+section;

 let cleanup;
 const stop=()=>{cleanup?.();cleanup=null};
 const show=id=>{
  stop();
  if(!keys(id).length)id='all';
  const store=section+'/slides/'+id,old=saved(store,null);
  let round=old?updateInitialDeck(prepareRound(old),keys(id),true):freshRound(id,saved('slideShuffle',false),1,keys(id));
  const saveRound=()=>save(store,round);
  function restart(){
   round=freshRound(id,round.shuffle,round.cycle+1,keys(id));saveRound();redraw();
  }
  const active=currentItem(round);
  const home='<a class="slide-exit" href="'+root+'/quiz" aria-label="퀴즈 목록">‹ <span>퀴즈</span></a>';
  if(!active){
   main.innerHTML='<div class="shell page slide-done">'+home+'<h1>'+round.cycle+'회차 완료</h1><p>'+round.keys.length+'장을 모두 기억했어요. 첫 바퀴에서 다시 본 카드는 '+round.firstMiss.length+'장이에요.</p><button class="gold">다시 한 바퀴</button></div>';
   main.querySelector('button').onclick=restart;
   return;
  }
  const card=lookup.get(active.key),u=units.find(item=>item.id===card.unit),n=round.keys.length;
  const tag=card.tag||(inFocus('focus',card.unit,card.page)?u.lesson.entries[card.page].tag:'');
  const label=active.again?'복습 · 남은 '+round.retry.length+'장':(round.at+1)+' / '+n;
  const loop=saved('slideLoop',true);
  main.innerHTML='<section class="slide-study" aria-label="슬라이드 외우기">'+
   '<div class="slide-head">'+home+'<span class="slide-title">'+(u.week?u.week+'주차':u.lecture+'강')+' <span>'+esc(u.short)+'</span>　'+card.page+'쪽</span>'+
   '<b>'+round.cycle+'회차　'+label+'</b><button type="button" class="slide-zoom" disabled>확대</button>'+
   '<button type="button" class="slide-options" aria-label="학습 설정" aria-expanded="false">•••</button></div>'+
   '<div class="slide-settings" hidden><label><input type="checkbox" id="slideLoop" '+(loop?'checked':'')+'> 다 외우면 새 회차 자동 시작</label>'+
   '<label><input type="checkbox" id="slideShuffle" '+(round.shuffle?'checked':'')+'> 다음 회차부터 순서 섞기</label>'+
   '<a href="'+esc(readRoute(u.id,'scope','all',card.page))+'">원본과 노트 보기</a><button type="button">처음부터 다시 풀기</button></div>'+
   '<div class="slide-meter"><i style="width:'+((round.at-round.retry.length)/n*100)+'%"></i></div>'+
   '<h2>'+(tag?'<small class="voice-tag">'+esc(tag)+'</small> ':'')+'<span>'+esc(card.prompt)+'</span></h2><div class="slide-window"><div role="status">슬라이드를 여는 중…</div></div>'+
   '<div class="slide-bottom"><div class="slide-buttons"><button class="turn-slide" disabled>정답 보기</button><button class="again-slide" hidden>몰라요</button><button class="know-slide" hidden>알아요</button></div>'+
   '<div class="slide-stats"><span>알아요 '+(round.at-round.retry.length)+'</span>'+
   (card.stamp?'<a class="voice-tag" href="'+esc(readRoute(u.id,'scope','all',card.page))+'">강의록 '+esc(card.stamp)+'</a>':'')+
   '<span>몰라요 '+round.retry.length+'</span></div></div></section>';
  const room=main.querySelector('.slide-study'),find=s=>room.querySelector(s),view=find('.slide-window'),opts=find('.slide-settings'),turn=find('.turn-slide'),no=find('.again-slide'),yes=find('.know-slide'),zoom=find('.slide-zoom');
  const menu=open=>{opts.hidden=!open;find('.slide-options').setAttribute('aria-expanded',String(open))};
  find('.slide-options').onclick=()=>menu(opts.hidden);
  find('#slideLoop').onchange=e=>save('slideLoop',e.target.checked);
  find('#slideShuffle').onchange=e=>{round.shuffle=e.target.checked;save('slideShuffle',round.shuffle);saveRound()};
  find('.slide-settings button').onclick=()=>{if(confirm('현재 선택한 묶음의 진도를 지우고 첫 카드부터 다시 볼까요?'))restart()};
  let page,observer,alive=true,scaled=false,loaded=false,answered=false;
  const flip=()=>{
   if(!loaded||answered)return;
   if(!opts.hidden){menu(false);return}
   round.revealed=!round.revealed;
   saveRound();paint();
  };
  function paint(){
   page.classList.toggle('answer',round.revealed);
   if(card.answer)find('h2 span').textContent=round.revealed?card.answer:card.prompt;
   page.setAttribute('aria-label',round.revealed?'가린 답 다시 숨기기':'가린 부분 열기');
   turn.hidden=round.revealed;no.hidden=yes.hidden=!round.revealed;
  }
  function mark(correct){
   if(!loaded||!round.revealed||answered)return;
   answered=true;
   const prev=round.cycle,first=!active.again;
   round=gradeSlide(round,correct,saved('slideLoop',true),deck?keys(id):undefined);saveRound();redraw();
   if(round.cycle!==prev)notify('다 외웠어요! '+round.cycle+'회차를 시작합니다.');
   else if(first&&round.at===n&&round.retry.length)notify('첫 바퀴 완료. 몰라요 '+round.retry.length+'장을 다시 봅니다.');
  }
  turn.onclick=flip;no.onclick=()=>mark(false);yes.onclick=()=>mark(true);
  const key=e=>{
   if(e.repeat||e.altKey||e.metaKey||e.ctrlKey||!alive)return;
   if(e.key==='Escape'){menu(false);if(scaled)zoom.click();return}
   if(!opts.hidden||e.target.matches('input,textarea,select'))return;
   if(e.code==='Space'&&!e.target.closest('.slide-head')){e.preventDefault();flip()}
   if(round.revealed&&['ArrowLeft','ArrowRight','1','2'].includes(e.key)){
    e.preventDefault();mark(e.key==='ArrowRight'||e.key==='2');
   }
  };
  window.addEventListener('keydown',key);
  cleanup=()=>{alive=false;observer?.disconnect();window.removeEventListener('keydown',key)};
  async function render(){
   const cv=document.createElement('canvas');
   if(card.image){
    const img=new Image();img.src=card.image;await img.decode();
    cv.width=img.naturalWidth;cv.height=img.naturalHeight;cv.getContext('2d').drawImage(img,0,0);
   }else{
    const src=await getSource(u);if(!alive)return;
    await pdfCanvas(src.pdf,card.page,cv,2400);
   }
   if(!alive)return;
   page=document.createElement('button');page.type='button';page.className='slide-page';
   page.append(cv);
   for(const [x,y,w,h] of card.boxes){
    const box=document.createElement('span');box.className='slide-mask';
    box.style.cssText='left:'+100*x+'%;top:'+100*y+'%;width:'+100*w+'%;height:'+100*h+'%;';
    page.append(box);
   }
   const [x,y,w,h]=card.boxes[0];
   function layout(){
    const width=Math.min(view.clientWidth,view.clientHeight*cv.width/cv.height);
    const size=scaled?width*Math.max(2,Math.min(4,.8*view.clientWidth/(width*w))):width;
    page.style.width=size+'px';
    page.style.height=size*cv.height/cv.width+'px';
    if(scaled)view.scrollTo((x+w/2)*size-view.clientWidth/2,(y+h/2)*size*cv.height/cv.width-view.clientHeight/2);
   }
   page.onclick=flip;paint();
   view.replaceChildren(page);observer=new ResizeObserver(layout);observer.observe(view);layout();
   loaded=true;turn.disabled=zoom.disabled=false;
   zoom.onclick=()=>{scaled=!scaled;zoom.textContent=scaled?'맞춤':'확대';layout();zoom.blur()};
  }
  render().catch(e=>{
   if(!alive)return;
   view.innerHTML='<div class="slide-missing"><p>'+esc(e.message)+'</p>'+sourceActions(u)+'<a href="'+root+'/all">강의 자료 보기</a></div>';ready();
  });
 };
 return {show,stop};
}
