import {buildPriorities,priorityMenu} from './body-priority.mjs?v=34';
import {esc} from './core.mjs';
import {createQuestionPlayer} from './question-player.mjs?v=28';
import {slideStudy} from './slide-study.mjs?v=30';
import {lectureWeeks,lectureFocus} from './body-lecture.mjs?v=31';
import {updateInitialDeck} from './practice.mjs?v=10';
import {focusIds,examIds,distractors,masks,explanations,textOnly} from './body-focus.mjs?v=28';

const captions={
 lecture10:'침샘과 신경총 · 위와 십이지장 · 간과 담즙 · 췌장',
 lecture12:'사구체 여과장벽 · RAAS · 헨레고리 · ADH와 알도스테론',
 lecture11:'칼슘 통로와 수축 효소 · 영양소 흡수 · 라이페이즈',
 lecture13:'정자 형성 · 전립선 구역 · 배란과 난소 호르몬',
 lecture14:'뇌하수체 앞엽과 뒤엽 · 조직 사진 · 혈당 조절',
 lecture:'10~14주차 첨부 강의록에서 선별',
 w10:'침샘과 신경 · 위와 십이지장 · 담즙 · 간과 췌장',
 w11:'평활근 수축 · 당의 종류 · 영양소 흡수와 지방 분해',
 w12:'네프론 · 사구체 · 소변 이동 · 나트륨과 물의 재흡수',
 w13:'생식세포 · 전립선 · 배란과 난소 호르몬 · 자궁',
 w14:'분비 조절 · 뇌하수체 · 갑상샘과 부갑상샘 · 부신 · 당뇨병',
 w15:'뇌척수액의 이동과 물 통로'
};
const extraAnswers={
 '뇌 간질액':['간질액','뇌 조직 사이액','조직간액'],
 '제1형 당뇨병':['1형','제1형','type 1','T1DM'],
 '제2형 당뇨병':['2형','제2형','type 2','T2DM'],
 '간췌팽대괄약근':['오디 조임근','Oddi 괄약근','sphincter of Oddi'],
 '나트륨–포도당 공동수송':['Na+ 포도당 공동수송','소듐 포도당 공동수송','나트륨 포도당 공동수송'],
 '칼슘이온':['칼슘','Ca++','Ca2+'],
 '제1극체':['1극체','첫째 극체']
};
function aliases(t){
 const names=[t.a,...(t.alt||'').split(/,(?!\d)|\s+\/\s+/),...(extraAnswers[t.a]||[])];
 return [...new Set(names.map(s=>s.trim().replace(/[–—]/g,'-')).filter(Boolean))];
}
// Crop only quiz illustrations. Keep the full page in slide study and use the
// same page-relative masks so the reader, question and answer remain aligned.
function quizCrop(unit,page){
 const [x,y,w,h]=({
  w10:{7:[32,110,459,194],26:[47,40,420,282],53:[36,45,451,244],56:[16,63,477,227],72:[47,114,435,186]},
  w12:{21:[51,40,409,282],32:[37,62,458,232],69:[28,65,456,238]},
  w13:{11:[50,40,180,163],23:[145,42,306,276],44:[260,43,239,273]},
  w14:{12:[100,89,344,206],22:[282,112,154,153],26:[108,99,330,212],29:[128,67,273,256],32:[106,98,333,211]}
 })[unit]?.[page]||[0,34,512,294];
 return {x:x/512,y:y/362,w:w/512,h:h/362};
}
export function buildBodyBanks({course,termDecks,teaching}){
 const units=course.units.map(u=>({...u,lecture:u.week}));
 const questions=new Map(),deck=[],lecture=[];
 // Preserve the original diagram drills for named exam structures outside the lecture shortlist.
 const focused=new Set([...focusIds,
  'd7d5319b8e97','a219ac525f81','3886dbd177e1','7495bb7ac971','a4e3daed4252','2d973712534e','b4a51895ac1f','e9ba3bb648c0',
  'c974f08ba50f','fe4e8787508d','edc0bbd51223','22881d7e036d','1d6fb89897a2','64fd14658d97','989ce191c66f',
  'b213f9de8b75','04fd62d2ffa2','6c8d050a6c69','5c5e83be3acb','84f4e035f83d','401ef0fb0cc8','89b671f917ea',
  'c6f8fbcf7d95','abdc23bf7e97','c3348f997771','7b887a1449f9','28887b269739'
 ]);
 for(const unit of units){
  const terms=termDecks[unit.id==='w15'?'gly':unit.id]||[];
  for(const t of terms){
   const {id,page,a,alt}=t;
   const prompt=t.sourceUrl&&a==='이행대'?'양성전립선비대증이 주로 발생하는 전립선 구역은?':t.q;
   const visual=textOnly.has(id)?null:teaching.visuals[unit.id]?.[id];
   const options=distractors[id]?[a,...distractors[id]]:undefined;
   const why=[alt,explanations[id],t.note].filter(Boolean).join(' · ');
   questions.set(id,{id,unit,q:prompt,a,aliases:aliases(t),page,topic:t.topic,options,why,visual,
    kind:visual&&!options?'identify':undefined});
   if(masks[id]&&(['w10','w12','w15'].includes(unit.id)||focused.has(id)))deck.push({key:id,unit:unit.id,page,prompt,answer:a+(alt?' · '+alt:''),boxes:masks[id],
    image:undefined});
  }
  const items=lectureFocus[unit.id]||[];
  for(const item of [...items].sort((a,b)=>Number(b.tag==='교수님 강조')-Number(a.tag==='교수님 강조'))){
   const {id,tag,refs,areas}=item;
   const q=item.answer?{id,unit,page:item.page,topic:item.topic,a:item.answer,
    aliases:[item.answer],options:item.options.length?[item.answer,...item.options]:undefined}:questions.get(id);
   if(q.unit!==unit||![q.page,...refs].every(p=>unit.pages.includes(p)))throw Error('강의록 범위 확인 필요 '+id);
   const entry=unit.lesson?.entries[q.page];
   const stamp=entry?.time?.split('–')[0];
   q.q=item.prompt||q.q;
   q.aliases=[...new Set([q.a,...q.aliases,...item.aliases])];
   q.tag=tag;
   if(item.list)q.list=item.list;
   q.extraPages=refs;
   const short=q.aliases.find(a=>/^[A-Z][A-Za-z]{0,4}$/.test(a)&&a!==q.a);
   const answer=short?q.a+' ('+short+')':q.a;
   if(entry){
    const related=refs.find(p=>unit.lesson.entries[p].tag==='강조');
    const source=entry.passages?.length?'강의록 구간 '+entry.passages[0].anchor+(unit.lesson.video?' · 영상 '+stamp:''):stamp+' 강의 필기';
    q.why=(short?short+' · ':'')+source+'  '+entry.note;
    if(id==='f4ae66f2763b')q.why+=' 약어도 채점에 인정하지만 전체 명칭을 정확히 쓰는 연습을 권합니다.';
    if(related&&entry.tag!=='강조')q.why+='  '+related+'쪽  '+unit.lesson.entries[related].note;
   }else q.why||='원본 슬라이드에서 확인하세요.';
   questions.set(id,q);
   lecture.push(q);
   const boxes=areas.length?areas.map(([x,y,r,b])=>[x/512,y/362,(r-x)/512,(b-y)/362]):masks[id];
   if(!boxes)continue;
   const card={key:id,unit:unit.id,page:q.page,prompt:q.q,answer,boxes,tag,stamp};
   const existing=deck.find(c=>c.key===id);
   if(existing)Object.assign(existing,card);
   else deck.push(card);
   // Use the same masked original in the quiz when a question refers to a figure.
   if(areas.length&&(q.visual||item.list||['f4ae66f2763b','renal-loop','renal-counter','renal-filter','renal-enac','dig-plexus','dig-sphincter','dig-stomach'].includes(id)||/그림|사진|곡선|화살표|위에서부터/.test(q.q)||['gonad-target','gut-kinase','gut-gradient','endo-medulla'].includes(id))){
    q.visual={page:q.page,crop:quizCrop(unit.id,q.page),boxes:boxes.map(([x,y,w,h])=>({x,y,w,h}))};
    q.kind=q.options?undefined:'identify';
   }
  }
 }
 deck.sort((a,b)=>a.unit.localeCompare(b.unit)||a.page-b.page);
 const priority=new Set(lecture.map(q=>q.id));
 const focus=[...lecture,...focusIds.filter(id=>!priority.has(id)).map(id=>questions.get(id))];
 const recall=examIds.map(id=>questions.get(id)).filter(q=>!q.options).map(q=>({...q,visual:null,kind:undefined}));
 const priorityData=buildPriorities({course,questions,deck,teaching});
 const pool=id=>priorityData.pool(id)??(id==='recall'?recall:id==='all'?focus:id==='lecture'?lecture:
  id.startsWith('lecture')?lecture.filter(q=>id==='lecture'+q.unit.week):focus.filter(q=>q.unit.id===id));
 const order=new Map(lecture.map((q,i)=>[q.id,i]));
 const selectDeck=id=>priorityData.slides(id)??deck.filter(c=>id==='all'||c.unit===id||c.tag&&(id==='lecture'||id==='lecture'+c.unit.slice(1)))
  .sort((a,b)=>(order.get(a.key)??lecture.length)-(order.get(b.key)??lecture.length));
 return {units,deck,selectDeck,pool,questions,priorityData,examKeys:examIds};
}

