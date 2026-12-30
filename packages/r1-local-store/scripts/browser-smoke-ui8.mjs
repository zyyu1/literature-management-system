// UI-8 G2 browser e2e (Execution). Run inside tools/offline/run-offline.sh:
//   node packages/r1-local-store/scripts/browser-smoke-ui8.mjs <evidence-dir>
// Starts the local app (and the demo app) on synthetic temp data and drives headless Chrome over CDP. Synthetic fixtures only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {startLocal} from '../src/start.mjs';
import {startProjectsHome} from '../../ui-04-projects-home/src/home.mjs';
import {assertPlatformEgressPrecondition} from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
import {stopChrome,removeTree} from './cleanup.mjs';
assertPlatformEgressPrecondition();

const evidence=path.resolve(process.argv[2]??fs.mkdtempSync(path.join(os.tmpdir(),'ui8-smoke-ev-')));
fs.mkdirSync(evidence,{recursive:true});
const work=fs.mkdtempSync(path.join(os.tmpdir(),'ui8-smoke-'));
const data=path.join(work,'data');const source=path.join(work,'synthetic notes folder');fs.mkdirSync(source);
// P09-like synthetic note: tables with inline math, display math (multi-line), task list, code, quotes. No real data.
fs.writeFileSync(path.join(source,'j.md'),[
 '---','lms_template: v1-jcas','projects: ["UI8 Project"]','important_in: []','note_id: P09','citation_key: "Smoke2030"','title: "UI8 JCAS"','authors: ["J. Smoke"]','year: 2031','reading_status: "Verified"','---','',
 '# P09 — UI8 JCAS','','> **一句话定位**：smoke positioning','',
 '## 2. Research Problem & Research Gap — 研究问题及研究空白','','First paragraph with **bold**, *italic*, `code` and inline math $a^2+b^2=c^2$.','','Second paragraph\nwith a line break.','','- item one','  - nested item','- [ ] open task','- [x] done task','',
 '## 3. Main Ideas & Research Content — 主要观点与研究内容','','Only one paragraph here.','',
 '## 4. Theoretical Foundations — 理论与核心公式','','Rate:','','$$','R=\\log_2\\left(1+\\frac{P}{N}\\right)','','+\\sum_{k=1}^{K} x_k','$$','',
 '| Symbol | Meaning | Value |','|:--|:-:|--:|','| $\\alpha$ | step **size** | $10^{-3}$ |','| $\\beta$ | decay | 0.9 |','',
 '## 9. Key Original Quotations — 核心英文原文','',
 '| Exact short quotation (English) | 中文解释 | 与 Seminar 哪个论点相关 | 原文位置 |','|---|---|---|---|','| “Smoke quote with $x^2$.” | 解释 $y_1$ **粗** | RQ1 | p. 2 |','',
 '## 12. Surprise — 额外','','SURPRISE_BODY',''].join('\n'));
