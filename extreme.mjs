import {esc} from './core.mjs';

const storeKey=id=>'equipment/extreme/v4/'+id;
// Automatic regions have new boundaries and indices. Custom rectangles
// and the optional grid still have exactly the same coordinates.
export function readProgress(saved,id){
 const current=saved(storeKey(id),null);
 if(current)return current;
 const prev=saved('equipment/extreme/v3/'+id,null);
 const old=prev||saved('equipment/extreme/v2/'+id,null);
 if(!old)return null;
 const {cycle,at,done,misses,review,complete}=old;
 const custom=prev?.custom??{};
 const pages=Object.fromEntries(Object.entries(prev?.pages??{}).filter(([i,p])=>custom[i]||p.grid));
 return {cycle,at,done,misses,review,complete,pages,custom};
}
const route=id=>'#/equipment/play/extreme/'+id;
const filters={strong:'강조만',focus:'강조·반복',all:'전체 슬라이드'};
const filterOf=id=>id?.startsWith('strong')?'strong':id?.startsWith('focus')?'focus':'all';
export function extremeDeck(units,id){
 const filter=filterOf(id);
 if(filter==='all'){
  return units.filter(u=>id==='all'||u.id===id).flatMap(u=>Array.from({length:u.count},(_,i)=>[u,i+1]));
 }
 // Keep physical PDF numbers in the deck. Navigation and review use positions within it.
 const group=id.slice(filter.length);
 return units.flatMap(u=>{
  if(!(group==='All'||group===String(u.lecture)||(!group&&[11,12].includes(u.lecture))))return [];
  return u.pages.filter(p=>{
   const tag=u.lesson?.entries?.[p]?.tag;
   return tag==='강조'||(filter==='focus'&&tag==='반복');
  }).map(p=>[u,p]);
 });
}
export function extremeStatus(units,id,saved){
 const count=extremeDeck(units,id).length;
 if(!count)return '';
 const r=readProgress(saved,id);
 return !r?count+'쪽':r.complete?'완료':r.review?'복습 '+r.misses.length+'쪽':r.done.length+' / '+count+'쪽';
}
let cache;
function loadMasks(){
 return cache??=fetch('extreme-data.json?v=26').then(r=>{
  if(!r.ok)throw Error('가림 위치를 불러오지 못했습니다.');
  return r.json();
 }).catch(e=>{cache=null;throw e});
}
export function extremeMenu(units,saved,link,selected=saved('extremeFilter','strong')){
 const filter=Object.hasOwn(filters,selected)?selected:'strong';
 const full=filter==='all';
 const row=(id,title)=>{
  const status=extremeStatus(units,id,saved);
  return status?link('<strong>'+esc(title)+'</strong><span>'+status+'</span>',route(id),'slide-link'):'';
 };
 return '<section class="slide-menu extreme-menu"><h2>익스트림 모드</h2>'+
  '<nav class="x-filters" aria-label="익스트림 학습 범위">'+Object.entries(filters).map(([id,label])=>
   '<button type="button" data-filter="'+id+'" aria-pressed="'+(id===filter)+'">'+label+'</button>').join('')+'</nav>'+
  '<p>'+(full?'표지와 사진을 포함한 7~12강 전체를 봅니다.':
   filter==='strong'?'시험 범위에서 ‘강조’ 표시가 있는 쪽만 봅니다.':'시험 범위에서 ‘강조’와 ‘반복’ 표시가 있는 쪽을 함께 봅니다.')+' 한 바퀴 뒤에는 ‘몰라요’를 누른 박스만 다시 나와요.</p>'+
  (full?row('all','모든 슬라이드'):row(filter+'All','8~12강 함께'))+
  '<div>'+(full?'':row(filter,'11·12강 함께'))+units.map(u=>row(full?u.id:filter+u.lecture,u.lecture+'강　'+u.short)).join('')+'</div></section>';
}
export function freshExtreme(cycle=1,custom={}){
 return {cycle,at:0,done:[],misses:[],review:false,complete:false,pages:{},custom};
}
export function moveTo(r,index){
 r.at=index;
}
function emptyPage(grid=false,only=null){
 return {grid,only,marks:{},opened:[],focus:null};
}
export function pageData(r){
 const page=r.pages[r.at]??=emptyPage();
 if(r.review&&page.only===null&&Object.keys(page.marks).length){
  const misses=Object.keys(page.marks).filter(k=>!page.marks[k]).map(Number);
  return r.pages[r.at]=emptyPage(page.grid,misses);
 }
 return page;
}
export function gradeBoxes(r,count,boxCount,known,loop,batch=false){
 if(r.complete)return r;
 const page=pageData(r),targets=page.only??Array.from({length:boxCount},(_,i)=>i);
 if(batch){
  for(const j of targets)if(!(j in page.marks))page.marks[j]=known;
 }else{
  const j=page.focus;
  if(!targets.includes(j)||!page.opened.includes(j))return r;
  page.marks[j]=known;
 }
 page.focus=page.opened.find(j=>!(j in page.marks))??null;
 if(targets.some(j=>!(j in page.marks)))return r;
 const i=r.at;
 const misses=targets.filter(j=>!page.marks[j]);
 if(!r.done.includes(i))r.done.push(i);
 r.misses=r.misses.filter(v=>v!==i);
 if(misses.length)r.misses.push(i);
 page.opened=[];
 if(r.review)r.pages[i]=emptyPage(page.grid,misses);
 if(r.done.length===count)r.review=true;
 if(!r.review){
  const visited=new Set(r.done);
  do{r.at=(r.at+1)%count}while(visited.has(r.at));
 }else if(r.misses.length)r.at=r.misses[0];
 else if(loop)return freshExtreme(r.cycle+1,r.custom);
 else r.complete=true;
 return r;
}
export function gridBoxes(){
 return Array.from({length:40},(_,i)=>[i%8*1250,Math.floor(i/8)*2000,(i%8+1)*1250,(Math.floor(i/8)+1)*2000]);
}
export function extremeStudy({main,units,saved,save,getSource,sourceActions,ready,pdfCanvas,readRoute,redraw,notify}){
 let cleanup;
 const stop=()=>{cleanup?.();cleanup=null};
 function show(id,request){
  stop();
  const single=units.find(u=>u.id===id);
  const filter=filterOf(id),filtered=filter!=='all';
  const one=single&&/^single-\d+$/.test(request)?Number(request.slice(7)):0;
  const isolated=one>=1&&one<=single?.count;
  const deck=isolated?[[single,one]]:extremeDeck(units,id);
  const total=deck.length;
  if(!total){location.hash='#/equipment/quiz';return}
  if(!isolated)save('extremeFilter',filter);
  const group=isolated?id+'/single/'+one:id,key=storeKey(group);
  let r=readProgress(saved,group)||freshExtreme();
  r.custom??={};
  if(single&&Number(request)>0&&Number(request)<=total&&Number.isInteger(Number(request))){
   if(r.complete||r.review&&!r.misses.includes(Number(request)-1)){
    location.hash=route(single.id)+'/single-'+Number(request);
    return;
   }
   moveTo(r,Number(request)-1);
   history.replaceState(null,'',route(id));
   save(key,r);
  }
  const [u,p]=deck[r.at];
  const back='<a class="slide-exit" href="#/equipment/quiz" aria-label="퀴즈 목록">‹ <span>퀴즈</span></a>';
  function restart(){r=freshExtreme(r.cycle+1,r.custom);save(key,r);redraw()}
  if(r.complete){
   main.innerHTML='<div class="shell page slide-done">'+back+'<h1>'+r.cycle+'회차 완료</h1><p>'+total+'쪽 모두 기억했어요.</p><button class="gold">한 바퀴 더</button></div>';
   main.querySelector('button').onclick=restart;return;
  }
  let state=pageData(r);
  const order=r.review?r.misses:deck.map((_,i)=>i);
  const current=order.indexOf(r.at);
  const counter=r.review?'복습 '+r.misses.length+'쪽':(r.at+1)+' / '+total;
  main.innerHTML='<section class="slide-study extreme" aria-label="익스트림 모드">'+
   '<div class="slide-head">'+back+'<span class="slide-title"><b>익스트림'+(filtered?' · '+filters[filter]:'')+'</b> '+u.lecture+'강 <span>'+esc(u.short)+'</span> '+p+'쪽'+(filtered?' <em>'+esc(u.lesson.entries[p].tag)+'</em>':'')+'</span>'+
   '<button type="button" class="x-book" aria-label="슬라이드 선택">'+counter+' ▾</button>'+
   '<button type="button" class="slide-zoom" disabled>확대</button><button class="slide-options" aria-label="학습 설정" aria-expanded="false">•••</button></div>'+
   '<div class="slide-meter"><i style="width:'+((r.done.length-r.misses.length)/total*100)+'%"></i></div>'+
   '<div class="slide-settings" hidden><label><input type="checkbox" class="x-loop" '+(saved('extremeLoop',true)?'checked':'')+'> 다 외우면 다음 회차 자동 시작</label>'+
   '<button class="x-edit" disabled>직접 가리기</button><button class="x-default" hidden>기본 가림막으로 복원</button><button class="x-grid" disabled>전체 격자로 가리기</button><button class="x-bad" disabled>남은 칸 모두 몰라요</button><a href="'+esc(readRoute(u.id,filtered?'scope':'all','all',p))+'">원본과 노트 보기</a><button class="x-reset">처음부터 다시 풀기</button></div>'+
   '<div class="x-jump" hidden><strong>'+(r.review?'다시 볼 슬라이드':'슬라이드 선택')+'</strong><div>'+order.map(i=>'<button data-to="'+i+'" aria-current="'+(i===r.at?'page':'false')+'" class="'+(r.misses.includes(i)?'miss':r.done.includes(i)?'done':'')+'">'+(single?'':deck[i][0].lecture+'강 ')+deck[i][1]+'쪽</button>').join('')+'</div></div>'+
   '<div class="slide-window"><div role="status">슬라이드를 여는 중…</div></div>'+
   '<div class="x-footer"><div class="x-tools"><button class="x-prev" aria-label="이전 쪽" '+(current<=0?'disabled':'')+'>‹</button>'+
   '<span class="x-count" aria-live="polite"></span><button class="x-all" disabled>모두 열기</button><button class="x-hide" disabled>다시 가리기</button><button class="x-draw" hidden>직접 가리기</button>'+
   '<button class="x-next" aria-label="다음 쪽" '+(current===order.length-1?'disabled':'')+'>›</button></div>'+
   '<div class="slide-buttons"><button class="again-slide" disabled>몰라요</button><button class="know-slide" disabled>알아요</button><button class="x-rest" disabled>나머지 알아요</button></div></div></section>';
  const root=main.querySelector('.extreme'),find=s=>root.querySelector(s),area=find('.slide-window'),zoom=find('.slide-zoom'),menu=find('.slide-settings'),jump=find('.x-jump'),all=find('.x-all'),hide=find('.x-hide'),grid=find('.x-grid'),no=find('.again-slide'),yes=find('.know-slide');
  let alive=true,loaded=false,observer,scale=1,page,regions,buttons,targets;
  const rest=find('.x-rest'),bad=find('.x-bad'),edit=find('.x-edit'),restore=find('.x-default'),draw=find('.x-draw');
  let drawing=false;
  const keep=()=>save(key,r);
  function panel(target){
   menu.hidden=target!==menu;jump.hidden=target!==jump;
   find('.slide-options').setAttribute('aria-expanded',String(!menu.hidden));
   if(!jump.hidden)jump.querySelector('[aria-current=page]')?.scrollIntoView({block:'center'});
  }
  find('.slide-options').onclick=()=>panel(menu.hidden?menu:null);
  find('.x-book').onclick=()=>panel(jump.hidden?jump:null);
  find('.x-loop').onchange=e=>save('extremeLoop',e.target.checked);
  find('.x-reset').onclick=()=>{if(confirm('선택한 묶음의 진도를 지우고 처음부터 볼까요?'))restart()};
  function go(i){if(!alive||!order.includes(i))return;moveTo(r,i);keep();redraw()}
  find('.x-prev').onclick=()=>go(order[current-1]);find('.x-next').onclick=()=>go(order[current+1]);
  jump.onclick=e=>{if(e.target.dataset.to!==undefined)go(Number(e.target.dataset.to))};
  function grade(good,batch=false){
   if(!alive||!loaded||drawing)return;
   const before=r.cycle,review=r.review,at=r.at;
   r=gradeBoxes(r,total,buttons.length,good,saved('extremeLoop',true),batch);
   if(!r.complete&&r.at===at&&state===r.pages[at]&&r.review===review&&before===r.cycle){paint();return}
   keep();redraw();
   if(before!==r.cycle)notify('모든 페이지를 외웠어요. '+r.cycle+'회차를 시작합니다.');
   else if(!review&&r.review&&!r.complete)notify('첫 바퀴 완료. 몰라요로 표시한 칸만 다시 가립니다.');
  }
  yes.onclick=()=>grade(true);no.onclick=()=>grade(false);
  rest.onclick=()=>grade(true,true);bad.onclick=()=>grade(false,true);
  function paint(){
   const open=new Set(state.opened),scored=Object.keys(state.marks).length;
   const missed=Object.values(state.marks).filter(v=>!v).length;
   for(const i of targets){
    const b=buttons[i],seen=open.has(i),mark=state.marks[i];
    b.className='x-patch'+(seen?' opened':'')+(i===state.focus?' selected':'')+(mark===true?' right':mark===false?' wrong':'');
    b.setAttribute('aria-label',(i+1)+'번째 칸 '+(seen?'선택':'열기')+(mark===true?' · 알아요':mark===false?' · 몰라요':''));
   }
   const finished=scored===targets.length;
   const plain=!targets.length;
   find('.x-count').textContent=plain?'원본 보기':scored+' / '+targets.length+'칸　몰라요 '+missed;
   all.hidden=hide.hidden=no.hidden=yes.hidden=plain;
   draw.hidden=!plain||r.review;
   all.disabled=open.size===targets.length;hide.disabled=!open.size;
   no.disabled=yes.disabled=state.focus===null;
   bad.disabled=finished;
   rest.disabled=finished&&!plain;
   rest.textContent=plain?'확인하고 넘기기':scored?'나머지 알아요':'모두 알아요';
   keep();
  }
  function build(){
   const boxes=state.grid?gridBoxes():r.custom[r.at]??regions;
   targets=state.only??boxes.map((_,i)=>i);
   if(r.review)state.only=targets;
   const active=new Set(targets);
   grid.textContent=state.grid?'기본 가림막으로 돌아가기':'전체 격자로 가리기';
   edit.hidden=grid.hidden=r.review;
   restore.hidden=r.review||!r.custom[r.at];
   buttons?.forEach(b=>b?.remove());
   buttons=boxes.map(([x,y,right,bottom],i)=>{
    if(!active.has(i))return null;
    const b=document.createElement('button');b.type='button';b.className='x-patch';b.dataset.number=i+1;
    b.setAttribute('aria-label',(i+1)+'번째 가림막 열기');
    b.style.cssText='left:'+x/100+'%;top:'+y/100+'%;width:'+(right-x)/100+'%;height:'+(bottom-y)/100+'%';
    b.onclick=e=>{
     if(!menu.hidden||!jump.hidden){panel(null);return}
     if(!state.opened.includes(i))state.opened.push(i);
     state.focus=i;paint();
    };
    page.append(b);return b;
   });
   paint();
  }
  all.onclick=()=>{state.opened=[...targets];state.focus=targets.find(i=>!(i in state.marks))??null;paint()};
  hide.onclick=()=>{state.opened=[];state.focus=null;paint()};
  function replaceBoxes(boxes){
   if(boxes)r.custom[r.at]=boxes;
   else delete r.custom[r.at];
   r.done=r.done.filter(i=>i!==r.at);r.misses=r.misses.filter(i=>i!==r.at);
   state=r.pages[r.at]=emptyPage();panel(null);build();
  }
  restore.onclick=()=>{if(confirm('이쪽의 직접 그린 칸과 체크를 지우고 기본 가림막으로 돌아갈까요?'))replaceBoxes(null)};
  // Draw on a separate layer so cancelling leaves both masks and ratings intact.
  let cancelDraw;
  draw.onclick=edit.onclick=()=>{
   if(drawing||r.review||!loaded)return;
   drawing=true;panel(null);root.classList.add('editing');
   const layer=document.createElement('div'),bar=document.createElement('div'),boxes=[];
   layer.className='x-layer';page.append(layer);
   bar.className='x-editbar';
   bar.innerHTML='<span>가릴 곳을 드래그하세요</span><button disabled>실행 취소</button><button>취소</button><button disabled>저장</button>';
   root.append(bar);
   const [undo,cancel,apply]=bar.querySelectorAll('button');
   const sync=()=>{
    undo.disabled=apply.disabled=!boxes.length;
    bar.firstChild.textContent=boxes.length?boxes.length+'칸 선택':'가릴 곳을 드래그하세요';
   };
   cancelDraw=()=>{layer.remove();bar.remove();root.classList.remove('editing');drawing=false};
   cancel.onclick=cancelDraw;
   undo.onclick=()=>{boxes.pop();layer.lastChild?.remove();sync()};
   apply.onclick=()=>{
    if(Object.keys(state.marks).length&&!confirm('새 가림막을 저장하면 이쪽의 체크가 지워집니다. 저장할까요?'))return;
    cancelDraw();replaceBoxes(boxes);
   };
   let start,preview,pointer;
   function point(e){
    const b=layer.getBoundingClientRect();
    return [(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height].map(v=>Math.round(Math.max(0,Math.min(1,v))*10000));
   }
   function resize(e){
    const [x,y]=point(e),[l,t]=start;
    const box=[Math.min(x,l),Math.min(y,t),Math.max(x,l),Math.max(y,t)];
    preview.style.cssText='left:'+box[0]/100+'%;top:'+box[1]/100+'%;width:'+Math.abs(x-l)/100+'%;height:'+Math.abs(y-t)/100+'%';
    return box;
   }
   layer.onpointerdown=e=>{
    if(pointer!=null||e.button!==0)return;
    layer.setPointerCapture(pointer=e.pointerId);start=point(e);
    preview=document.createElement('i');layer.append(preview);resize(e);
   };
   layer.onpointermove=e=>{if(e.pointerId===pointer)resize(e)};
   layer.onpointercancel=e=>{if(e.pointerId===pointer){preview.remove();pointer=null}};
   layer.onpointerup=e=>{
    if(e.pointerId!==pointer)return;
    const q=resize(e),[l,t,x,y]=q;pointer=null;
    if(x-l<300||y-t<180||boxes.some(([a,b,c,d])=>a<x&&c>l&&b<y&&d>t)){
     preview.remove();notify('다른 칸과 겹치지 않게 조금 더 크게 그려 주세요.');return;
    }
    boxes.push(q);sync();
   };
  };
  grid.onclick=()=>{
   if(r.review)return;
   if(Object.keys(state.marks).length&&!confirm('가림 방식을 바꾸면 이 쪽의 체크만 지워집니다. 바꿀까요?'))return;
   r.done=r.done.filter(i=>i!==r.at);r.misses=r.misses.filter(i=>i!==r.at);
   state=r.pages[r.at]=emptyPage(!state.grid);panel(null);build();
  };
  area.onclick=()=>panel(null);
  function keys(e){
   if(!alive||e.altKey||e.metaKey||e.ctrlKey||e.repeat)return;
   if(drawing){if(e.key==='Escape')cancelDraw();return}
   if(e.key==='Escape'){panel(null);return}
   if(!menu.hidden||!jump.hidden||!loaded)return;
   if(e.code==='Space'&&e.target===document.body){e.preventDefault();(all.disabled?hide:all).click()}
   if(e.key==='ArrowRight')go(order[current+1]);
   if(e.key==='ArrowLeft')go(order[current-1]);
   if(e.key==='1'||e.key==='2')grade(e.key==='2');
  }
  window.addEventListener('keydown',keys);
  cleanup=()=>{alive=false;observer?.disconnect();window.removeEventListener('keydown',keys)};
  async function render(){
   const [src,masks]=await Promise.all([getSource(u),loadMasks()]);
   if(!alive)return;
   const cv=document.createElement('canvas');
   await pdfCanvas(src.pdf,p,cv,2500);if(!alive)return;
   regions=masks[u.id][p-1].flat();
   page=document.createElement('div');page.className='slide-page x-page';page.append(cv);
   function layout(){
    const w=scale*Math.min(area.clientWidth,area.clientHeight*cv.width/cv.height);
    page.style.width=w+'px';page.style.height=w*cv.height/cv.width+'px';
   }
   build();area.replaceChildren(page);layout();
   observer=new ResizeObserver(layout);observer.observe(area);
   zoom.onclick=()=>{
    scale=scale===1?2:scale===2?3:1;
    zoom.textContent=scale===1?'확대':scale===2?'3배':'맞춤';layout();
    const first=buttons[state.focus]||buttons.find(b=>b&&!b.classList.contains('opened'));
    if(scale===1||!first)area.scrollTo(0,0);
    else area.scrollTo(first.offsetLeft+first.offsetWidth/2-area.clientWidth/2,first.offsetTop+first.offsetHeight/2-area.clientHeight/2);
   };
   loaded=true;zoom.disabled=edit.disabled=grid.disabled=false;
  }
  render().catch(err=>{
   if(!alive)return;
   area.innerHTML='<div class="slide-missing"><p>'+esc(err.message)+'</p>'+sourceActions(u)+'<button class="x-retry">다시 열기</button><a href="#/equipment/all">여러 강의 PDF 연결</a></div>';
   find('.x-retry').onclick=redraw;ready();
  });
 }
 return {show,stop};
}
