import * as lib from './vendor/pdf.min.mjs';
lib.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href;
const base=new URL('./vendor/',import.meta.url).href;
export async function openPDF(file){
 const pdf=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),cMapUrl:base+'cmaps/',cMapPacked:true,standardFontDataUrl:base+'standard_fonts/',wasmUrl:base+'wasm/',iccUrl:base+'iccs/',isEvalSupported:false,enableXfa:false}).promise;
 // This PDF.js version shares the bounds check across open documents.
 // Restore this cached document's limit immediately before each synchronous check.
 const getPage=pdf.getPage.bind(pdf);
 pdf.getPage=page=>{
  lib.PagesMapper.instance.pagesNumber=pdf.numPages;
  return getPage(page);
 };
 return pdf;
}
export async function pdfCanvas(pdf,p,canvas,targetWidth){const page=await pdf.getPage(p);const v=page.getViewport({scale:1});const s=targetWidth?Math.min(targetWidth/v.width,Math.sqrt(16000000/(v.width*v.height))):Math.min(3,Math.max(1.4,1450/Math.max(v.width,v.height)));const viewport=page.getViewport({scale:s});canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);await page.render({canvasContext:canvas.getContext('2d'),canvas,viewport}).promise}
export async function makeQuestions(pdf,p,notes){const page=await pdf.getPage(p),v=page.getViewport({scale:1}),t=await page.getTextContent(),hits=[];const meaningful=s=>s.length>=2&&s.length<=52&&/[\p{L}]{2}/u.test(s)&&!/^([A-Z ]{1,3}|\d|https?:|copyright|figure\s|table\s|chapter\s|목차|학습목표)/i.test(s);
 for(const item of t.items){if(!item.str)continue;const str=item.str.trim();if(!meaningful(str))continue;const font=t.styles[item.fontName]||{};const m=lib.Util.transform(v.transform,item.transform),height=Math.hypot(m[2],m[3]);if(Math.abs(m[1])>.02*height||Math.abs(m[2])>.02*height||m[0]<=0)continue;let x=(m[4]-1.6)/v.width,y=(m[5]-height*(font.ascent||.86)-1.8)/v.height,w=(item.width+3.2)/v.width,h=(height*Math.max(1.12,(font.ascent||.86)-(font.descent||-.2))+3.6)/v.height;if(x<0||y<0||x+w>1||y+h>1||w<.018||h<.008||y>.88)continue;
 const terms=notes.toLowerCase().split(/[\s,;:|()]+/).filter(v=>v.length>=2&&!/쪽|페이지/.test(v)),matched=terms.some(k=>str.toLowerCase().includes(k));if(hits.some(z=>z.str===str))continue;hits.push({str,x,y,w,h,score:(matched?45:0)+(y>.12?9:0)+(str.length>=3&&str.length<21?10:0)+(str===str.toUpperCase()?-2:0)+Math.min(4,height/6)})}
 if(!hits.length)return null;
 hits.sort((a,b)=>b.score-a.score);const h=hits[0],answer=h.str;const mask={page:p,x:h.x,y:h.y,w:h.w,h:h.h,answer};let q=notes.split('\n').find(l=>l.includes(answer)&&l.replaceAll(answer,'').trim().length>7);if(q)q=q.replaceAll(answer,'[     ]');else q='원본 '+p+'쪽에서 가려진 용어나 문구는?';return {mask,card:{page:p,q,a:answer,visual:!q.includes('[     ]'),mask}};
}


export async function locateNoteLabels(pdf,p,labels){if(!labels.length)return [];const pg=await pdf.getPage(p),v=pg.getViewport({scale:1}),text=await pg.getTextContent(),norm=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim(),out=[];for(const item of text.items){if(!item.str)continue;let val=norm(item.str),label=labels.find(l=>{let a=norm(l);return val===a||val.startsWith(a+' ')||val.endsWith(' '+a)||val.includes(' '+a+' ')});if(!label)continue;const m=lib.Util.transform(v.transform,item.transform),font=text.styles[item.fontName]||{},ht=Math.hypot(m[2],m[3]);if(m[0]<=0||Math.abs(m[1])>.02*ht||Math.abs(m[2])>.02*ht)continue;const x=Math.max(0,(m[4]-1.5)/v.width),y=Math.max(0,(m[5]-ht*(font.ascent||.86)-1.5)/v.height),w=Math.min(1-x,(item.width+3)/v.width),h=Math.min(1-y,(ht*Math.max(1.1,(font.ascent||.86)-(font.descent||-.2))+3)/v.height);if(w>.002&&h>.002)out.push({x,y,w,h,label,topics:[0]})}return out}
