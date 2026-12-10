// Keep the legacy card and mask keys so saved mock exams, personal cards and mistakes remain usable.
export function buildBank({units,terms,supplement,extras},kind,id='all',topic='all'){
 const out=[];const collect=(u,type,items,offset=0)=>items.forEach((q,i)=>out.push({...q,key:u+'/'+type+'/'+(q.id&&type==='term'?q.id:i+offset),uid:u,type:type==='mask'?'mask':'card'}));
 for(const u of units){if(id!=='all'&&id!==u.id)continue;const own=extras[u.id]||{};
  if(kind==='mask'){collect(u.id,'mask',[...u.masks,...(own.masks||[])]);continue}
  if(kind==='exam'){if(!u.local)collect(u.id,'card',u.cards);continue}
  if(!u.local)collect(u.id,'term',(terms[u.id]||[]).filter(q=>topic==='all'||String(q.topic)===String(topic)));
  if(topic==='all'){if(u.local)collect(u.id,'card',u.cards);collect(u.id,'card',own.cards||[],u.cards.length)}
 }
 if((id==='all'||id==='gly')&&topic==='all'){if(kind==='exam')collect('gly','card',supplement.cards);else if(kind==='cards')collect('gly','term',terms.gly||[])}
 return out
}
export const sessionId=(kind,sel,topic='all')=>kind==='learn'?'mixed.v1/'+sel+'/'+topic:kind==='cards'?'terms.v1/'+sel+'/'+topic:kind+'/'+sel;

