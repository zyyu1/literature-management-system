// P-IMP D9: read-only 导入信息 panel on the local paper detail page. Text only, no edit controls.
import {importStrings} from './import-strings.mjs';
import {pickLanguage} from './page-strings.mjs';

export function panelModel(info){
 if(!info?.exists)return null;
 return {
  record:Object.entries(info.record??{}).map(([key,value])=>[key,Array.isArray(value)?value.join(', '):String(value)]),
  quotes:(info.quotes??[]).map((quote)=>({text:quote.text,explanation:quote.explanation??'',argument:quote.argument??'',location:quote.location??''})),
  sources:(info.sources??[]).map((source)=>({fileName:source.fileName,importedAt:source.importedAt})),
 };
}
if(typeof document!=='undefined'){
 const key=location.pathname.startsWith('/papers/local/local/')?location.pathname.split('/').at(-1):null;
 const info=key&&await fetch('/api/v1/papers/local/local/'+key+'/import-info',{mode:'same-origin',redirect:'error'}).then((r)=>r.ok?r.json():null).catch(()=>null);
 const model=panelModel(info);
 if(model){
  const panel=document.createElement('section');panel.id='import-info';panel.className='import-info';
  const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
  const draw=()=>{
   const s=importStrings[pickLanguage(()=>document.documentElement.lang)];
   const heading=el('h2',s.panelTitle);heading.id='import-info-title';panel.setAttribute('aria-labelledby','import-info-title');
   const parts=[heading];
   if(model.record.length){
    const list=el('dl');for(const [name,value]of model.record)list.append(el('dt',name),el('dd',value));
    parts.push(el('h3',s.panelRecord),list);
   }
   if(model.quotes.length){
    const list=el('ol');
    for(const quote of model.quotes){
     const item=el('li');item.append(el('blockquote',quote.text));
     for(const field of ['explanation','argument','location'])if(quote[field])item.append(el('p',s[field]+'：'+quote[field]));
     list.append(item);
    }
    parts.push(el('h3',s.panelQuotes),list);
   }
   const sources=el('ul');for(const source of model.sources)sources.append(el('li',source.fileName+' — '+s.importedAt+' '+source.importedAt));
   parts.push(el('h3',s.panelSources),sources);
   panel.replaceChildren(...parts);
  };
  draw();
  document.querySelector('main').append(panel);
  new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 }
}
