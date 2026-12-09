import {pickLanguage} from './page-strings.mjs';
import {localStrings} from './local-strings.mjs';
const randomToken = () => crypto.randomUUID().replaceAll('-', '');
const newOperationId = () => 'op_ui4_' + randomToken();
export function createLocalIntentIds(makeId = newOperationId) {
 let fingerprint = null;
 let current = null;
 return {
  forIntent(intent) {
   const next = JSON.stringify(intent);
   if (next !== fingerprint) { fingerprint = next; current = makeId(); }
   return current;
  },
  clear() { fingerprint = null; current = null; },
 };
}
export function buildLocalPaperRequest({endpoint, method, payload, operationId}) {
 return {endpoint, method, body: {...payload, operationId}};
}
if (typeof document !== 'undefined') {
const strings=()=>localStrings[pickLanguage(()=>document.documentElement.lang)];
const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
const button=(text,handler)=>{const node=el('button',text);node.type='button';node.addEventListener('click',handler);return node;};
const info=await fetch('/api/v1/local-info').then((r)=>r.ok?r.json():null).catch(()=>null);
if(info?.local){
 const banner=el('aside');banner.className='local-banner';
 const path=button(strings().path+info.path,()=>navigator.clipboard?.writeText(info.path).catch(()=>{}));banner.append(path);
 const reason=el('p');if(info.readOnly)banner.append(reason);
 const feedback=el('p');feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');banner.append(feedback);
 const exportButton=button(strings().export,async()=>{
  try{
   const state=await fetch('/api/v1/projects?state=all').then(r=>r.json());
   const result=await fetch('/api/v1/local-export',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({modelRunId:state.runId})});
   feedback.textContent=result.ok?strings().exported:strings().failed;
  }catch{feedback.textContent=strings().failed;}
 });banner.append(exportButton);
 document.querySelector('main').prepend(banner);
 // P-IMP D1: Home header link to the import page (local mode only).
 const importLink=location.pathname==='/'?el('a',strings().importLink):null;
 if(importLink){importLink.href='/import';importLink.id='import-link';importLink.className='import-link';document.querySelector('.topbar > div')?.append(importLink);}
 // P-IMP D9: read-only import panel on local paper detail pages.
 if(location.pathname.startsWith('/papers/local/local/'))import('/import-panel.mjs').catch(()=>{});
 let pending=false;
 const dialog=el('dialog');dialog.setAttribute('aria-labelledby','local-form-title');const form=el('form');dialog.append(form);document.body.append(dialog);
 const heading=el('h2');heading.id='local-form-title';form.append(heading);
 const inputs=new Map();
 const labels=new Map();
 for(const key of ['title','authors','year','doi','publication','url']){
  const label=el('label');const text=el('span',strings()[key]);label.append(text);labels.set(key,text);const input=el(key==='authors'?'textarea':'input');
  input.id='local-paper-'+key;label.htmlFor=input.id;
  if(key==='title')input.required=true;
  label.append(input);inputs.set(key,input);form.append(label);
 }
 const error=el('p');error.setAttribute('role','alert');form.append(error);
 const save=el('button',strings().save);save.type='submit';const cancel=button(strings().cancel,()=>dialog.close());form.append(save,cancel);
 const project=location.pathname.startsWith('/projects/')?location.pathname.split('/').at(-1):new URL(location.href).searchParams.get('from');
 const key=location.pathname.startsWith('/papers/local/')?location.pathname.split('/').at(-1):null;
 let paper=null,runId;
 const operationIds=createLocalIntentIds();
 async function open(){
  const data=await fetch('/api/v1/projects/'+encodeURIComponent(project)+'/papers').then(r=>r.json());
  runId=data.runId;paper=key?data.papers.find((p)=>p.itemKey===key):null;
  for(const [name,input]of inputs)input.value=name==='authors'?(paper?.creators??[]).join('\n'):String(paper?.[name]??'');
  error.textContent='';dialog.showModal();
 }
 let trigger;
 if(project&&(location.pathname.startsWith('/projects/')||key)){
  trigger=button(key?strings().edit:strings().add,()=>void open().catch(()=>{feedback.textContent=strings().failed;}));
  trigger.disabled=info.readOnly;banner.append(trigger);
 }
 form.addEventListener('submit',async(event)=>{
  event.preventDefault();if(pending)return;
  const values=Object.fromEntries([...inputs].map(([name,input])=>[name,input.value.trim()]));
  const year=values.year===''?null:Number(values.year);
  if(!values.title||year!==null&&(!Number.isInteger(year)||year<1||year>9999)){error.textContent=strings().invalid;return;}
  if(values.url){try{if(!['http:','https:'].includes(new URL(values.url).protocol))throw new Error();}catch{error.textContent=strings().invalid;return;}}
  pending=true;save.disabled=true;
  try{
   const endpoint=key?'/api/v1/papers/local/local/'+key:'/api/v1/projects/'+encodeURIComponent(project)+'/papers';
   const method=key?'PATCH':'POST';
   const payload={...values,authors:values.authors.split('\n').filter(Boolean),year,modelRunId:runId,action:key?'SET_PAPER_DETAILS':'CREATE_PAPER'};
   const operationId=operationIds.forIntent({endpoint,method,payload});
   const request=buildLocalPaperRequest({endpoint,method,payload,operationId});
   const response=await fetch(request.endpoint,{method:request.method,headers:{'Content-Type':'application/json',...(key&&{'If-Match':'"'+paper.readingStatusRevision+'"'})},
    body:JSON.stringify(request.body)});
   const result=await response.json();if(!response.ok)throw new Error();
   operationIds.clear();
   if(result.duplicateWarning)alert(strings().duplicate);
   dialog.close();location.reload();
  }catch{error.textContent=strings().failed;}finally{pending=false;save.disabled=false;}
 });
 function decorate(){
  const subtitle=document.querySelector('#subtitle');if(subtitle)subtitle.textContent=strings().subtitle;
  if(importLink&&importLink.textContent!==strings().importLink)importLink.textContent=strings().importLink;
  path.textContent=strings().path+info.path;reason.textContent=strings().readOnly+info.reasons.join(', ');
  exportButton.textContent=strings().export;exportButton.disabled=info.readOnly;
  save.textContent=strings().save;cancel.textContent=strings().cancel;heading.textContent=key?strings().edit:strings().add;
  for(const [name,label]of labels)label.textContent=strings()[name];
  if(trigger){
   const host=key?document.querySelector('#note-metadata'):banner;
   if(host&&!host.contains(trigger))host.append(trigger);
   trigger.textContent=key?strings().edit:strings().add;trigger.disabled=info.readOnly;
  }
  const empty=document.querySelector('#projects .empty');
  if(empty&&empty.textContent!==strings().empty)empty.textContent=strings().empty;
  if(info.readOnly)for(const node of document.querySelectorAll('main input, main textarea, main button:not(.local-banner button), dialog input, dialog textarea, dialog button[type="submit"]')){
   if(!banner.contains(node))node.disabled=true;
  }
 }
 // Updating textContent also emits childList records. Disconnect while decorating to avoid an observer loop.
 const observer=new MutationObserver(()=>{observer.disconnect();decorate();watch();});
 function watch(){observer.observe(document.querySelector('main'),{childList:true,subtree:true});observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});}
 decorate();watch();
}
}
