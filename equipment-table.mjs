import {esc, norm} from './core.mjs';

function cellAccepts(cell, value){
 const entered=String(value??'').trim();
 return !!entered&&[cell.answer,...(cell.aliases||[])].some(answer=>norm(answer)===norm(entered));
}

export function tableResult(table, entry=[]){
 const answers=Array.isArray(entry)?entry:[];
 const checked=table.rows.flatMap(row=>row.cells).map((cell,index)=>cellAccepts(cell,answers[index]));
 const correct=checked.filter(Boolean).length;
 return {checked,correct,total:checked.length,all:checked.length>0&&correct===checked.length};
}

export function readTableEntry(form){
 return [...form.querySelectorAll('input[data-table-cell]')].map(field=>field.value.trim());
}

export function renderTable(table, entry=[], reveal=false){
 const answers=Array.isArray(entry)?entry:[];
 const {checked}=tableResult(table,answers);
 const head='<thead><tr><th scope="col">'+esc(table.rowHead||'항목')+'</th>'+
  table.columns.map(column=>'<th scope="col">'+esc(column)+'</th>').join('')+'</tr></thead>';
 let index=0;
 const rows=table.rows.map(row=>'<tr><th scope="row">'+esc(row.label)+'</th>'+
  row.cells.map((cell,column)=>{
   const i=index++,value=answers[i]||'';
   if(reveal)return '<td class="'+(checked[i]?'cell-correct':'cell-missed')+'"><span class="cell-status">'+(checked[i]?'맞음':'다시 보기')+'</span>'+
    '<strong>'+esc(cell.answer)+'</strong>'+(value?'<small>내 답 '+esc(value)+'</small>':'')+'</td>';
   return '<td><input data-table-cell="'+i+'" autocomplete="off" type="text" aria-label="'+
    esc(row.label+' / '+table.columns[column])+'" value="'+esc(value)+'"></td>';
  }).join('')+'</tr>').join('');
 return '<div class="eq-table-wrap"><table class="eq-table">'+head+'<tbody>'+rows+'</tbody></table></div>';
}