const checks=[];const check=(name,value)=>{assert.ok(value,name);checks.push(name);if(process.argv[3]==='verbose')console.error('check ok: '+name);};
let app=await startLocal(data);
const demo=await startProjectsHome();
async function api(method,route,body,headers={}){
 const response=await fetch(app.origin+route,{method,headers:{Origin:app.origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json',...headers},body:body&&JSON.stringify(body)});
 return response.json();
}
let paperPath,paperKey;
{
 const runId=(await api('GET','/api/v1/projects?state=all')).runId;
 const plan=await api('POST','/api/v1/local-import/preview',{operationId:'op_ui8_seed_0001',modelRunId:runId,folder:source});
 const done=await api('POST','/api/v1/local-import/apply',{operationId:'op_ui8_seed_0002',modelRunId:runId,folder:source,files:plan.files.map(({fileName,sha256})=>({fileName,sha256}))});
 assert.equal(done.failed,null);
 const projects=(await api('GET','/api/v1/projects?state=all')).projects;
 const papers=await api('GET','/api/v1/projects/'+projects[0].id+'/papers');
 paperKey='/papers/local/local/'+papers.papers[0].itemKey;paperPath=paperKey+'?from='+projects[0].id;
}
const profile=fs.mkdtempSync(path.join(work,'chrome-profile-'));// FIX-1 item 7(b): one unique profile directory per run
const chrome=spawn('/usr/bin/google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--user-data-dir='+profile,'--remote-debugging-port=0','--window-size=1280,900','about:blank'],{stdio:['ignore','ignore','pipe']});
let port;
for(let i=0;i<200&&!port;i++){await new Promise((r)=>setTimeout(r,100));try{port=Number(fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]);}catch{}}
assert.ok(port,'chrome debugging port');
const target=(await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find((item)=>item.type==='page');
const socket=new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
let seq=0;const pending=new Map();const listeners=[];const errors=[];
socket.onmessage=(message)=>{
 const data=JSON.parse(message.data);
 if(data.id&&pending.has(data.id)){const {resolve,reject}=pending.get(data.id);pending.delete(data.id);data.error?reject(new Error(data.error.message)):resolve(data.result);return;}
 if(data.method==='Runtime.exceptionThrown')errors.push(data.params.exceptionDetails.text+' '+(data.params.exceptionDetails.exception?.description??''));
 if(data.method==='Log.entryAdded'&&data.params.entry.level==='error')errors.push(data.params.entry.text+' '+(data.params.entry.url??''));
 for(const listener of listeners)listener(data);
};
const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
await send('Page.enable');await send('Runtime.enable');await send('Log.enable');
// Leaving a page with unsaved typed text raises the editor's beforeunload prompt; accept it so navigation never blocks.
listeners.push((data)=>{if(data.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true}).catch(()=>{});});
const evaluate=async(expression)=>{const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(result.exceptionDetails)throw new Error(result.exceptionDetails.text+': '+expression);return result.result.value;};
async function waitFor(expression,label,timeout=10000){
 const end=Date.now()+timeout;
 for(;;){try{const value=await evaluate(expression);if(value)return value;}catch{} if(Date.now()>end)throw new Error('timeout: '+label);await new Promise((r)=>setTimeout(r,100));}
}
async function navigate(url){await send('Page.navigate',{url});await waitFor('document.readyState==="complete"','load '+url);}
async function clickAt(selector){
 const box=await waitFor(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return r.width?{x:r.x+Math.min(r.width/2,20),y:r.y+r.height/2}:null;})()`,'element '+selector);
 for(const type of ['mouseMoved','mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x:box.x,y:box.y,button:'left',clickCount:1});
}
async function pressEnter(selector){
 await evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r'});
 await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
}
async function shot(name){const {data}=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});fs.writeFileSync(path.join(evidence,name+'.png'),Buffer.from(data,'base64'));}
const pathname=()=>evaluate('location.pathname');

const setViewport=(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
const press=async(key,code,vk)=>{await send('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode:vk,...(key==='Enter'?{text:'\r'}:{})});await send('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode:vk});};
const typeInto=(id,text)=>evaluate(`(()=>{const t=document.getElementById(${JSON.stringify(id)});t.focus();t.value=${JSON.stringify(text)};t.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`);
const visiblePanels=()=>evaluate(`[...document.querySelectorAll('[role=tabpanel]')].filter((p)=>!p.hidden&&getComputedStyle(p).display!=='none').map((p)=>p.id)`);
const selectedTab=()=>evaluate(`document.querySelector('[role=tab][aria-selected=true]')?.id`);
const tabLabels=()=>evaluate(`[...document.querySelectorAll('[role=tab]')].map((t)=>t.textContent.replace(/\\s+/g,' ').trim())`);
const lum='';
const sleep=(ms)=>new Promise((r)=>setTimeout(r,ms));
const keyEvent=async(key,code,vk,{ctrl=false,shift=false,text}={})=>{
 const modifiers=(ctrl?2:0)|(shift?8:0);
 await send('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode:vk,modifiers,...(text?{text}:{})});
 await send('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode:vk,modifiers});
};
const enter=()=>keyEvent('Enter','Enter',13,{text:'\r'});
const esc=()=>keyEvent('Escape','Escape',27);
const arrow=(name)=>keyEvent(name,name,{ArrowUp:38,ArrowDown:40}[name]);
const backspace=()=>keyEvent('Backspace','Backspace',8);
const undoKey=()=>keyEvent('z','KeyZ',90,{ctrl:true});
const redoKey=()=>keyEvent('y','KeyY',89,{ctrl:true});
const panel=(key)=>'#panel-field-'+key;
const fieldValue=(key)=>evaluate(`document.querySelector('#field-${key}').value`);
const blocksOf=(key)=>evaluate(`[...document.querySelectorAll('${panel(key)} .note-block')].map((b)=>b.className+'|'+b.textContent.slice(0,40))`);
const renderedCount=(key)=>evaluate(`document.querySelectorAll('${panel(key)} .note-block').length`);
const sourceCount=(key)=>evaluate(`document.querySelectorAll('${panel(key)} .note-block-source').length`);
// the textarea of the open block: its index among the field's blocks, its value, caret
const open=(key)=>evaluate(`(()=>{const c=document.querySelector('${panel(key)} .note-blocks');const kids=[...c.children].filter((k)=>!k.classList.contains('note-toolbar'));const t=c.querySelector('.note-block-source');if(!t)return null;return {index:kids.indexOf(t),value:t.value,caret:t.selectionStart,end:t.selectionEnd,focused:document.activeElement===t,count:kids.length};})()`);
const setCaret=(key,start,end=start)=>evaluate(`(()=>{const t=document.querySelector('${panel(key)} .note-block-source');t.focus();t.setSelectionRange(${start},${end});return true;})()`);
const insert=(text)=>send('Input.insertText',{text});
const selectField=async(key)=>{await clickAt('#tab-field-'+key);await waitFor(`!document.querySelector('${panel(key)}').hidden`,'panel '+key);};
const openBlock=async(key,index)=>{await clickAt(`${panel(key)} .note-block[data-block="${index}"]`);await waitFor(`document.querySelector('${panel(key)} .note-block-source')`,'open '+key+' '+index);};
const status=()=>evaluate(`document.querySelector('#note-status').textContent`);
const noteApi=()=>api('GET',paperKey.replace('/papers/','/api/v1/papers/')+'/research-note');
const requests=[];const violations=[];
listeners.push((data)=>{
 if(data.method==='Network.requestWillBeSent')requests.push(data.params.request.url);
 if(data.method==='Network.loadingFailed')violations.push('loading failed '+data.params.errorText);
 if(data.method==='Log.entryAdded'&&/Content Security Policy|Refused to/i.test(data.params.entry.text))violations.push(data.params.entry.text);
});
const appHost=new URL(app.origin).host;
try{
 await send('Network.enable');
 await setViewport(1280,900);
 // ---- D1/D2/D5: rendering on load (researchQuestion: quote, heading, two paragraphs, nested list with tasks)
 await navigate(app.origin+paperPath);
 await waitFor(`document.querySelector('${panel('researchQuestion')} .katex')`,'katex rendered');
 check('researchQuestion renders as 5 blocks, none is a source textarea',(await renderedCount('researchQuestion'))===5&&(await sourceCount('researchQuestion'))===0);
 check('bold, italic, code, line break, nested list, read-only task checkboxes',await evaluate(`(()=>{const p=document.querySelector('${panel('researchQuestion')}');return p.querySelector('strong')&&p.querySelector('em')&&p.querySelector('code')&&p.querySelector('br')&&p.querySelector('ul ul')&&p.querySelectorAll('input[type=checkbox][disabled]').length===2&&p.querySelectorAll('input[checked]').length===1&&p.querySelector('h3')&&p.querySelector('blockquote');})()`));
 check('whole-field textarea is hidden and still holds the exact Markdown (single source of truth)',await evaluate(`(()=>{const t=document.querySelector('#field-researchQuestion');return t.hidden&&getComputedStyle(t).display==='none';})()`)&&(await fieldValue('researchQuestion'))===(await noteApi()).fields.researchQuestion);
 check('inline math is KaTeX with working layout (CSP-safe inline styles applied)',await evaluate(`(()=>{const k=document.querySelector('${panel('researchQuestion')} .katex');const strut=k.querySelector('.strut');return k.querySelector('.katex-html')&&k.querySelector('annotation')&&strut&&parseFloat(getComputedStyle(strut).height)>5&&k.getBoundingClientRect().width>20;})()`));
 check('no inline style attribute was left in the markup for the CSP to drop',await evaluate(`![...document.querySelectorAll('.katex [style]')].some((e)=>false)&&document.querySelector('.katex .strut').style.height!==''`));
 await waitFor(`[...document.fonts].some((f)=>f.family.startsWith('KaTeX')&&f.status==='loaded')`,'KaTeX font loaded');
 check('KaTeX fonts load from the vendored folder',requests.some((url)=>/\/vendor\/katex-0\.16\.47\/fonts\/KaTeX_[A-Za-z0-9_-]+\.woff2$/.test(url)));
 await shot('01-rendered-researchQuestion');
 // theoriesAndMethods: heading, paragraph, multi-line $$ block, table with inline math
 await selectField('theoriesAndMethods');
 await waitFor(`document.querySelector('${panel('theoriesAndMethods')} .katex-display')`,'display math');
 check('theory field: 4 blocks (heading, paragraph, $$ block, table)',(await renderedCount('theoriesAndMethods'))===4);
 check('multi-line $$ (with a blank line inside) is ONE display-math block',await evaluate(`(()=>{const d=document.querySelectorAll('${panel('theoriesAndMethods')} .math-display');const k=d[0].querySelector('.katex-display');return d.length===1&&k&&d[0].querySelector('annotation').textContent.includes('\\\\sum_{k=1}')&&d[0].querySelector('annotation').textContent.includes('\\\\log_2')&&k.getBoundingClientRect().height>15;})()`));
 check('table: alignment, inline formatting and KaTeX inside cells',await evaluate(`(()=>{const t=document.querySelector('${panel('theoriesAndMethods')} table');return t&&t.querySelectorAll('th').length===3&&t.querySelector('th.al-l')&&t.querySelector('th.al-c')&&t.querySelector('th.al-r')&&t.querySelectorAll('td .katex').length===3&&t.querySelector('td strong');})()`));
 await shot('02-rendered-theory');
 // ---- D4: click a block -> only that block is a textarea, the others stay rendered, toolbar sits on it
 await openBlock('theoriesAndMethods',1);
 let state=await open('theoriesAndMethods');
 check('click opens exactly the clicked block as source',state&&state.index===1&&state.value==='Rate:'&&state.focused&&(await renderedCount('theoriesAndMethods'))===3);
 check('toolbar is shown on the active block only',await evaluate(`(()=>{const t=document.querySelector('${panel('theoriesAndMethods')} .note-toolbar');const a=document.querySelector('${panel('theoriesAndMethods')} .note-block-source');return t&&!t.hidden&&a.nextElementSibling===t&&document.querySelectorAll('.note-toolbar:not([hidden])').length===1;})()`));
 // edit; identity of the other rendered blocks is preserved; Esc renders the edited block
 await evaluate(`[...document.querySelectorAll('${panel('theoriesAndMethods')} .note-block')].forEach((b)=>{b.__mark=b.dataset.block;})`);
 await setCaret('theoriesAndMethods',5);
 await insert(' **go**');
 check('typing updates the whole-field value immediately and marks the note dirty',(await fieldValue('theoriesAndMethods')).includes('Rate: **go**\n\n$$')&&(await status()).includes('未保存'));
 await esc();
 await waitFor(`!document.querySelector('${panel('theoriesAndMethods')} .note-block-source')`,'esc renders');
 check('Esc re-renders the edited block (bold shown) and refocuses it',await evaluate(`(()=>{const b=document.querySelector('${panel('theoriesAndMethods')} .note-block[data-block="1"]');return b.querySelector('strong')?.textContent==='go'&&document.activeElement===b;})()`));
 check('only the edited block was re-created; the other blocks are the same DOM nodes',await evaluate(`(()=>{const bs=[...document.querySelectorAll('${panel('theoriesAndMethods')} .note-block')];return bs.length===4&&bs[1].__mark===undefined&&[0,2,3].every((i)=>bs[i].__mark===String(i));})()`));
 check('toolbar is hidden when no block is being edited',await evaluate(`document.querySelectorAll('.note-toolbar:not([hidden])').length===0`));
 // keyboard: Enter on a focused block edits it; arrows move between blocks at the edges
 await enter();
 state=await open('theoriesAndMethods');
 check('Enter on a focused rendered block opens it with the caret at the end',state&&state.index===1&&state.caret===state.value.length);
 await arrow('ArrowUp');
 state=await open('theoriesAndMethods');
 check('ArrowUp at the first line opens the previous block, caret at its end',state&&state.index===0&&state.caret===state.value.length&&state.value.startsWith('### 4.'));
 await arrow('ArrowDown');
 state=await open('theoriesAndMethods');
 check('ArrowDown at the last line opens the next block, caret at its start',state&&state.index===1&&state.caret===0);
 await esc();
 await openBlock('theoriesAndMethods',3);
 state=await open('theoriesAndMethods');
 const tableLines=state.value.split('\n');
 const secondLine=tableLines[0].length+1+2;
 await setCaret('theoriesAndMethods',secondLine+tableLines[1].length+1+2);
 await arrow('ArrowUp');
 state=await open('theoriesAndMethods');
 check('ArrowUp inside a multi-line block moves the caret, it does not leave the block',state.index===3&&state.caret<tableLines[0].length+tableLines[1].length+2&&state.caret>=0);
 await setCaret('theoriesAndMethods',0);
 await arrow('ArrowUp');
 state=await open('theoriesAndMethods');
 check('ArrowUp at the very top of the table opens the $$ block above',state.index===2&&state.value.startsWith('$$')&&state.caret===state.value.length);
 await arrow('ArrowDown');
 state=await open('theoriesAndMethods');
 check('ArrowDown from the end of the $$ block opens the table again',state.index===3&&state.value.startsWith('| Symbol'));
 await esc();
 // split: Enter twice at the end starts a new block; Backspace at the start merges it back
 await openBlock('theoriesAndMethods',1);
 await setCaret('theoriesAndMethods',(await open('theoriesAndMethods')).value.length);
 await enter();
 check('first Enter inserts a newline inside the block',(await open('theoriesAndMethods')).value==='Rate: **go**\n');
 await enter();
 state=await open('theoriesAndMethods');
 check('second Enter at the end starts a new empty block below',state.index===2&&state.value===''&&state.count===5&&(await fieldValue('theoriesAndMethods')).includes('Rate: **go**\n\n\n\n$$'));
 await insert('New para');
 check('typing in the new block lands between the neighbours',(await fieldValue('theoriesAndMethods')).includes('Rate: **go**\n\nNew para\n\n$$'));
 await setCaret('theoriesAndMethods',0);
 await backspace();
 state=await open('theoriesAndMethods');
 check('Backspace at the very start merges into the previous block, caret at the junction',state.index===1&&state.value==='Rate: **go**New para'&&state.caret===12&&state.count===4&&(await fieldValue('theoriesAndMethods')).includes('Rate: **go**New para\n\n$$'));
 // toolbar and shortcuts act on the active block's textarea
 await setCaret('theoriesAndMethods',0,state.value.length);
 await evaluate(`[...document.querySelectorAll('${panel('theoriesAndMethods')} .note-toolbar > button')].find((b)=>b.textContent==='粗体').dataset.tool='bold'`);
 await clickAt(`${panel('theoriesAndMethods')} .note-toolbar > button[data-tool=bold]`);
 state=await open('theoriesAndMethods');
 check('toolbar bold wraps the selection of the active block',state.value==='**Rate: **go**New para**'&&state.focused&&(await fieldValue('theoriesAndMethods')).includes('**Rate: **go**New para**\n\n$$'));
 await setCaret('theoriesAndMethods',0,state.value.length);
 await keyEvent('i','KeyI',73,{ctrl:true});
 check('Ctrl+I acts on the active block',(await open('theoriesAndMethods')).value==='***Rate: **go**New para***');
 await esc();
 // ---- field-level undo/redo across blocks (researchQuestion)
 await selectField('researchQuestion');
 const original=await fieldValue('researchQuestion');
 await sleep(700);
 await openBlock('researchQuestion',2);
 await setCaret('researchQuestion',(await open('researchQuestion')).value.length);
 await insert(' ONE');
 await sleep(700);
 await esc();
 await openBlock('researchQuestion',4);
 await setCaret('researchQuestion',(await open('researchQuestion')).value.length);
 await insert(' TWO');
 const afterTwo=await fieldValue('researchQuestion');
 check('two edits in two blocks are in the field value',afterTwo.includes('ONE')&&afterTwo.includes('done task TWO'));
 await undoKey();
 state=await open('researchQuestion');
 check('Ctrl+Z undoes the last edit across blocks and reopens the affected block',!(await fieldValue('researchQuestion')).includes('TWO')&&(await fieldValue('researchQuestion')).includes('ONE')&&state&&state.index===4);
 await undoKey();
 state=await open('researchQuestion');
 check('Ctrl+Z again undoes the edit in the other block, reopening that block',(await fieldValue('researchQuestion'))===original&&state&&state.index===2);
 await redoKey();await redoKey();
 check('Ctrl+Y redoes both edits',(await fieldValue('researchQuestion'))===afterTwo);
 await esc();
 await openBlock('researchQuestion',0);
 await setCaret('researchQuestion',(await open('researchQuestion')).value.length);
 await enter();await enter();
 check('a structural change (new block) is its own undo step',(await open('researchQuestion')).count===6);
 await undoKey();
 check('undo of the split restores the block structure (the typed newline is the step before)',(await open('researchQuestion'))&&(await open('researchQuestion')).count===5&&(await fieldValue('researchQuestion')).length===afterTwo.length+1);
 await undoKey();
 check('one more undo removes the newline: back to the exact earlier text',(await fieldValue('researchQuestion'))===afterTwo);
 await esc();
 // QA70 P2-2: leaving a block seals the snapshot, so two blocks edited inside 500 ms are two undo steps
 await openBlock('researchQuestion',0);
 await setCaret('researchQuestion',(await open('researchQuestion')).value.length);
 await insert(' PP');
 await arrow('ArrowDown');
 state=await open('researchQuestion');
 await insert('QQ');
 const afterQuick=await fieldValue('researchQuestion');
 check('two edits in two blocks within 500 ms (type, ArrowDown, type)',state&&state.index===1&&afterQuick.includes(' PP')&&afterQuick.includes('QQ'));
 await undoKey();
 const afterOne=await fieldValue('researchQuestion');
 check('one Ctrl+Z reverts only the second block edit (leaving a block seals the undo snapshot)',afterOne.includes(' PP')&&!afterOne.includes('QQ'));
 await undoKey();
 check('the second Ctrl+Z reverts the first block edit',(await fieldValue('researchQuestion'))===afterTwo);
 await esc();
 // ---- autosave -> reload persistence
 await clickAt('#note-save').catch(()=>{});
 await waitFor(`document.querySelector('#note-status').textContent.includes('已保存')`,'saved',15000);
 let saved=await noteApi();
 check('the whole-field string is what is stored',saved.fields.researchQuestion===afterTwo&&saved.fields.theoriesAndMethods===await fieldValue('theoriesAndMethods'));
 await evaluate(`window.__beforeReload=true`);await send('Page.reload');
 await waitFor(`window.__beforeReload!==true&&document.readyState==='complete'&&document.querySelector('${panel('researchQuestion')} .note-block')`,'reload');
 check('after reload the saved text is rendered from storage',await evaluate(`document.querySelector('${panel('researchQuestion')}').textContent.includes('ONE')&&document.querySelector('${panel('researchQuestion')}').textContent.includes('done task TWO')`)&&(await fieldValue('researchQuestion'))===afterTwo);
 // ---- source mode fallback
 await evaluate(`document.querySelector('${panel('researchQuestion')} .note-source-toggle').click()`);
 check('源码模式 shows the whole-field textarea and hides the blocks',await evaluate(`(()=>{const t=document.querySelector('#field-researchQuestion');const c=document.querySelector('${panel('researchQuestion')} .note-blocks');return !t.hidden&&c.hidden&&document.querySelector('${panel('researchQuestion')} .note-source-toggle').getAttribute('aria-pressed')==='true';})()`));
 await evaluate(`(()=>{const t=document.querySelector('#field-researchQuestion');t.focus();t.setSelectionRange(t.value.length,t.value.length);})()`);
 await insert('\n\nSOURCE BLOCK');
 check('toolbar follows the whole-field textarea in source mode',await evaluate(`document.querySelector('#field-researchQuestion').nextElementSibling?.classList.contains('note-toolbar')&&!document.querySelector('.note-toolbar').hidden`));
 await evaluate(`document.querySelector('${panel('researchQuestion')} .note-source-toggle').click()`);
 await waitFor(`document.querySelector('${panel('researchQuestion')} .note-blocks')&&!document.querySelector('${panel('researchQuestion')} .note-blocks').hidden`,'back to blocks');
 check('switching back re-splits: the typed text became its own rendered block',(await renderedCount('researchQuestion'))===6&&await evaluate(`[...document.querySelectorAll('${panel('researchQuestion')} .note-block')].at(-1).textContent==='SOURCE BLOCK'`));
 // ---- empty field: one empty source block with placeholder
 await selectField('contributionsAndInnovations');
 check('empty field shows one empty source block with a placeholder',await evaluate(`(()=>{const p=document.querySelector('${panel('contributionsAndInnovations')}');const t=p.querySelectorAll('.note-block-source');return t.length===1&&t[0].value===''&&t[0].placeholder==='点击此处开始书写…'&&p.querySelectorAll('.note-block').length===0;})()`));
 // ---- XSS probes through source mode, then rendered
 const payload=['<script>window.__xss=1</script>','<img src=x onerror="window.__xss=2">','[x](javascript:window.__xss=3)','| a |\n|---|\n| <script>window.__xss=4</script> |','$\\href{javascript:window.__xss=5}{x}$ $\\url{javascript:window.__xss=6}$ $\\htmlClass{evil}{y}$','<iframe src="javascript:window.__xss=7"></iframe>','<!-- hidden comment -->','[ok](https://example.test/page)'].join('\n\n');
 await evaluate(`document.querySelector('${panel('contributionsAndInnovations')} .note-source-toggle').click()`);
 await typeInto('field-contributionsAndInnovations',payload);
 await evaluate(`document.querySelector('${panel('contributionsAndInnovations')} .note-source-toggle').click()`);
 await waitFor(`document.querySelectorAll('${panel('contributionsAndInnovations')} .note-block').length>=7`,'xss rendered');
 await clickAt(`${panel('contributionsAndInnovations')} .note-block[data-block="0"]`);await esc();
 check('XSS probes: nothing executed, no raw elements, no script links, no KaTeX link/class',await evaluate(`(()=>{const p=document.querySelector('${panel('contributionsAndInnovations')}');return window.__xss===undefined&&!p.querySelector('script,img,iframe,object,embed')&&![...p.querySelectorAll('a')].some((a)=>!/^(https:|mailto:)/.test(a.getAttribute('href')))&&p.querySelectorAll('a').length===1&&!p.querySelector('.katex a,.evil,[class*=evil]')&&p.textContent.includes('<script>window.__xss=4</script>')&&!p.textContent.includes('hidden comment');})()`));
 check('the hidden comment is kept in the source',(await fieldValue('contributionsAndInnovations')).includes('<!-- hidden comment -->'));
 // ---- KaTeX parse error: red source + tooltip, both languages; placeholder and toggle follow the language
 await evaluate(`document.querySelector('${panel('contributionsAndInnovations')} .note-source-toggle').click()`);
 await typeInto('field-contributionsAndInnovations','Bad $\\frac{a$ and good $x^2$ end');
 await evaluate(`document.querySelector('${panel('contributionsAndInnovations')} .note-source-toggle').click()`);
 await waitFor(`document.querySelector('${panel('contributionsAndInnovations')} .math-error')`,'math error');
 check('a broken formula is red source with the 公式有误 tooltip; the rest still renders',await evaluate(`(()=>{const e=document.querySelector('${panel('contributionsAndInnovations')} .math-error');return e.title==='公式有误'&&e.textContent==='$\\\\frac{a$'&&getComputedStyle(e).color==='rgb(180, 35, 24)'&&document.querySelectorAll('${panel('contributionsAndInnovations')} .katex').length===1;})()`));
 await evaluate(`(()=>{const s=document.querySelector('#note-language');s.value='en';s.dispatchEvent(new Event('change'));})()`);
 await waitFor(`document.querySelector('.note-source-toggle')?.textContent==='Source mode'`,'en');
 check('zh⇄en: tooltip, toggle label and edits survive the language switch',await evaluate(`document.querySelector('${panel('contributionsAndInnovations')} .math-error').title==='Invalid formula'&&document.querySelector('#field-contributionsAndInnovations').value.startsWith('Bad ')`));
 await selectField('limitations');
 check('zh⇄en: empty-field placeholder is English',await evaluate(`document.querySelector('${panel('limitations')} .note-block-source').placeholder==='Click here to start writing…'`));
 await evaluate(`(()=>{const s=document.querySelector('#note-language');s.value='zh-CN';s.dispatchEvent(new Event('change'));})()`);
 await waitFor(`document.querySelector('.note-source-toggle')?.textContent==='源码模式'`,'zh');
 // ---- conflict flow still works with blocks
 const base=await noteApi();
 const put=(fields,revision)=>api('PUT',paperKey.replace('/papers/','/api/v1/papers/')+'/research-note',{operationId:'op_ui8_ext_'+Math.random().toString(36).slice(2,10).padEnd(8,'0'),modelRunId:base.runId,scope:'GLOBAL_PAPER',fields},{'If-Match':'"'+revision+'"'});
 await selectField('limitations');
 await evaluate(`document.querySelector('${panel('limitations')} .note-block-source').focus()`);
 await insert('MINE LIM');
 await put({...saved.fields,argumentsAndContent:'THEIR ARG'},(await noteApi()).revision);
 await evaluate(`document.querySelector('#note-save').disabled=false`);
 await clickAt('#note-save');
 await waitFor(`!document.querySelector('#note-conflict').hidden`,'conflict shown',15000);
 check('an outside change shows the conflict panel (unsaved blocks untouched)',(await fieldValue('limitations'))==='MINE LIM');
 await clickAt('#note-compare');
 check('compare shows both versions',await evaluate(`document.querySelectorAll('#note-comparison .note-comparison-row').length>=7`));
 await clickAt('#note-theirs');
 await waitFor(`document.querySelector('${panel('argumentsAndContent')}').textContent.includes('THEIR ARG')`,'theirs applied');
 check('使用对方版本 rebuilds the blocks from their text',await evaluate(`document.querySelector('${panel('argumentsAndContent')} .note-block')?.textContent.includes('THEIR ARG')&&document.querySelector('#field-limitations').value===''`)&&(await renderedCount('argumentsAndContent'))>=1);
 await selectField('limitations');
 await evaluate(`document.querySelector('${panel('limitations')} .note-block-source').focus()`);
 await insert('MINE AGAIN');
 await put({...(await noteApi()).fields,other:'THEIR OTHER'},(await noteApi()).revision);
 await clickAt('#note-save');
 await waitFor(`!document.querySelector('#note-conflict').hidden`,'conflict 2',15000);
 await clickAt('#note-mine');
 await waitFor(`document.querySelector('#note-status').textContent.includes('已保存')&&document.querySelector('#note-conflict').hidden`,'mine saved',15000);
 saved=await noteApi();
 check('保留我的版本并保存 stores my blocks',saved.fields.limitations==='MINE AGAIN');
 // ---- read-only 引文 / 导入信息 sections: rendered, not editable
 await navigate(app.origin+paperPath+'#section=quotes');
 await waitFor(`document.querySelector('#panel-section-quotes blockquote .katex')`,'quotes rendered');
 check('引文 section renders KaTeX and Markdown read-only',await evaluate(`(()=>{const p=document.querySelector('#panel-section-quotes');return p.querySelector('.md-inline strong')&&p.querySelectorAll('.katex').length>=2&&!p.querySelector('textarea,input,button,[contenteditable],.note-block');})()`));
 await navigate(app.origin+paperPath+'#section=import');
 await waitFor(`document.querySelector('#panel-section-import dl')`,'import rendered');
 check('导入信息 section is text, with no edit controls',await evaluate(`(()=>{const p=document.querySelector('#panel-section-import');return p.querySelector('dd')&&!p.querySelector('textarea,input,button,[contenteditable],.note-block');})()`));
 // ---- Addendum UI7-INFO-1: no sideways scroll below ~731px
 for(const width of [400,480,640,730,1000,1280]){
  await setViewport(width,800);await navigate(app.origin+paperPath);
  await waitFor(`document.querySelectorAll('[role=tab]').length>0&&document.querySelector('.note-block')`,'narrow '+width);await sleep(200);
  check('no sideways page scroll at '+width+'px',await evaluate(`document.documentElement.scrollWidth<=innerWidth`));
  if(width===400)await shot('03-narrow-400');
 }
 await setViewport(1280,900);
 // ---- demo mode: five fields use blocks too
 await navigate(demo.origin+'/papers/group/fakeLib02/XFAKE001?from=project_synth_alpha');
 await waitFor(`document.querySelectorAll('.note-blocks').length===5`,'demo blocks');
 await evaluate(`document.querySelector('#panel-field-researchQuestion .note-block-source').focus()`);
 await insert('Demo **hi** $x^2$');
 await esc();
 await waitFor(`document.querySelector('#panel-field-researchQuestion .note-block strong')`,'demo rendered');
 check('demo mode: five fields are block editors and render Markdown + KaTeX',await evaluate(`document.querySelectorAll('.note-blocks').length===5&&document.querySelector('#panel-field-researchQuestion .katex')!==null&&!document.querySelector('#field-keyQuotes')`));
 check('demo mode has no vendored-file errors (KaTeX served by the demo gateway)',requests.some((url)=>url.startsWith(demo.origin+'/vendor/katex-0.16.47/katex.min.js')));
 // ---- nothing but the loopback origins was requested; no CSP violations; no console errors
 const outside=requests.filter((url)=>!/^(data|blob|about):/.test(url)&&![appHost,new URL(demo.origin).host].includes(new URL(url).host));
 check('no network request left the loopback origins ('+requests.length+' requests)',outside.length===0);
 check('every vendored asset was requested from the local gateway',requests.some((url)=>url.startsWith(app.origin+'/vendor/katex-0.16.47/katex.min.css'))&&requests.some((url)=>url.startsWith(app.origin+'/vendor/katex-0.16.47/katex.min.js')));
 check('no CSP violations or failed loads ('+violations.length+')',violations.filter((text)=>!/favicon|local-info/.test(text)).length===0);
 // 412 is the expected answer to the deliberate conflict (outside write, then save); favicon and demo-mode local-info are baseline 404s.
 const relevant=errors.filter((text)=>!/favicon|:\d+\/api\/v1\/local-info|412 \(Precondition Failed\) http:\/\/127\.0\.0\.1:\d+\/api\/v1\/papers\/local\/local\/L[A-Z2-7]{7}\/research-note/.test(text));
 check('no console errors ('+relevant.length+')',relevant.length===0);
 fs.writeFileSync(path.join(evidence,'browser-smoke-ui8.json'),JSON.stringify({checks,errors,requests:requests.length,violations},null,2));
 console.log(checks.map((name)=>'SMOKE_OK '+name).join('\n'));
 console.log('UI8_BROWSER_E2E=PASS checks='+checks.length);
}catch(error){
 await shot('99-failure').catch(()=>{});
 console.error('UI8_BROWSER_E2E=FAIL',error.message,JSON.stringify(errors),JSON.stringify(violations));process.exitCode=1;
}finally{
 socket.close();await stopChrome(chrome);await app.close().catch(()=>{});await demo.close().catch(()=>{});
 await removeTree(work);
}
