// P-IMP D9 / UI-7 D1: read-only import sections (引文, 导入信息) shown as outline items on the local detail page.
// Text only: no HTML is executed and there are no edit controls.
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
export const panelStrings=(language)=>importStrings[pickLanguage(()=>language)];
export async function loadImportInfo(key){
 if(!/^L[A-Z2-7]{7}$/.test(key??''))return null;
 return fetch('/api/v1/papers/local/local/'+key+'/import-info',{mode:'same-origin',redirect:'error'}).then((r)=>r.ok?r.json():null).catch(()=>null);
}
const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
// The host panel already carries its own heading; these append the body.
export function renderQuotes(panel,model,s){
 if(!model.quotes.length){panel.append(el('p',s.noQuotes));return;}
 const list=el('ol');
 for(const quote of model.quotes){
  const item=el('li');item.append(el('blockquote',quote.text));
  for(const field of ['explanation','argument','location'])if(quote[field])item.append(el('p',s[field]+'：'+quote[field]));
  list.append(item);
 }
 panel.append(list);
}
export function renderRecord(panel,model,s){
 if(model.record.length){
  const list=el('dl');for(const [name,value]of model.record)list.append(el('dt',name),el('dd',value));
  panel.append(el('h3',s.panelRecord),list);
 }
 const sources=el('ul');for(const source of model.sources)sources.append(el('li',source.fileName+' — '+s.importedAt+' '+source.importedAt));
 panel.append(el('h3',s.panelSources),sources);
}
