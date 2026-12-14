// The transcript anchors refer to paragraphs, not individual seconds.
export function parseLecture(text){
 const paragraphs=[],chapters=[];
 for(const raw of text.split(/\r?\n/)){
  const line=raw.trim();
  if(!line||line==='---')continue;
  if(line.startsWith('#')){
   const match=line.match(/^##\s+\[([\d:]+)\]\s*(.*)$/);
   if(match)chapters.push({start:paragraphs.length,time:match[1],title:match[2].replace(/^\d+\.\s*/,'')});
   continue;
  }
  paragraphs.push(line);
 }
 return {paragraphs,chapters};
}
export function transcriptSlice(unit,entry,paragraphs){
 if(!entry||!Number.isInteger(entry.from)||!paragraphs)return [];
 return paragraphs.slice(entry.from,entry.to);
}
export async function textHash(paragraphs){
 const data=new TextEncoder().encode(paragraphs.join('\n'));
 const hash=await crypto.subtle.digest('SHA-256',data);
 return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
}
