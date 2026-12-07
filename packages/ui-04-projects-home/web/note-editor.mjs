import {noteKeys, tools, applyTool, shortcut, savedFilename, createNoteEditor, createToolbarFocus} from './note-model.mjs';
import {renderNote} from './note-preview.mjs';
import {noteStrings} from './note-strings.mjs';
import {metadataSource} from './local-strings.mjs';
import {pickLanguage,rememberLanguage} from './page-strings.mjs';
const $=(selector)=>document.querySelector(selector);
const tuple=location.pathname.slice('/papers/'.length);
const from=new URL(location.href).searchParams.get('from');
const endpoint='/api/v1/papers/'+tuple+'/research-note';
let language=pickLanguage(()=>localStorage.getItem('lms.ui.lang'));
let paper;
let comparisonVisible=false;
const fields=new Map();
const toolbarFocus=createToolbarFocus();
const s=()=>noteStrings[language];
const node=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
const button=(text,action)=>{const el=node('button',text);el.type='button';el.addEventListener('click',action);return el;};
const toolbar=node('div');
toolbar.className='note-toolbar';
toolbar.setAttribute('role','toolbar');
toolbar.hidden=true;
const editor=createNoteEditor({
  async read(){
    const response=await fetch(endpoint,{redirect:'error',signal:AbortSignal.timeout(12000)});
    if(!response.ok)throw new Error('READ_FAILED');
    const result=await response.json();
    if(typeof result.runId!=='string')throw new Error('INVALID_NOTE');
    return result;
  },
  async put(values,revision,runId){
    const headers={'Content-Type':'application/json',...(revision?{'If-Match':'"'+revision+'"'}:{'If-None-Match':'*'})};
    const response=await fetch(endpoint,{method:'PUT',redirect:'error',headers,signal:AbortSignal.timeout(12000),
      body:JSON.stringify({operationId:'op_ui6_'+crypto.randomUUID().replaceAll('-',''),modelRunId:runId,scope:'GLOBAL_PAPER',fields:values})});
    return {code:response.status,body:await response.json().catch(()=>null)};
  },
  changed:update,
});
function readFields(){return Object.fromEntries([...fields].map(([key,entry])=>[key,entry.text.value]));}
function runTool(entry,action){
  applyTool(entry.text,action);
  entry.text.focus();
  editor.edit(readFields());
}
function hideToolbar(){
  toolbarFocus.blur();
  toolbar.hidden=true;
}
function showToolbar(entry,label){
  toolbarFocus.focus(entry);
  toolbar.setAttribute('aria-label',label+' '+s().toolbar);
  entry.text.after(toolbar);
  toolbar.hidden=false;
}
function buildToolbar(){
  toolbar.replaceChildren();
  const more=node('details');more.className='note-more';more.append(node('summary',s().more));
  const make=(action)=>button(s()[action],()=>{
    const entry=toolbarFocus.target();
    if(entry)runTool(entry,action);
  });
  for(const action of Object.keys(tools)){
    const control=make(action);
    if(!['bold','italic','list','link'].includes(action)){
      control.className='secondary-tool';
      more.append(make(action));
    }
    toolbar.append(control);
  }
  toolbar.append(more);
}
toolbar.addEventListener('mousedown',(event)=>{
  if(event.target.closest('button'))event.preventDefault();
});
document.addEventListener('focusin',(event)=>{
  if(toolbar.contains(event.target))return;
  if(![...fields.values()].some((entry)=>entry.text===event.target))hideToolbar();
});
document.addEventListener('focusout',()=>{
  queueMicrotask(()=>{
    if(!toolbar.contains(document.activeElement)&&
      ![...fields.values()].some((entry)=>entry.text===document.activeElement))hideToolbar();
  });
});
function buildFields(){
  hideToolbar();
  toolbar.remove();
  buildToolbar();
  $('#note-fields').replaceChildren();fields.clear();
  noteKeys.forEach((key,index)=>{
    const section=node('section');section.className='note-field';
    const label=node('label',s().fields[index]);label.htmlFor='field-'+key;
    const text=node('textarea');text.id='field-'+key;text.value=editor.state.fields[key];
    text.disabled=['loading','unavailable'].includes(editor.state.phase);
    const preview=node('div');preview.className='note-preview';preview.hidden=true;
    const entry={text,preview};fields.set(key,entry);
    const toggle=button(s().preview,()=>{
      preview.hidden=!preview.hidden;text.hidden=!preview.hidden;
      if(!preview.hidden){toolbarFocus.preview(entry);toolbar.hidden=true;}
      toggle.textContent=preview.hidden?s().preview:s().edit;
      if(!preview.hidden)preview.innerHTML=renderNote(text.value);
    });
    toggle.setAttribute('aria-label',s().fields[index]+' '+s().edit+' / '+s().preview);
    text.addEventListener('focus',()=>showToolbar(entry,s().fields[index]));
    text.addEventListener('input',()=>editor.edit(readFields()));
    text.addEventListener('keydown',(event)=>{
      const action=shortcut(event,text);
      if(action){event.preventDefault();runTool(entry,action);}
    });
    section.append(label,toggle,text,preview);$('#note-fields').append(section);
  });
}
function update(state){
  $('#note-status').textContent=s()[state.phase];
  $('#note-save').disabled=state.busy||Boolean(state.conflict)||!state.dirty;
  $('#note-retry').hidden=!['failed','unknown'].includes(state.phase);
  $('#note-conflict').hidden=!state.conflict;
  $('#note-export-status').textContent=state.dirty?s().unsavedExport:'';
  $('#note-comparison').replaceChildren();
  if(state.conflict&&comparisonVisible){
    noteKeys.forEach((key,index)=>{
      const row=node('section');row.className='note-comparison-row';
      for(const [label,value] of [[s().myVersion,state.fields[key]],[s().theirVersion,state.conflict.fields[key]]]){
        const col=node('div');col.append(node('h3',s().fields[index]+' — '+label),node('pre',value));row.append(col);
      }
      $('#note-comparison').append(row);
    });
  }
}
function metadata(){
  const target=$('#note-metadata');target.replaceChildren(node('p',metadataSource(paper?.libraryType,language,s().source)));
  if(!paper)return;
  target.append(node('h1',paper.title),node('p',paper.creators.join('、')),node('p',String(paper.year??s().unknownYear)),node('p',paper.doi??''));
}
function localize(){
  document.documentElement.lang=language;
  document.title=paper?.title??s().loading;
  for(const [id,key] of [['note-back','back'],['note-language-label','language'],['note-save','save'],['note-retry','retry'],['note-export','export'],['note-conflict-label','conflict'],['note-compare','compare'],['note-mine','mine'],['note-theirs','theirs']])$('#'+id).textContent=s()[key];
  $('#note-language').value=language;metadata();buildFields();update(editor.state);
}
$('#note-back').href='/projects/'+encodeURIComponent(from);
$('#note-back').addEventListener('click',(event)=>{if(editor.state.dirty&&!confirm(s().leave))event.preventDefault();});
window.addEventListener('beforeunload',(event)=>{if(editor.state.dirty){event.preventDefault();event.returnValue='';}});
$('#note-save').addEventListener('click',()=>void editor.save());
$('#note-retry').addEventListener('click',()=>void editor.save());
$('#note-compare').addEventListener('click',()=>{comparisonVisible=!comparisonVisible;update(editor.state);});
$('#note-mine').addEventListener('click',()=>void editor.keepMine());
$('#note-theirs').addEventListener('click',()=>{
  if(editor.useTheirs(()=>confirm(s().confirmTheirs)))buildFields();
});
$('#note-language').addEventListener('change',()=>{
  language=rememberLanguage(()=>localStorage,$('#note-language').value);localize();
});
$('#note-export').addEventListener('click',async()=>{
  try{
    const response=await fetch(endpoint+'/export',{redirect:'error'});
    if(!response.ok){
      const error=await response.json().catch(()=>null);
      $('#note-export-status').textContent=error?.error?.code==='NO_SAVED_NOTE'?s().noSaved:s().exportFailed;
      return;
    }
    const bytes=await response.blob();const url=URL.createObjectURL(bytes);
    const link=node('a');link.href=url;link.download=savedFilename(paper?.title??'',tuple.split('/').at(-1));
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{$('#note-export-status').textContent=s().exportFailed;}
});
localize();
try{
  const result=await fetch('/api/v1/projects/'+encodeURIComponent(from)+'/papers').then((r)=>r.json());
  paper=result.papers.find((row)=>[row.libraryType,row.libraryId,row.itemKey].join('/')===tuple);
  if(!paper)throw new Error('NO_PAPER');
  await editor.load();
}catch{editor.state.phase='unavailable';}
localize();
