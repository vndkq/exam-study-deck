// The uploaded Markdown uses chapter times. Keep the separate video clock intact.
export function attachTranscripts(units,transcripts){
 for(const unit of units){
  const md=transcripts[unit.id];
  if(!md||(!unit.lesson&&!md.entries[1]?.p))continue;
  const lesson=unit.lesson??={entries:md.entries};
  lesson.manuscript=md;
  for(const e of Object.values(lesson.entries)){
   const ids=md.entries[e.p]?.ids||[];
   e.passages=ids.map(id=>md.lines[id]);
  }
  if(unit.id==='w12'){
   const reference=(pages,text,name,url)=>{
    for(const page of pages)lesson.entries[page].reference={text,name,url};
   };
   reference([6],'전사본의 하루 180 L는 신장으로 들어가는 혈액량과 구분해야 한다. 하루 동안 사구체에서 만들어지는 여과액의 양에 해당한다.','사구체 여과율 자료','https://www.ncbi.nlm.nih.gov/books/NBK500032/');
   reference([23,53],'전사본의 ‘혈액 속 소듐’이라는 표현에 주의한다. 치밀반은 세뇨관 안을 흐르는 액체에서 NaCl 농도 변화를 감지한다.','치밀반 연구','https://pubmed.ncbi.nlm.nih.gov/9248675/');
   reference([64],'슬라이드의 ‘permeable to H2O’ 문구는 강의 설명 및 같은 줄의 ‘No AQPs’와 어긋난다. 굵은 상행지는 물을 거의 통과시키지 않는다.','신장생리학 종설','https://pmc.ncbi.nlm.nih.gov/articles/PMC12053844/');
   reference([69,71,73],'ENaC는 원위세뇨관 후기와 연결세뇨관, 집합관에 걸쳐 작용한다. 강의에서는 NCC와 ENaC의 구별을 강조했다.','ENaC 연구','https://pmc.ncbi.nlm.nih.gov/articles/PMC9847332/');
  }
 }
}
