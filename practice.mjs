// Finish the initial deck first, then move still-missed items to the back of the review queue.
export function prepareRound(r){
 r.wrong=[...new Set(r.wrong||[])];
 if(!Array.isArray(r.retry)){
  r.turn=r.at||0;
  r.retry=r.wrong.map(key=>({key}));
  r.firstMiss=[...r.wrong];
 }
 r.turn??=r.at||0;
 r.firstMiss??=[];
 if(!r.fullPassFirst){
  // Older saves can be paused mid-answer on an early retry. The new active card will be different.
  if(r.kind!=='exam'&&r.at<r.keys.length&&r.retry.some(item=>item.due<=r.turn))resetAnswer(r);
  r.retry=r.retry.map(({key})=>({key}));
  r.fullPassFirst=true;
 }
 return r;
}
export function currentItem(r){
 prepareRound(r);
 if(r.at<r.keys.length)return {key:r.keys[r.at],again:false};
 return r.retry.length?{key:r.retry[0].key,again:true}:null;
}
function resetAnswer(r){r.revealed=false;r.mark=null;r.entry='';r.answers=null}
export function recordAttempt(r,good){
 const active=currentItem(r);if(!active)return;
 if(active.again)r.retry.shift();
 else r.at++;
 r.turn++;
 if(!good){
  if(!r.wrong.includes(active.key))r.wrong.push(active.key);
  if(!active.again&&!r.firstMiss.includes(active.key))r.firstMiss.push(active.key);
  r.retry.push({key:active.key});
 }
 resetAnswer(r);
}

export function extendInitialDeck(round, keys){
 prepareRound(round);
 const seen=new Set(round.keys);
 const additional=keys.filter(key=>!seen.has(key));
 if(additional.length&&round.at===round.keys.length)resetAnswer(round);
 round.keys.push(...additional);
 return round;
}
export function updateInitialDeck(round, keys, prioritizeNew=false){
 const before=currentItem(round)?.key;
 const allowed=new Set(keys);
 const known=new Set(round.keys);
 const previous=round.keys.slice(0,round.at);
 round.keys=round.keys.filter(key=>allowed.has(key));
 round.at=previous.filter(key=>allowed.has(key)).length;
 round.firstMiss=round.firstMiss.filter(key=>allowed.has(key));
 round.wrong=round.wrong.filter(key=>allowed.has(key));
 round.retry=round.retry.filter(item=>allowed.has(item.key));
 extendInitialDeck(round,keys);
 if(prioritizeNew&&keys.some(key=>!known.has(key))){
  const finished=round.keys.slice(0,round.at);
  const pending=round.keys.slice(round.at);
  const first=pending[0];
  const hasDraft=round.mark!==null&&round.mark!==undefined
   ||(Array.isArray(round.entry)?round.entry.some(Boolean):!!round.entry);
  const keepFirst=hasDraft&&first===before&&known.has(first);
  if(keepFirst)finished.push(pending.shift());
  round.keys=[...finished,...pending.filter(key=>!known.has(key)),...pending.filter(key=>known.has(key))];
 }
 if(before!==currentItem(round)?.key)resetAnswer(round);
 return round;
}
export function termAndPictureBank(terms,masks,units,topic='all',assignments={}){
 const groups=new Map(),result=[];const key=(u,t)=>u+'|'+t;const group=(u,t)=>{let k=key(u,t);if(!groups.has(k))groups.set(k,{terms:[],pics:[]});return groups.get(k)};
 for(const item of terms)group(item.uid,item.topic??-1).terms.push(item);
 for(const q of masks){let u=units.find(u=>u.id===q.uid),i=Number(q.key.split('/').at(-1)),t=assignments[q.uid]?.[i];if(!Number.isInteger(t))t=u?.topics?.findIndex(z=>z.pages.includes(q.page))??-1;
 if(topic!=='all'&&String(t)!==String(topic))continue;group(q.uid,t).pics.push({...q,topic:t})}
 for(const {terms:a,pics:b} of groups.values()){
  let j=0;const stride=Math.max(1,Math.floor((a.length-2)/Math.max(1,b.length)));
  for(let i=0;i<a.length;i++){result.push(a[i]);if(j<b.length&&(i===Math.min(1,a.length-1)||i>1&&(i-1)%stride===0))result.push(b[j++])}
  result.push(...b.slice(j))
 }
 return result
}
export function adoptTermProgress(fresh,old){
 if(!old||old.kind!=='cards'||old.subset||!Array.isArray(old.keys))return fresh;
 const valid=new Set(fresh.keys),past=[...new Set(old.keys.slice(0,old.at).filter(k=>valid.has(k)))],used=new Set(past);fresh.keys=[...past,...fresh.keys.filter(k=>!used.has(k))];fresh.at=past.length;
 prepareRound(old);fresh.turn=old.turn;fresh.firstMiss=old.firstMiss.filter(k=>used.has(k));fresh.retry=old.retry.filter(x=>used.has(x.key));fresh.wrong=old.wrong.filter(k=>used.has(k));return fresh
}
export function answerForms(...values){return [...new Set(values.filter(v=>typeof v==='string').flatMap(v=>[v,...v.split(/[,/·;()（）]/u)]).map(v=>v.trim()).filter(Boolean))]}

