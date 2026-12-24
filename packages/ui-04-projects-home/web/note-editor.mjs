import {noteKeysFor, tools, applyTool, shortcut, savedFilename, createNoteEditor, createToolbarFocus} from './note-model.mjs';
import {outlineItems, hashFor, itemFromHash, moveFocus, isFilled, itemLabel, visibility} from './note-outline.mjs';
import {renderNote} from './note-preview.mjs';
import {createMath,setRenderedHtml} from './note-math.mjs';
import {createBlockField} from './note-block-editor.mjs';
import {DEFAULT_TYPOGRAPHY,validTypography} from './note-typography.mjs';
import {createTypographyPanel} from './note-typography-panel.mjs';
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
// UI-7: local mode has two more note fields and the import sections; demo mode keeps the five fields.
const localInfo=await fetch('/api/v1/local-info',{redirect:'error'}).then((r)=>r.ok?r.json():null).catch(()=>null);
const local=Boolean(localInfo?.local)&&tuple.startsWith('local/local/');
const noteKeys=noteKeysFor(local);
// Amendment 2: typography is a global setting; local mode reads and persists it through the local API, demo mode keeps it for the page session only.
let typography={...DEFAULT_TYPOGRAPHY};let typographyRun=null;
if(localInfo?.local){
  const stored=await fetch('/api/v1/local-settings/typography',{redirect:'error',signal:AbortSignal.timeout(12000)}).then((r)=>r.ok?r.json():null).catch(()=>null);
  if(stored&&typeof stored.runId==='string'&&validTypography(stored.settings)){typography=stored.settings;typographyRun=stored.runId;}
}
async function saveTypography(settings){
  if(!typographyRun)return false;
  const response=await fetch('/api/v1/local-settings/typography',{method:'PUT',redirect:'error',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(12000),
    body:JSON.stringify({operationId:'op_ui8_'+crypto.randomUUID().replaceAll('-',''),modelRunId:typographyRun,settings})});
  return response.ok;
}
let importModule=null;let importInfo=null;
if(local){
  importModule=await import('/import-panel.mjs').catch(()=>null);
  importInfo=importModule?await importModule.loadImportInfo(tuple.split('/').at(-1)):null;
}
let selectedId=null;
const fields=new Map();
const toolbarFocus=createToolbarFocus();
const s=()=>noteStrings[language];
const node=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
const button=(text,action)=>{const el=node('button',text);el.type='button';el.addEventListener('click',action);return el;};
// UI-8 D2: KaTeX is the vendored classic script (global); without it formulas fall back to their source text.
const math=createMath(globalThis.katex,()=>s().mathError);
// FIX-1 item 1: rendered content of the read-only sections carries .note-rendered, so it takes every typography setting like a note block.
const fill=(target,source)=>{target.classList.add('note-rendered');setRenderedHtml(target,renderNote(source,{math}));};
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
  keys:noteKeys,
});
function readFields(){return Object.fromEntries([...fields].map(([key,entry])=>[key,entry.text.value]));}
function runTool(entry,action){
  const field=entry.active??entry.text;
  applyTool(field,action);
  field.focus();
  entry.block?.refresh();
  editor.edit(readFields());
}
const ownsFocus=(element)=>[...fields.values()].some((entry)=>entry.text===element||entry.active===element);
function hideToolbar(){
  toolbarFocus.blur();
  toolbar.hidden=true;
}
function showToolbar(entry,label){
  toolbarFocus.focus(entry);
  toolbar.setAttribute('aria-label',label+' '+s().toolbar);
  if(entry.active)entry.active.after(toolbar);else entry.text.after(toolbar);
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
  if(!ownsFocus(event.target))hideToolbar();
});
document.addEventListener('focusout',()=>{
  queueMicrotask(()=>{
    if(!toolbar.contains(document.activeElement)&&!ownsFocus(document.activeElement))hideToolbar();
  });
});
const fieldLabel=(key)=>itemLabel(s(),{kind:'field',key});
function buildFields(){
  hideToolbar();
  toolbar.remove();
  buildToolbar();
  $('#note-fields').replaceChildren();fields.clear();
  noteKeys.forEach((key)=>{
    const section=node('section');section.className='note-field note-panel';section.id='panel-field-'+key;
    section.setAttribute('role','tabpanel');section.setAttribute('aria-labelledby','tab-field-'+key);
    const label=node('label',fieldLabel(key));label.htmlFor='field-'+key;
    const text=node('textarea');text.id='field-'+key;text.value=editor.state.fields[key];
    text.disabled=['loading','unavailable'].includes(editor.state.phase);
    const entry={text,block:null,get active(){return this.block?.active()??null;}};fields.set(key,entry);
    const toggle=button(s().sourceMode,()=>{
      const source=entry.block.mode==='blocks';
      entry.block.setMode(source?'source':'blocks');
      toggle.setAttribute('aria-pressed',String(source));
      if(source)text.focus();else entry.block.focusField();
    });
    toggle.className='note-source-toggle';toggle.setAttribute('aria-pressed','false');
    toggle.setAttribute('aria-label',fieldLabel(key)+' '+s().sourceMode);
    text.addEventListener('focus',()=>showToolbar(entry,fieldLabel(key)));
    text.addEventListener('input',()=>editor.edit(readFields()));
    text.addEventListener('keydown',(event)=>{
      const action=shortcut(event,text);
      if(action){event.preventDefault();runTool(entry,action);}
    });
    label.addEventListener('click',(event)=>{event.preventDefault();entry.block.focusField();});
    section.append(label,toggle,text);$('#note-fields').append(section);
    entry.block=createBlockField({text,host:section,math,label:fieldLabel(key),placeholder:s().blockPlaceholder,
      onChange:()=>editor.edit(readFields()),
      onActive:()=>showToolbar(entry,fieldLabel(key)),
      keepFocus:(element)=>Boolean(element)&&(toolbar.contains(element)||element===text),
      shortcutFor:(event,area)=>shortcut(event,area),
      runShortcut:(action)=>runTool(entry,action)});
    text.disabled=['loading','unavailable'].includes(editor.state.phase);
    entry.block.container.inert=text.disabled;
  });
}
// ---- UI-7 D1 outline: a tablist on the left, one panel at a time ----
const items=()=>outlineItems({keys:noteKeys,local,hasImports:Boolean(importInfo?.exists)});
function panelFor(item){return document.getElementById('panel-'+item.id.replace(':','-'));}
function updateDots(){
  for(const item of items()){
    if(item.kind!=='field')continue;
    const tab=document.getElementById('tab-field-'+item.key);
    if(tab)tab.dataset.filled=String(isFilled(editor.state.fields,item.key));
  }
}
function select(item,{focus=false,writeHash=true}={}){
  selectedId=item.id;
  const shown=visibility(items(),item.id);
  for(const other of items()){
    const tab=document.getElementById('tab-'+other.id.replace(':','-'));const panel=panelFor(other);
    const active=shown.get(other.id);
    if(tab){tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;}
    if(panel)panel.hidden=!active;
  }
  if(writeHash&&location.hash!==hashFor(item))history.replaceState(null,'',location.pathname+location.search+hashFor(item));
  if(item.kind==='field'){
    const entry=fields.get(item.key);
    if(entry&&focus){
      entry.block.focusField();
    }
  }else if(focus)panelFor(item)?.focus();
}
function buildOutline(){
  const nav=$('#note-outline');nav.replaceChildren();
  nav.setAttribute('aria-label',s().outline);
  const list=items();
  for(const item of list){
    const tab=node('button');tab.type='button';tab.className='note-tab';tab.id='tab-'+item.id.replace(':','-');
    tab.setAttribute('role','tab');tab.setAttribute('aria-controls','panel-'+item.id.replace(':','-'));
    tab.append(node('span',itemLabel(s(),item)));
    if(item.kind==='field'){
      const dot=node('span');dot.className='note-dot';dot.setAttribute('aria-hidden','true');tab.append(dot);
      const hint=node('span',s().filled);hint.className='sr-only';tab.append(hint);
      tab.dataset.filled=String(isFilled(editor.state.fields,item.key));
    }
    tab.addEventListener('click',()=>select(item,{focus:true}));
    tab.addEventListener('keydown',(event)=>{
      if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
      event.preventDefault();
      const next=moveFocus(list.length,list.findIndex((entry)=>entry.id===item.id),event.key);
      document.getElementById('tab-'+list[next].id.replace(':','-'))?.focus();
    });
    nav.append(tab);
  }
}
function buildSections(){
  const host=$('#note-sections');host.replaceChildren();
  const make=(item,title)=>{
    const panel=node('section');panel.className='note-panel note-section';panel.id='panel-section-'+item.key;panel.tabIndex=-1;
    panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','tab-section-'+item.key);
    panel.append(node('h2',title));host.append(panel);return panel;
  };
  const model=importModule?.panelModel(importInfo);
  const strings=importModule?.panelStrings(language);
  if(model&&local){
    importModule.renderQuotes(make({key:'quotes'},itemLabel(s(),{kind:'section',key:'quotes'})),model,strings,fill);
    importModule.renderRecord(make({key:'import'},itemLabel(s(),{kind:'section',key:'import'})),model,strings,fill);
  }
  const info=make({key:'info'},itemLabel(s(),{kind:'section',key:'info'}));
  const meta=node('div');meta.id='note-metadata';info.append(meta);
}
function applySelection(){
  const list=items();
  const wanted=selectedId?list.find((item)=>item.id===selectedId)??list[0]:itemFromHash(location.hash,list);
  select(wanted,{writeHash:false});
}
function update(state){
  $('#note-status').textContent=s()[state.phase];
  updateDots();
  $('#note-save').disabled=state.busy||Boolean(state.conflict)||!state.dirty;
  $('#note-retry').hidden=!['failed','unknown'].includes(state.phase);
  $('#note-conflict').hidden=!state.conflict;
  $('#note-export-status').textContent=state.dirty?s().unsavedExport:'';
  $('#note-comparison').replaceChildren();
  if(state.conflict&&comparisonVisible){
    noteKeys.forEach((key)=>{
      const row=node('section');row.className='note-comparison-row';
      for(const [label,value] of [[s().myVersion,state.fields[key]],[s().theirVersion,state.conflict.fields[key]]]){
        const col=node('div');col.append(node('h3',fieldLabel(key)+' — '+label),node('pre',value));row.append(col);
      }
      $('#note-comparison').append(row);
    });
  }
}
function metadata(){
  const target=$('#note-metadata');if(!target)return;
  const trigger=target.querySelector('button');
  target.replaceChildren(node('p',metadataSource(paper?.libraryType,language,s().source)));
  if(!paper)return;
  target.append(node('p',paper.title),node('p',paper.creators.join('、')),node('p',String(paper.year??s().unknownYear)),node('p',paper.doi??''));
  if(paper.readingStatus)target.append(node('p',s().readingStatusLabel+'：'+(s().statusNames[paper.readingStatus]??paper.readingStatus)));
  if(trigger)target.append(trigger);
}
let typographyPanel=null;
function localize(){
  document.documentElement.lang=language;
  typographyPanel??=createTypographyPanel({button:$('#note-typography'),strings:()=>s().typography,initial:typography,save:localInfo?.local?saveTypography:null});
  typographyPanel.relabel();
  document.title=paper?.title??s().loading;
  for(const [id,key] of [['note-back','back'],['note-language-label','language'],['note-save','save'],['note-retry','retry'],['note-export','export'],['note-conflict-label','conflict'],['note-compare','compare'],['note-mine','mine'],['note-theirs','theirs']])$('#'+id).textContent=s()[key];
  $('#note-title').textContent=paper?.title??s().titleLoading;$('#note-title').title=paper?.title??'';
  $('#note-language').value=language;buildFields();buildSections();buildOutline();metadata();applySelection();update(editor.state);
}
$('#note-back').href='/projects/'+encodeURIComponent(from);
window.addEventListener('hashchange',()=>{const list=items();select(itemFromHash(location.hash,list),{writeHash:false});});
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
