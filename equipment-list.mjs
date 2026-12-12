import {esc, norm} from './core.mjs';

export function listResult(spec, entries){
 const values=Array.isArray(entries)?entries.slice(0,spec.count):[];
 const used=new Set();
 const checks=values.map(value=>{
  const key=norm(String(value??'').trim());
  if(!key)return 'blank';
  const index=spec.items.findIndex(item=>[item.answer,...(item.aliases||[])].some(alias=>norm(alias)===key));
  if(index===-1)return 'incorrect';
  if(used.has(index))return 'duplicate';
  used.add(index);
  return 'correct';
 });
 return {checks,correct:used.size,total:spec.count,all:used.size===spec.count};
}

export function listInputs(spec, entry){
 const values=Array.isArray(entry)?entry:[];
 return Array.from({length:spec.count},(_,index)=>'<label class="field"><span>답 '+(index+1)+
  '</span><input data-list-answer type="text" name="answer" autocomplete="off" value="'+esc(values[index]||'')+'"></label>').join('');
}
