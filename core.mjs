export function pagesFrom(text,max){
 if(!Number.isSafeInteger(max)||max<1)throw Error('원본의 페이지 수를 확인할 수 없습니다.');
 let s=text.normalize('NFKC').trim();if(!s||s==='전체')return Array.from({length:max},(_,i)=>i+1);
 s=s.replace(/(\d)\s*(?:쪽|페이지)?\s*부터\s*/g,'$1-').replace(/까지/g,'').replace(/[~〜–—]/g,'-').replace(/p(?:age)?s?\.?\s*(?=\d)/gi,'').replace(/(?:쪽|페이지)/g,'').replace(/(\d)\s*-\s*(\d)/g,'$1-$2');
 const vals=new Set();for(let item of s.split(/[\s,，、;·]+/).filter(Boolean)){let m=/^(\d+)(?:-(\d+))?$/.exec(item);if(!m)throw Error('범위는 3, 7–9처럼 PDF 쪽번호로 적어 주세요.');let a=+m[1],b=+(m[2]||m[1]);if(a<1||a>b||b>max)throw Error('범위를 확인해 주세요. 이 원본은 1~'+max+'쪽입니다.');for(let n=a;n<=b;n++)vals.add(n)}
 if(!vals.size)throw Error('선택된 쪽이 없습니다.');return [...vals].sort((a,b)=>a-b)
}
export function notesPages(s,max){let lines=s.normalize('NFKC').split('\n'),found=[];for(const line of lines){let pattern=/(?:\bp(?:ages?)?\.?\s*|\bpp\.\s*)(\d+(?:\s*[-~–—]\s*\d+)?(?:\s*,\s*\d+(?:\s*[-~–—]\s*\d+)?)*)|(\d+(?:\s*[-~–—]\s*\d+)?(?:\s*,\s*\d+(?:\s*[-~–—]\s*\d+)?)*)\s*(?:쪽|페이지)/gi;for(let m of line.matchAll(pattern))found.push(...pagesFrom(m[1]||m[2],max));}if(!found.length)throw Error('메모에서 쪽번호를 찾지 못했습니다. 3쪽 또는 p.7–9처럼 표기해 주세요.');return [...new Set(found)].sort((a,b)=>a-b)}
export function compact(p){let out=[];for(let i=0;i<p.length;i++){let a=p[i],b=a;while(i+1<p.length&&p[i+1]===b+1)b=p[++i];out.push(a===b?String(a):a+'–'+b)}return out.join(', ')}
export const norm=s=>String(s).normalize('NFKC').toLowerCase().replace(/[\s.,·_\-()（）]/g,'');
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function validMask(m){return m&&[m.x,m.y,m.w,m.h].every(Number.isFinite)&&m.x>=0&&m.y>=0&&m.w>0&&m.h>0&&m.x+m.w<=1.001&&m.y+m.h<=1.001&&typeof m.answer==='string'&&!!m.answer.trim()}
export function validateUnit(u,count){if(!u||typeof u.name!=='string'||!u.name.trim()||typeof u.filename!=='string'||!Array.isArray(u.pages)||!u.pages.length)throw Error('세트에 단원 이름이나 원본 범위가 빠졌습니다.');const p=[...new Set(u.pages)].sort((a,b)=>a-b);if(p.some(v=>!Number.isInteger(v)||v<1||v>count))throw Error(u.name+'의 쪽번호가 원본과 맞지 않습니다.');const cards=u.cards??[],masks=u.masks??[];if(!Array.isArray(cards)||!Array.isArray(masks)||cards.some(c=>!c||!p.includes(c.page)||typeof c.q!=='string'||!c.q.trim()||typeof c.a!=='string'||!c.a.trim())||masks.some(m=>!validMask(m)||!p.includes(m.page)))throw Error(u.name+'의 카드 또는 빈칸을 확인해 주세요.');return {name:u.name,filename:u.filename,pages:p,cards:cards.map(({page,q,a})=>({page,q,a})),masks:masks.map(({page,x,y,w,h,answer})=>({page,x,y,w,h,answer})),note:String(u.note??'')}}
export async function dbOpen(){return new Promise((res,rej)=>{let r=indexedDB.open('muri-exam-library',1);r.onupgradeneeded=()=>{for(let n of ['units','sources','progress'])r.result.createObjectStore(n,{keyPath:'id'})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
export async function get(db,name,id){return new Promise((ok,no)=>{let r=db.transaction(name).objectStore(name)[id===undefined?'getAll':'get'](...(id===undefined?[]:[id]));r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
export async function putBatch(db,groups){return new Promise((ok,no)=>{let t=db.transaction(Object.keys(groups),'readwrite');t.oncomplete=ok;t.onerror=()=>no(t.error);t.onabort=()=>no(t.error||Error('저장 취소'));for(let [k,rows] of Object.entries(groups))for(let row of rows)t.objectStore(k).put(row)})}
export const uid=()=>crypto.randomUUID();

