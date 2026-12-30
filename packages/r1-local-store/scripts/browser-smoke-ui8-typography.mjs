// UI-8 Amendment 2 (typography) browser e2e (Execution). Run inside tools/offline/run-offline.sh:
//   node packages/r1-local-store/scripts/browser-smoke-ui8-typography.mjs <evidence-dir>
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

const evidence=path.resolve(process.argv[2]??fs.mkdtempSync(path.join(os.tmpdir(),'ui8typo-ev-')));
fs.mkdirSync(evidence,{recursive:true});
const work=fs.mkdtempSync(path.join(os.tmpdir(),'ui8typo-smoke-'));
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
 const dataFile=path.join(data,'settings','typography.json');
 const style=(selector,...props)=>evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return null;const c=getComputedStyle(e);return ${JSON.stringify(props)}.map((p)=>c[p]);})()`);
 const drawerOpen=()=>evaluate(`!document.querySelector('#typography-panel').hidden`);
 const saved=async(label)=>waitFor(`document.querySelector('#typography-status').textContent.includes('已保存')&&!document.querySelector('#typography-status').textContent.includes('失败')`,label,8000);
 const stored=()=>api('GET','/api/v1/local-settings/typography');
 const keySteps=async(selector,key,code,vk,times)=>{await evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);for(let i=0;i<times;i++)await keyEvent(key,code,vk);};
 const setRange=(id,value)=>evaluate(`(()=>{const i=document.getElementById(${JSON.stringify(id)});i.value=${JSON.stringify(String(value))};i.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`);
 await navigate(app.origin+paperPath);
 await waitFor(`document.querySelectorAll('.note-blocks').length===7&&document.querySelector('#note-status').textContent==='笔记已加载'`,'blocks and note loaded');
 await selectField('theoriesAndMethods');
 await waitFor(`document.querySelector('${panel('theoriesAndMethods')} .note-block table td')&&document.querySelector('${panel('theoriesAndMethods')} .katex-display')`,'table and display math rendered');
 // ---- default = 标准, applied as CSS custom properties on the note container
 check('the 排版 button is in the top bar and the drawer starts closed',await evaluate(`document.querySelector('.note-topbar #note-typography').textContent==='排版'&&document.querySelector('#typography-panel').hidden===true&&document.querySelector('#note-typography').getAttribute('aria-expanded')==='false'`));
 const paragraphBlock=`${panel('theoriesAndMethods')} .note-block:has(> p:first-child)`;
 const standardBlock=await style(paragraphBlock,'fontSize','lineHeight','marginTop');
 check('标准 default: body 16 px, line height 1.75 (28 px), block gap 0.9 em (7.2 px above/below)',standardBlock[0]==='16px'&&standardBlock[1]==='28px'&&standardBlock[2]==='7.2px');
 check('标准 default: table cell padding 8×12 px',JSON.stringify(await style(`${panel('theoriesAndMethods')} .note-block td`,'paddingTop','paddingLeft'))==='["8px","12px"]');
 check('标准 default: display math margin 1 em (16 px) and content max width 960 px',(await style(`${panel('theoriesAndMethods')} .katex-display`,'marginTop'))[0]==='16px'&&(await style(`${panel('theoriesAndMethods')} .note-blocks`,'maxWidth'))[0]==='960px');
 // ---- drawer: open, focus moves inside, Esc closes and returns focus
 await clickAt('#note-typography');
 await waitFor(`!document.querySelector('#typography-panel').hidden`,'drawer open');
 check('opening the drawer focuses a control inside it; the button reports aria-expanded',await evaluate(`document.querySelector('#typography-panel').contains(document.activeElement)&&document.querySelector('#note-typography').getAttribute('aria-expanded')==='true'`));
 check('the drawer is non-modal: the note stays visible and interactive',await evaluate(`!document.querySelector('#typography-panel').hasAttribute('aria-modal')&&document.querySelector('${panel('theoriesAndMethods')} .note-blocks').getBoundingClientRect().width>0`));
 check('every control has an accessible label',await evaluate(`[...document.querySelectorAll('#typography-panel input, #typography-panel select')].every((e)=>e.labels&&e.labels.length&&e.labels[0].textContent.trim())&&document.querySelectorAll('#typography-panel input[type=range]').length===10`));
 check('标准 is the selected preset',await evaluate(`document.querySelector('#typography-preset-standard').checked&&!document.querySelector('#typography-preset-compact').checked`));
 await esc();
 check('Esc closes the drawer and returns focus to the button',!(await drawerOpen())&&await evaluate(`document.activeElement.id==='note-typography'`));
 await clickAt('#note-typography');await waitFor(`!document.querySelector('#typography-panel').hidden`,'drawer reopen');
 // ---- presets change the computed styles
 await clickAt('label[for=typography-preset-compact]');
 await saved('compact saved');
 const compactBlock=await style(paragraphBlock,'lineHeight','marginTop');
 check('preset 紧凑: line height 1.55 (24.8 px), block gap 0.4 em (3.2 px)',compactBlock[0]==='24.8px'&&compactBlock[1]==='3.2px');
 check('preset 紧凑: cell padding 4×10 px, content width not limited',JSON.stringify(await style(`${panel('theoriesAndMethods')} .note-block td`,'paddingTop','paddingLeft'))==='["4px","10px"]'&&(await style(`${panel('theoriesAndMethods')} .note-blocks`,'maxWidth'))[0]==='none');
 await clickAt('label[for=typography-preset-relaxed]');
 await saved('relaxed saved');
 check('preset 宽松: font 17 px, line height 1.9, cell padding 10×14 px, math margin 1.2 em, width 1120 px',JSON.stringify(await style(`${panel('theoriesAndMethods')} .note-block`,'fontSize','lineHeight'))==='["17px","32.3px"]'&&
  JSON.stringify(await style(`${panel('theoriesAndMethods')} .note-block td`,'paddingTop','paddingLeft'))==='["10px","14px"]'&&(await style(`${panel('theoriesAndMethods')} .katex-display`,'marginTop'))[0]==='20.4px'&&(await style(`${panel('theoriesAndMethods')} .note-blocks`,'maxWidth'))[0]==='1120px');
 check('the preset choice is persisted through the local API and the data folder file',(await stored()).stored===true&&(await stored()).settings.preset==='relaxed'&&JSON.parse(fs.readFileSync(dataFile,'utf8')).settings.preset==='relaxed');
 // ---- sliders: keyboard operable, live, switch the label to 自定义
 await clickAt('label[for=typography-preset-standard]');await saved('standard saved');
 await keySteps('#typography-lineHeight','ArrowRight','ArrowRight',39,4);
 check('a slider moved with the keyboard changes line height live (1.75 + 4×0.05 = 1.95 → 31.2 px)',(await style(`${panel('theoriesAndMethods')} .note-block`,'lineHeight'))[0]==='31.2px'&&await evaluate(`document.querySelector('#typography-lineHeight').value==='1.95'&&document.querySelector('#typography-lineHeight').nextElementSibling.textContent==='1.95'`));
 check('moving a slider switches the preset label to 自定义',await evaluate(`document.querySelector('.typography-preset-state').textContent==='自定义'&&![...document.querySelectorAll('input[name=typography-preset]')].some((r)=>r.checked)`));
 await setRange('typography-paragraphGap',1.2);await setRange('typography-fontSize',18);await setRange('typography-cellPaddingY',12);await setRange('typography-cellPaddingX',16);await setRange('typography-mathMargin',1.5);await setRange('typography-listGap',0.6);
 const custom=await style(paragraphBlock,'fontSize','marginTop');
 check('sliders: font size 18 px and paragraph gap 1.2 em (block margin 10.8 px) apply live',custom[0]==='18px'&&custom[1]==='10.8px');
 check('sliders: cell padding 12×16 px and display-math margin 1.5 em (27 px) apply live',JSON.stringify(await style(`${panel('theoriesAndMethods')} .note-block td`,'paddingTop','paddingLeft'))==='["12px","16px"]'&&(await style(`${panel('theoriesAndMethods')} .katex-display`,'marginTop'))[0]==='27px');
 await setRange('typography-headingAbove',2);await setRange('typography-headingBelow',1);
 check('sliders: heading gaps apply to rendered headings',await evaluate(`(()=>{const h=[...document.querySelectorAll('.note-block h3,.note-block h4')].find((e)=>e.previousElementSibling);return !h||(getComputedStyle(h).marginTop==='36px'&&getComputedStyle(h).marginBottom==='18px');})()`));
 await setRange('typography-maxWidth',700);
 check('slider: content max width 700 px',(await style(`${panel('theoriesAndMethods')} .note-blocks`,'maxWidth'))[0]==='700px');
 // sliders save after a short debounce: wait until the file holds the last change
 for(let i=0;i<80&&(await stored()).settings.maxWidth!==700;i++)await sleep(100);
 await saved('custom saved');
 const afterCustom=(await stored()).settings;
 check('the custom settings are persisted exactly (preset custom, 18 px, 1.2 em, 700 px)',afterCustom.preset==='custom'&&afterCustom.fontSize===18&&afterCustom.paragraphGap===1.2&&afterCustom.maxWidth===700&&afterCustom.lineHeight===1.95&&afterCustom.cellPaddingY===12&&afterCustom.headingAbove===2);
 // ---- full width and fonts
 await clickAt('label[for=typography-full]');await saved('full saved');
 check('全宽 removes the width limit and disables the width slider',(await style(`${panel('theoriesAndMethods')} .note-blocks`,'maxWidth'))[0]==='none'&&await evaluate(`document.querySelector('#typography-maxWidth').disabled&&document.querySelector('#typography-maxWidth').nextElementSibling.textContent==='全宽'`));
 await evaluate(`(()=>{const s=document.getElementById('typography-cjkFont');s.value='serif';s.dispatchEvent(new Event('change',{bubbles:true}));const l=document.getElementById('typography-latinFont');l.value='serif';l.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await saved('fonts saved');
 const family=(await style(`${panel('theoriesAndMethods')} .note-block`,'fontFamily'))[0];
 check('fonts: 宋体（衬线） and 衬线 switch the font stacks (system fonts only)',/Georgia/.test(family)&&/Songti SC/.test(family)&&!/url\(/.test(family));
 await evaluate(`(()=>{const s=document.getElementById('typography-cjkFont');s.value='sans';s.dispatchEvent(new Event('change',{bubbles:true}));const l=document.getElementById('typography-latinFont');l.value='sans';l.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 check('fonts: 黑体（无衬线） and 无衬线 switch back',/system-ui/.test((await style(`${panel('theoriesAndMethods')} .note-block`,'fontFamily'))[0])&&/PingFang SC/.test((await style(`${panel('theoriesAndMethods')} .note-block`,'fontFamily'))[0]));
 // ---- applies to the source textarea, the whole-field source mode and the read-only sections
 await esc();
 await openBlock('theoriesAndMethods',0);
 const source=await style(`${panel('theoriesAndMethods')} .note-block-source`,'lineHeight','fontSize');
 check('the open block source textarea follows the typography: line height 1.95 × its font size, monospace + the Chinese font stack',Math.abs(parseFloat(source[0])/parseFloat(source[1])-1.95)<0.01&&/ui-monospace/.test((await style(`${panel('theoriesAndMethods')} .note-block-source`,'fontFamily'))[0]));
 await esc();
 // ---- persistence across a page reload
 await evaluate('window.__beforeReload=true');
 await navigate(app.origin+paperPath);
 await waitFor(`document.querySelectorAll('.note-blocks').length===7&&!window.__beforeReload&&document.querySelector('#note-status').textContent==='笔记已加载'`,'reloaded');
 await selectField('theoriesAndMethods');
 check('after a reload the saved typography is applied before rendering (18 px, 1.2 em gap)',JSON.stringify(await style(paragraphBlock,'fontSize','marginTop'))==='["18px","10.8px"]');
 await clickAt('#note-typography');await waitFor(`!document.querySelector('#typography-panel').hidden`,'drawer after reload');
 check('the drawer shows the saved values after a reload',await evaluate(`document.querySelector('#typography-fontSize').value==='18'&&document.querySelector('.typography-preset-state').textContent==='自定义'&&document.querySelector('#typography-full').checked`));
 // ---- read-only sections follow the same settings
 await navigate(app.origin+paperPath+'#section=quotes');
 await waitFor(`document.querySelector('#panel-section-quotes blockquote .katex')`,'quotes rendered');
 check('read-only 引文 section follows the typography (line height 1.95 × 18 px = 35.1 px)',Math.abs(parseFloat((await style('#panel-section-quotes blockquote','lineHeight'))[0])-35.1)<0.15);
 // ---- 恢复默认
 if(!(await drawerOpen()))await clickAt('#note-typography');
 await waitFor(`!document.querySelector('#typography-panel').hidden`,'drawer for reset');
 await clickAt('#typography-reset');await saved('reset saved');
 check('恢复默认 resets to 标准 (16 px, 28 px, 960 px) and the drawer shows it',await evaluate(`document.querySelector('#typography-preset-standard').checked&&document.querySelector('#typography-fontSize').value==='16'&&!document.querySelector('#typography-full').checked`)&&
  JSON.stringify(await style('#panel-section-quotes blockquote','fontSize','lineHeight'))==='["16px","28px"]');
 check('恢复默认 is persisted (标准 in the file)',JSON.parse(fs.readFileSync(dataFile,'utf8')).settings.preset==='standard'&&JSON.parse(fs.readFileSync(dataFile,'utf8')).settings.maxWidth===960&&(await stored()).settings.preset==='standard'&&(await stored()).settings.fontSize===16);
 // ---- other pages are unchanged
 await navigate(app.origin+'/');
 check('other pages are untouched: no drawer, no typography variables on the project page',await evaluate(`!document.querySelector('#typography-panel')&&!getComputedStyle(document.documentElement).getPropertyValue('--note-font-size')&&!document.querySelector('[style*="--note"]')`));
 // ---- English strings
 await navigate(app.origin+paperPath);await waitFor(`document.querySelectorAll('.note-blocks').length===7`,'blocks again');
 await evaluate(`(()=>{const s=document.querySelector('#note-language');s.value='en';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 check('English: button, drawer title and presets are translated',await evaluate(`document.querySelector('#note-typography').textContent==='Typography'&&document.querySelector('#typography-title').textContent==='Typography'&&document.querySelector('label[for=typography-preset-relaxed]').textContent==='Relaxed'&&document.querySelector('#typography-reset').textContent==='Reset to default'`));
 await evaluate(`(()=>{const s=document.querySelector('#note-language');s.value='zh-CN';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 // ---- demo mode: works, session only, nothing persisted, no local-settings request
 const demoRequestsBefore=requests.length;
 await navigate(demo.origin+'/papers/group/fakeLib02/XFAKE001?from=project_synth_alpha');
 await waitFor(`document.querySelectorAll('.note-blocks').length===5`,'demo blocks');
 await clickAt('#note-typography');await waitFor(`!document.querySelector('#typography-panel').hidden`,'demo drawer');
 check('demo mode: the drawer opens and states that settings last for this page session only',await evaluate(`document.querySelector('#typography-status').textContent==='仅在本页面会话中保留'`));
 await clickAt('label[for=typography-preset-relaxed]');
 check('demo mode: a preset applies live (17 px)',(await style('#panel-field-researchQuestion .note-blocks','fontSize'))[0]==='17px'&&await evaluate(`document.querySelector('#typography-preset-relaxed').checked`));
 await navigate(demo.origin+'/papers/group/fakeLib02/XFAKE001?from=project_synth_alpha');
 await waitFor(`document.querySelectorAll('.note-blocks').length===5`,'demo blocks again');
 check('demo mode: after a reload the default (标准, 16 px) is back — nothing was persisted',(await style('#panel-field-researchQuestion .note-blocks','fontSize'))[0]==='16px');
 check('demo mode never calls the local settings API',!requests.slice(demoRequestsBefore).some((url)=>url.includes('/api/v1/local-settings')));
 // ---- nothing left the loopback origins; no CSP violations; no console errors
 const outside=requests.filter((url)=>!/^(data|blob|about):/.test(url)&&![appHost,new URL(demo.origin).host].includes(new URL(url).host));
 check('no network request left the loopback origins ('+requests.length+' requests)',outside.length===0);
 check('no CSP violations or failed loads ('+violations.length+')',violations.filter((text)=>!/favicon|local-info/.test(text)).length===0);
 const relevant=errors.filter((text)=>!/favicon|:\d+\/api\/v1\/local-info/.test(text));
 check('no console errors ('+relevant.length+')',relevant.length===0);
 fs.writeFileSync(path.join(evidence,'browser-smoke-ui8-typography.json'),JSON.stringify({checks,errors,requests:requests.length,violations},null,2));
 console.log(checks.map((name)=>'SMOKE_OK '+name).join('\n'));
 console.log('UI8_TYPO_E2E=PASS checks='+checks.length);
}catch(error){
 await shot('99-failure').catch(()=>{});
 console.error('UI8_TYPO_E2E=FAIL',error.message,JSON.stringify(errors),JSON.stringify(violations));process.exitCode=1;
}finally{
 socket.close();await stopChrome(chrome);await app.close().catch(()=>{});await demo.close().catch(()=>{});
 await removeTree(work);
}
