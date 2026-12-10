import {notesPages} from './core.mjs';
export function noteTerms(notes,p,max){const result=new Set();for(const line of String(notes||'').split(/\r?\n/)){let explicit=[];try{explicit=notesPages(line,max)}catch{}if(explicit.length&&!explicit.includes(p))continue;
 // Quoted phrases are explicit. A page number followed by a colon also accepts comma-separated literal labels.
 const quoted=Array.from(line.matchAll(/["“‘「]([^"”’」]{2,80})["”’」]/g),m=>m[1]);let parts=quoted;
 if(!parts.length&&explicit.length){const i=line.search(/[:：]/);if(i>=0)parts=line.slice(i+1).split(/[,;，]/)}
 for(let s of parts){s=s.normalize('NFKC').trim();if(s.length>=2&&s.length<=80&&/[\p{L}]/u.test(s))result.add(s)}
 }return [...result]}

