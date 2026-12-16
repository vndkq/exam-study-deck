import {extremeStudy,extremeMenu,extremeStatus} from './extreme.mjs?v=27';
import {slideStudy,slideMenu,focusGroups,keysFor,inFocus,focusQuestions} from './slide-study.mjs?v=28';
import {chooser} from './speaker.mjs?v=24';
import {esc, compact} from './core.mjs';
import {createQuestionPlayer} from './question-player.mjs?v=28';

export function createEquipment({main, data, saved, save, wrap, heading, link, readRoute, redraw, sourceActions, ready, renderFigure,getSource,pdfCanvas,notify}){
 const units=data.units;
 const extreme=extremeStudy({main,units,saved,save,readRoute,getSource,sourceActions,ready,redraw,pdfCanvas,notify});
 const slides=slideStudy({main,units,saved,save,readRoute,getSource,sourceActions,ready,redraw,pdfCanvas,notify});
 const priority={voice:3,expanded:2,recall:1};
 const byId=new Map(units.map(unit=>[unit.id,unit]));
 const examKeys=units.flatMap(unit=>unit.questions.map(q=>q.id));
 const examSize=examKeys.length;
 const examMultiple=units.flatMap(unit=>unit.questions).filter(q=>q.options).length;
 const eligibleExam=new Set([...examKeys,...units.flatMap(u=>u.resumeExamIds||[])]);
 const practiceDecks=new Map(units.map(unit=>[
  unit.id,
  [...unit.questions,...(unit.practice||[])].sort((a,b)=>(priority[b.focus]||0)-(priority[a.focus]||0)||a.page-b.page).map(q=>({...q,unit,tag:inFocus('focus',unit.id,q.page)?unit.lesson.entries[q.page].tag:null}))
 ]));
 const deck=[...practiceDecks.values()].flat();
 for(const id of focusGroups.keys())practiceDecks.set(id,focusQuestions(deck,id));
 const archived=units.flatMap(unit=>(unit.legacyExam||[]).map(q=>({...q,unit})));
 const questions=new Map([...archived,...deck].map(q=>[q.id,q]));
 const roundsKey=(mode,id)=>'equipment/'+mode+'/'+id;
 const learnRoute=(mode,id)=>'#/equipment/play/'+mode+'/'+id;
 const pool=id=>id==='all'?deck:practiceDecks.get(id)||[];
 function focusMenu(){
  const action=(id,mode,title,count,suffix)=>{
   const r=saved(roundsKey(mode,id),null);
   const status=!r?count+suffix:r.at<r.keys.length?(r.at+1)+' / '+count:r.retry?.length?'복습 '+r.retry.length+suffix:'완료';
   return link('<strong>'+title+'</strong><small>'+status+'</small>',learnRoute(mode,id),'focus-start');
  };
  const row=(id,label)=>'<div class="focus-line"><b>'+label+'</b>'+
   action(id,'slides','슬라이드 외우기',keysFor(id).length,'장')+
   link('<strong>익스트림</strong><small>'+extremeStatus(units,id,saved)+'</small>',learnRoute('extreme',id),'focus-start')+
   action(id,'learn','퀴즈',pool(id).length,'문항')+'</div>';
  return '<section class="voice-menu"><h2>교수님 강조·반복</h2><p>시험 범위 안에서 수업 중 강조하거나 반복한 부분만 모았어요.</p>'+
   row('focus11','11강 <span>유전자치료</span>')+row('focus12','12강 <span>AI 바이오와 신약</span>')+row('focus','두 강의 함께')+'</section>';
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
   const assigned=unit.lesson.assigned||!voice;
   const scopeName=assigned?'지정 범위':'강조와 반복';
   const keys=unit.lesson.assigned?unit.pages.map(p=>unit.lesson.entries[p]).filter(e=>['강조','반복'].includes(e?.tag)):[];
   const count=Object.values(unit.lesson.entries).filter(e=>e.time).length;
   const pages=unit.pages.length+'쪽';
   return '<section class="equipment-row lecture-row"><div><span class="lecture-no">'+unit.lecture+'강</span><h2>'+esc(unit.short)+'</h2></div>'+
    '<p class="muted">원본 '+unit.count+'쪽 · '+(voice?'녹취 연결 '+count+'쪽 · ':'')+scopeName+' '+pages+'</p>'+
    (keys.length?'<details class="topic block"><summary>지정 범위에서 강조하거나 반복한 부분 '+keys.length+'쪽</summary><div class="focus-pages">'+keys.map(e=>link(e.p+'쪽 '+esc(e.tag),readRoute(unit.id,'scope','all',e.p),'')).join('')+'</div></details>':'')+
    (scope?'<details class="topic block"><summary>주제별 쪽수 보기</summary>'+unit.topics.map((topic,i)=>link(esc(topic.name)+' <small>'+esc(compact(topic.pages))+'쪽</small>',readRoute(unit.id,'scope',i),'')).join('')+'</details>':'')+
    '<div class="actions">'+link(scope?scopeName+' 보기':(voice?'발표자 노트 열기':'강의 열기'),readRoute(unit.id,mode))+
    (voice&&!scope?link(scopeName+' 보기',readRoute(unit.id,'scope')):'')+
    (keys.length?link('강조 슬라이드 외우기',learnRoute('slides','focus'+unit.lecture))+link('강조 퀴즈',learnRoute('learn','focus'+unit.lecture)):'')+
    (extremeStatus(units,'focus'+unit.lecture,saved)?link('강조·반복 익스트림',learnRoute('extreme','focus'+unit.lecture)):'')+
    (assigned?link('이 강의 문제 풀기',learnRoute('learn',unit.id)):'')+'</div>'+sourceActions(unit)+'</section>';
  }).join('');
  const narrated=units.filter(u=>u.lesson.date&&!u.lesson.assigned);
  return (units.some(u=>!u.files?.length)?'<div class="lecture-connect">'+chooser()+'<span>여러 파일을 한 번에 선택할 수 있어요. 이 브라우저에만 저장됩니다.</span></div>':'')+
   (scope?'<h2 class="lecture-heading">강의 중 강조하거나 반복한 내용</h2>'+rowsFor(narrated)+
   '<h2 class="lecture-heading">교수님 지정 시험 범위</h2>'+rowsFor(units.filter(u=>!narrated.includes(u))):rowsFor(units));
 }
 function index(page){
  if(page==='all'||page==='scope'){
   main.innerHTML=wrap(heading('',page==='all'?'단원별 파일 열람':'중요 범위만 열람',page==='scope'?'7·11·12강은 교수님이 지정한 페이지만 열립니다. 11·12강에서 강조하거나 반복한 부분은 빨간 테두리로 표시했습니다.':'슬라이드를 넘기면 해당 쪽의 필기와 전사가 함께 바뀝니다.')+'<div class="filelist">'+rows(page)+'</div>');ready();return;
  }
  if(page==='quiz'){
   const round=saved(roundsKey('exam','all'),null),ongoing=round&&!round.finished&&round.keys.every(id=>eligibleExam.has(id));
   const unitLinks=units.filter(u=>u.questions.length||u.practice?.length).map(unit=>{
    const set=pool(unit.id),visuals=set.filter(q=>q.visual).length,lists=set.filter(q=>q.list).length;
    return '<div>'+link('<span><strong>'+esc(unit.short)+'</strong><span class="desc">'+set.length+'문항 · 나열형 '+lists+'문항 · 그림 '+visuals+'문항</span></span>',
     learnRoute('learn',unit.id),'episode deck-link')+coverage(unit)+'</div>';
   });
   main.innerHTML=wrap(heading('','첨단의료장비 퀴즈','')+
    focusMenu()+'<div class="x-choices">'+extremeMenu(units,saved,link)+'</div>'+slideMenu(units,saved,link)+'<section class="termsetup"><h2>강의별 암기</h2><p>7·11·12강의 지정 시험 범위에서 출제합니다.</p><div class="episodes">'+
    unitLinks.join('')+'</div><div class="after">'+link('전체 '+deck.length+'문항 풀기',learnRoute('learn','all'),'action gold')+'</div></section>'+
    '<section class="termsetup"><h2>60분 모의시험</h2><p>단답형 '+(examSize-examMultiple)+'문항과 5지선다 '+examMultiple+'문항을 풀고, 제출한 뒤 점수와 해설을 확인합니다.</p>'+
    link(ongoing?'모의시험 이어 풀기':'모의시험 열기',learnRoute('exam','all'))+'</section>');
   const choices=main.querySelector('.x-choices');
   choices.onclick=e=>{
    const tab=e.target.closest('button[data-filter]');
    if(!tab||tab.getAttribute('aria-pressed')==='true')return;
    const filter=tab.dataset.filter;
    save('extremeFilter',filter);
    choices.innerHTML=extremeMenu(units,saved,link,filter);
    choices.querySelector('[aria-pressed=true]').focus({preventScroll:true});
   };
   return;
  }
  main.innerHTML='<section class="detail"><div class="detail-cover equipment-cover"><div class="detail-caption"><span>기말고사</span><h1>첨단의료장비</h1><p>7–12강 · 강의자료와 발표자 노트</p></div></div><div class="detail-body"><h2>학습하기</h2><div class="thumbgrid">'+
   [['단원별 파일 열람','강의 6개','all'],['중요 범위만 열람','강의 강조와 지정 범위','scope'],['기말 퀴즈','암기 '+deck.length+'문항','quiz']].map(([name,desc,to])=>link('<img src="art/tech-cover.webp" alt=""><strong>'+name+'</strong><small>'+desc+'</small>','#/equipment/'+to,'episode studytile')).join('')+
   '</div>'+(data.schedule?'<p class="equipment-info">'+esc(data.schedule)+'</p>':'')+'</div></section>';
 }
 const {learn,exam,stop}=createQuestionPlayer({main,saved,save,wrap,heading,link,readRoute,redraw,sourceActions,ready,renderFigure,examKeys,eligibleExam,questions,pool,roundsKey,learnRoute,quizRoute:'#/equipment/quiz',practiceTitle:id=>focusGroups.has(id)?'교수님 강조·반복':'첨단의료장비 연습',duration:3600_000});
 return {
  stop(){stop();slides.stop();extreme.stop()},
  show(page,kind,id,request){if(page==='play'&&kind==='extreme'){extreme.show(id,request);return}if(page==='play'&&kind==='slides'){slides.show(id);return}if(page!=='play'){index(page);return}if(kind==='exam'){exam();return}if(id==='mistakes'&&!saved(roundsKey('learn',id),null)){location.hash='#/equipment/quiz';return}learn(byId.has(id)||focusGroups.has(id)||id==='mistakes'?id:'all')}
 }
}
