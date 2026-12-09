// P-IMP D1/D7 import page. Everything from files is rendered as text (no HTML execution).
import {pickLanguage,rememberLanguage} from './page-strings.mjs';
import {importStrings} from './import-strings.mjs';
import {STATUS_KEYS,applyFiles,applyState,displayValue,fieldLabel,initialSelection,unusedProjectNames} from './import-model.mjs';

const $=(selector)=>document.querySelector(selector);
let language=pickLanguage(()=>localStorage.getItem('lms.ui.lang'));
let projectTexts=[];let preview=null;let selection=new Map();let result=null;let busy=false;let runId=null;let folder='';let readOnly=false;
const s=()=>importStrings[language];
const el=(tag,text,className)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;};
const opId=()=>'op_imp_'+crypto.randomUUID().replaceAll('-','');
const reasonText=(code,line)=>(s().reasons[code]??code)+(line?s().line(line):'');

async function post(path,body){
 const response=await fetch(path,{method:'POST',mode:'same-origin',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 return {status:response.status,body:await response.json().catch(()=>null)};
}
async function refreshRun(){
 const state=await fetch('/api/v1/projects?state=all',{mode:'same-origin',redirect:'error'}).then((r)=>r.json());
 runId=state.runId;
 const info=await fetch('/api/v1/local-info').then((r)=>r.ok?r.json():null).catch(()=>null);
 readOnly=Boolean(info?.readOnly);
}
function renderConflicts(file,entry){
 const box=el('div',undefined,'import-conflicts');
 for(const conflict of file.conflicts??[]){
  const group=el('fieldset');group.append(el('legend',fieldLabel(s(),conflict.field)));
  const values=el('div',undefined,'import-compare');
  for(const [label,value]of [[s().systemValue,conflict.system],[s().fileValue,conflict.file]]){
   const column=el('div');column.append(el('strong',label),el('pre',displayValue(s(),value,conflict.field)));values.append(column);
  }
  group.append(values);
  for(const option of conflict.options){
   const label=el('label');const input=el('input');input.type='radio';input.name='conflict-'+file.fileName+'-'+conflict.field;input.value=option;
   input.checked=entry.conflicts[conflict.field]===option;
   input.addEventListener('change',()=>{entry.conflicts[conflict.field]=option;renderActions();});
   label.append(input,' '+s()[{system:'keepSystem',file:'useFile',both:'keepBoth'}[option]]);group.append(label);
  }
  box.append(group);
 }
 return box;
}
function renderRow(file){
 const entry=selection.get(file.fileName);
 const row=el('article',undefined,'import-row import-'+file.status);row.dataset.file=file.fileName;
 const head=el('div',undefined,'import-row-head');
 if(entry){
  const box=el('input');box.type='checkbox';box.checked=entry.selected;box.setAttribute('aria-label',s().select+' '+file.fileName);
  box.addEventListener('change',()=>{entry.selected=box.checked;renderActions();});head.append(box);
 }
 head.append(el('strong',file.fileName),el('span',s()[STATUS_KEYS[file.status]],'badge'));
 if(file.reason)head.append(el('span',reasonText(file.reason,file.line),'import-reason'));
 row.append(head);
 const details=el('dl',undefined,'import-details');
 const add=(label,node)=>{details.append(el('dt',label));const dd=el('dd');dd.append(node);details.append(dd);};
 if(file.kind==='note'){
  if(file.needsChoice){
   const select=el('select');select.setAttribute('aria-label',s().chooseTarget);
   const blank=el('option',s().chooseTarget);blank.value='';select.append(blank);
   for(const candidate of file.candidates){const option=el('option',candidate.title+(candidate.year?' ('+candidate.year+')':'')+(candidate.doi?' · '+candidate.doi:''));option.value=candidate.paperId;select.append(option);}
   const fresh=el('option',s().createNew);fresh.value='new';select.append(fresh);
   select.value=entry?.paper??'';select.addEventListener('change',()=>{entry.paper=select.value||undefined;renderActions();});
   add(s().target,select);
  }else add(s().target,document.createTextNode(file.paperId?file.candidates.find((c)=>c.paperId===file.paperId)?.title??file.title:s().newPaper));
  if(file.projects?.length)add(s().projects,document.createTextNode(file.projects.map((p)=>p.name+(p.isNew?' ['+s().newProject+']':'')).join('、')));
  const sources=el('ul');
  for(const [field,labels]of Object.entries(file.sources??{}))if(labels.length)sources.append(el('li',fieldLabel(s(),field)+'：'+labels.join('；')));
  if(file.quoteCount)sources.append(el('li',s().quoteCount(file.quoteCount)));
  if(sources.children.length)add(s().fields,sources);
 }
 if(file.kind==='projects'){const text=document.createTextNode('');projectTexts.push({file,text});add(s().projectList,text);}
 if(file.unmapped?.length){
  const list=el('div');
  for(const item of file.unmapped){
   const block=el('details');block.append(el('summary',item.missing?s().missingSection+' '+item.section:item.section||s().beforeHeadings));
   if(item.text)block.append(el('pre',item.text));list.append(block);
  }
  add(s().unmapped,list);
 }
 if(file.warnings?.length){
  const list=el('ul');for(const warning of file.warnings)list.append(el('li',(s().warningText[warning.code]??warning.code)+(warning.detail?'：'+warning.detail:'')));
  add(s().warnings,list);
 }
 if(file.conflicts?.length&&entry)add(s().conflicts,renderConflicts(file,entry));
 if(details.children.length)row.append(details);
 return row;
}
function projectListText(file,unused){
 return file.projects.map((p)=>p.name+(p.isNew?' ['+(unused.has(p.name)?s().unusedProject:s().newProject)+']':'')).join('、');
}
function renderActions(){
 const unused=preview?unusedProjectNames(preview.files,selection):new Set();
 for(const {file,text}of projectTexts)text.data=projectListText(file,unused);
 const state=preview?applyState(preview.files,selection,readOnly):{allowed:false,reason:null};
 $('#import-apply').disabled=busy||!state.allowed;
 $('#import-apply').textContent=busy&&preview?s().applying:s().apply;
 $('#import-blocked').textContent=state.reason?s()[state.reason]:'';
}
function renderResult(){
 const box=$('#import-result');box.replaceChildren();box.hidden=!result;
 if(!result)return;
 box.append(el('h2',s().resultTitle),el('p',s().resultCounts(result.counts)));
 if(result.changed.length)box.append(el('p',s().resultChanged(result.changed.length)));
 if(result.failed)box.append(el('p',s().resultFailed(result.failed.fileName)+' — '+reasonText(result.failed.code),'import-reason'));
 if(result.notDone.length)box.append(el('p',s().resultNotDone(result.notDone.length)));
 const list=el('ul');
 for(const done of result.done){
  const item=el('li');
  if(done.paperId&&done.projectId){const link=el('a',done.fileName);link.href='/papers/local/local/'+done.paperId+'?from='+encodeURIComponent(done.projectId);item.append(link);}
  else item.append(done.fileName);
  item.append(' — '+s()[STATUS_KEYS[done.status]]);list.append(item);
 }
 if(list.children.length)box.append(el('h3',s().resultDone),list);
}
function render(){
 projectTexts=[];
 $('#import-rows').replaceChildren(...(preview?.files??[]).map(renderRow));
 $('#import-summary').textContent=busy&&!preview?s().previewing:preview?(preview.files.length?s().summary(preview.counts):s().nothing):'';
 renderActions();renderResult();
}
function localize(){
 document.documentElement.lang=language;document.title=s().title;
 for(const [id,key]of [['import-title','title'],['import-back','back'],['import-language-label','language'],['import-folder-label','folderLabel'],['import-folder-hint','folderHint']])$('#'+id).textContent=s()[key];
 $('#import-preview').textContent=busy&&!preview?s().previewing:s().preview;
 $('#import-language').value=language;render();
}
$('#import-form').addEventListener('submit',async(event)=>{
 event.preventDefault();if(busy)return;
 busy=true;preview=null;result=null;$('#import-error').textContent='';folder=$('#import-folder').value;localize();
 try{
  await refreshRun();
  const response=await post('/api/v1/local-import/preview',{operationId:opId(),modelRunId:runId,folder});
  if(response.status!==200||!Array.isArray(response.body?.files)){$('#import-error').textContent=reasonText(response.body?.error?.code??'');return;}
  preview=response.body;readOnly=readOnly||Boolean(preview.readOnly);selection=initialSelection(preview.files);
 }catch{$('#import-error').textContent=s().failed;}
 finally{busy=false;localize();}
});
$('#import-apply').addEventListener('click',async()=>{
 if(busy||!preview||!applyState(preview.files,selection,readOnly).allowed)return;
 busy=true;renderActions();$('#import-error').textContent='';
 try{
  const response=await post('/api/v1/local-import/apply',{operationId:opId(),modelRunId:runId,folder,files:applyFiles(preview.files,selection)});
  if(!response.body||!Array.isArray(response.body.done)){$('#import-error').textContent=reasonText(response.body?.error?.code??'');return;}
  result=response.body;preview=null;readOnly=Boolean(result.readOnly);
 }catch{$('#import-error').textContent=s().failed;}
 finally{busy=false;render();}
});
$('#import-language').addEventListener('change',()=>{language=rememberLanguage(()=>localStorage,$('#import-language').value);localize();});
localize();