const roundsKey=(mode,id)=>'body/'+mode+'/'+id;
const learnRoute=(mode,id)=>'#/body/play/'+mode+'/'+id;
export function createBodyQuiz(config){
 const {saved,heading,link}=config;
 const banks=buildBodyBanks(config);
 const {units,deck,selectDeck,pool,questions,examKeys,priorityData}=banks;
 const slides=slideStudy({...config,units,deck:[...deck,...priorityData.cards],selectDeck,section:'body'});
 const recall=pool('recall');
 const practiceTitle=id=>priorityData.title(id)??(id.startsWith('lecture')?'강의록 집중 퀴즈':id==='recall'?'설명 보고 개념 맞히기':id==='mistakes'?'모의시험 오답':'우리몸의이해 퀴즈');
 const player=createQuestionPlayer({...config,examKeys,questions,pool,eligibleExam:new Set(examKeys),
  roundsKey,learnRoute,quizRoute:'#/body/quiz',practiceTitle});
 function status(mode,id,n,suffix){
  const r=saved(roundsKey(mode,id),null);
  if(!r)return n+suffix;
  const keys=mode==='slides'?selectDeck(id).map(c=>c.key):pool(id).map(q=>q.id);
  updateInitialDeck(r,keys,true);
  if(r.at<r.keys.length)return (r.at+1)+' / '+n+suffix;
  return r.retry?.length?'복습 '+r.retry.length+suffix:'완료';
 }
 function row(id,label){
  const action=(mode,name,count,suffix)=>link('<strong>'+name+'</strong><small>'+status(mode,id,count,suffix)+'</small>',learnRoute(mode,id),'focus-start');
  return '<div class="focus-line body-focus"><b>'+label+'<small>'+esc(captions[id]||'10–15주차 전체')+'</small></b>'+
   action('slides','슬라이드 외우기',selectDeck(id).length,'장')+
   action('learn','퀴즈',pool(id).length,'문항')+'</div>';
 }
 function menu(){
  const exam=saved(roundsKey('exam','all'),null);
  const wrong=saved(roundsKey('learn','mistakes'),null);
  const resume=wrong&&(wrong.at<wrong.keys.length||wrong.retry?.length);
  return heading('','우리몸의이해 퀴즈','')+priorityMenu(priorityData,status)+
   '<section class="voice-menu"><h2>강의록 집중 학습</h2><p>첨부한 다섯 강의록에서 기말 범위에 해당하는 강조점과 핵심 그림을 골랐어요. 한 바퀴를 마치면 놓친 문제만 다시 나옵니다.</p>'+
   units.filter(u=>lectureWeeks.includes(u.id)).map(u=>row('lecture'+u.week,u.week+'주차 <span>'+esc(u.short)+'</span>')).join('')+row('lecture','다섯 강의 함께')+'</section>'+
   '<section class="voice-menu"><h2>교수님이 짚은 기말 범위</h2><p>슬라이드에서 가린 부분을 떠올리거나 퀴즈로 풀어 보세요. 한 바퀴를 마치면 틀린 문제만 다시 나옵니다.</p>'+
   units.map(u=>row(u.id,u.week+'주차 <span>'+esc(u.short)+'</span>')).join('')+row('all','전 단원 함께')+'</section>'+
   '<section class="termsetup"><h2>설명 보고 개념 맞히기</h2><p>모의시험의 단답형 40문항을 그림과 선택지 없이 풉니다. 강의에 나온 약어와 영문 명칭도 쓸 수 있어요.</p>'+
   link('단답형 연습 · '+status('learn','recall',recall.length,'문항'),learnRoute('learn','recall'),'action gold')+'</section>'+
   '<section class="termsetup"><h2>52문항 모의시험</h2><p>단답형 40문항과 5지선다 12문항을 섞었습니다. 글리파틱은 2문항입니다.</p><div class="actions">'+
   link(!exam?'모의시험 열기':exam.finished?'결과와 해설 보기':'모의시험 이어 풀기',learnRoute('exam','all'))+
   (resume?link('오답 복습 이어서',learnRoute('learn','mistakes')):'')+'</div></section>';
 }
 return {menu,stop(){slides.stop();player.stop()},show(kind,id='all'){
  if(kind==='exam')return player.exam();
  if(kind==='slides'&&selectDeck(id).length)return slides.show(id);
  if(kind==='learn'&&(pool(id).length||id==='mistakes'&&saved(roundsKey('learn',id),null)))return player.learn(id);
  location.hash='#/body/quiz';
 }};
}
