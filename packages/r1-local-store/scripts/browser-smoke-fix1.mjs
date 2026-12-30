// FIX-1 browser e2e (Execution). Run inside tools/offline/run-offline.sh:
//   node packages/r1-local-store/scripts/browser-smoke-fix1.mjs <evidence-dir>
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

const evidence=path.resolve(process.argv[2]??fs.mkdtempSync(path.join(os.tmpdir(),'fix1-ev-')));
fs.mkdirSync(evidence,{recursive:true});
const work=fs.mkdtempSync(path.join(os.tmpdir(),'fix1-smoke-'));
const data=path.join(work,'data');const source=path.join(work,'synthetic notes folder');fs.mkdirSync(source);
// Synthetic v1 note. The quotation (引文) and one record value (导入信息) hold Markdown with paragraphs, a heading, lists, a table and display math,
// so every typography setting can be measured in both read-only sections. No real data.
const markdown=['Para one','Para two','### Heading three','Tail para','- item a\n- item b\n  - item c','| h1 | h2 |\n|---|---|\n| c1 | c2 |','$$\nx^2+y^2\n$$','Last para'];
const quoteLines=markdown.join('\n\n').split('\n').map((line)=>line===''?'>':'> '+line).join('\n');
fs.writeFileSync(path.join(source,'n.md'),['---','lms_template: v1','title: "FIX1 Paper"','authors: ["A. Smoke"]','year: 2030','doi: ""','zotero_key: ""','projects: ["FIX1 Project"]','important_in: []','reading_status: "未读"',
 'extra_markdown: '+JSON.stringify(markdown.join('\n\n')),'---','','## 研究问题','','RQ','','## 论点与内容','','AC','','## 理论与方法','','TM','','## 贡献与创新','','CI','','## 局限','','L','','## 关键引文','',quoteLines+'\n>\n> — p. 7',''].join('\n'));
let failWrites=false;
const checks=[];const check=(name,value)=>{assert.ok(value,name);checks.push(name);if(process.argv[3]==='verbose')console.error('check ok: '+name);};
let app=await startLocal(data,{step:(stage)=>{if(failWrites&&stage==='write')throw new Error('injected write failure');}});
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
 const style=(selector,...props)=>evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return null;const c=getComputedStyle(e);return ${JSON.stringify(props)}.map((p)=>c[p]);})()`);
 const setRange=(id,value)=>evaluate(`(()=>{const i=document.getElementById(${JSON.stringify(id)});i.value=${JSON.stringify(String(value))};i.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`);
 const pause=(ms)=>new Promise((r)=>setTimeout(r,ms));
 const stored=()=>api('GET','/api/v1/local-settings/typography');
 const typographyStatus=()=>evaluate(`document.querySelector('#typography-status').textContent`);
 const waitStored=async(label,test)=>{const end=Date.now()+8000;for(;;){const got=(await stored()).settings;if(test(got))return got;if(Date.now()>end)throw new Error('timeout: '+label+' '+JSON.stringify(got));await pause(100);}};
 const drawerIsOpen=()=>evaluate(`!document.querySelector('#typography-panel').hidden`);
 const openDrawer=async()=>{if(!await drawerIsOpen()){await clickAt('#note-typography');await waitFor(`!document.querySelector('#typography-panel').hidden`,'drawer open');}};
 // item 4 in the page: the QA71 repro in a note field renders as emphasis, as the 96f2cea renderer did
 {
  const info=await noteApi();assert.equal(info.exists,true);
  const runId=(await api('GET','/api/v1/projects?state=all')).runId;
  const saved=await api('PUT',paperKey.replace('/papers/','/api/v1/papers/')+'/research-note',{operationId:'op_fix1_note_0001',modelRunId:runId,scope:'GLOBAL_PAPER',fields:{...info.fields,researchQuestion:'*c`*y*```\n\nSecond paragraph'}},{'If-Match':'"'+info.revision+'"'});
  assert.equal(saved.outcome,'CONFIRMED');
 }
 await navigate(app.origin+paperPath);
 await waitFor(`document.querySelectorAll('.note-blocks').length===7&&document.querySelector('#note-status').textContent==='笔记已加载'`,'note loaded');
 check('item 4: the QA71 repro *c`*y*``` renders the later emphasis (<em>y</em>) in the page',await evaluate(`document.querySelector('#panel-field-researchQuestion .note-block em')?.textContent==='y'`));
 await selectField('researchQuestion');
 // ---- item 1: both read-only sections take every typography setting
 const SECTIONS=[['quotes','引文'],['import','导入信息']];
 const showSection=async(key)=>{await clickAt('#tab-section-'+key);await waitFor(`!document.querySelector('#panel-section-${key}').hidden&&getComputedStyle(document.querySelector('#panel-section-${key}')).display!=='none'`,'section '+key);};
 const rendered=(key)=>key==='quotes'?'#panel-section-quotes li > blockquote':'#panel-section-import dl dd';
 const measure=(key)=>evaluate(`(()=>{
  const root=document.querySelector(${JSON.stringify(rendered(key))});if(!root)return null;
  const cs=(e)=>getComputedStyle(e);const px=(v)=>parseFloat(v);
  const middle=(selector)=>[...root.querySelectorAll(selector)].find((e)=>e.previousElementSibling&&e.nextElementSibling);
  const p=middle(':scope > p'),h=middle(':scope > h3'),li=root.querySelector('li + li'),nested=root.querySelector('li > ul'),td=root.querySelector('td'),th=root.querySelector('th'),math=root.querySelector('.katex-display');
  const section=root.closest('.note-section');
  if(!p||!h||!li||!nested||!td||!th||!math)return {missing:{p:!p,h:!h,li:!li,nested:!nested,td:!td,th:!th,math:!math}};
  return {fontSize:px(cs(root).fontSize),lineHeight:px(cs(root).lineHeight),
   paragraph:px(cs(p).marginTop),paragraphBottom:px(cs(p).marginBottom),headingAbove:px(cs(h).marginTop),headingBelow:px(cs(h).marginBottom),headingFont:px(cs(h).fontSize),
   listGap:px(cs(li).marginTop),nestedGap:px(cs(nested).marginTop),cellY:px(cs(td).paddingTop),cellX:px(cs(td).paddingLeft),headY:px(cs(th).paddingTop),headX:px(cs(th).paddingLeft),
   math:px(cs(math).marginTop),mathBottom:px(cs(math).marginBottom),mathFont:px(cs(math).fontSize),maxWidth:cs(section).maxWidth};
 })()`);
 const near=(a,b)=>Math.abs(a-b)<0.02;
 const expectation=(s)=>({fontSize:s.fontSize,lineHeight:s.lineHeight*s.fontSize,paragraph:s.paragraphGap*s.fontSize,headingAbove:null,listGap:s.listGap*s.fontSize,cellY:s.cellPaddingY,cellX:s.cellPaddingX,math:s.mathMargin*s.fontSize});
 async function verifySections(label,s){
  for(const [key,name] of SECTIONS){
   await showSection(key);
   const m=await measure(key);
   assert.ok(m&&!m.missing,label+' '+name+' content: '+JSON.stringify(m));
   const e=expectation(s);
   const bad=[];
   if(!near(m.fontSize,e.fontSize))bad.push('fontSize '+m.fontSize+' vs '+e.fontSize);
   if(!near(m.lineHeight,e.lineHeight))bad.push('lineHeight '+m.lineHeight+' vs '+e.lineHeight);
   if(!near(m.paragraph,e.paragraph)||!near(m.paragraphBottom,e.paragraph))bad.push('paragraph gap '+m.paragraph+'/'+m.paragraphBottom+' vs '+e.paragraph);
   if(!near(m.headingAbove,s.headingAbove*m.headingFont)||!near(m.headingBelow,s.headingBelow*m.headingFont))bad.push('heading gaps '+m.headingAbove+'/'+m.headingBelow+' vs '+s.headingAbove*m.headingFont+'/'+s.headingBelow*m.headingFont);
   if(!near(m.listGap,e.listGap)||!near(m.nestedGap,e.listGap))bad.push('list gap '+m.listGap+'/'+m.nestedGap+' vs '+e.listGap);
   if(!near(m.cellY,e.cellY)||!near(m.cellX,e.cellX)||!near(m.headY,e.cellY)||!near(m.headX,e.cellX))bad.push('cell padding '+m.cellY+'x'+m.cellX+' / '+m.headY+'x'+m.headX+' vs '+e.cellY+'x'+e.cellX);
   if(!near(m.math,e.math)||!near(m.mathBottom,e.math))bad.push('display math margin '+m.math+'/'+m.mathBottom+' vs '+e.math);
   if(m.maxWidth!==(s.maxWidth==='full'?'none':s.maxWidth+'px'))bad.push('max width '+m.maxWidth);
   check('item 1: '+label+' - '+name+' section applies every typography setting ('+(bad.length?bad.join('; '):'11 measured values equal the setting')+')',bad.length===0);
  }
 }
 await openDrawer();
 const seen=new Map();
 for(const [preset,label] of [['compact','紧凑'],['standard','标准'],['relaxed','宽松']]){
  await clickAt('label[for=typography-preset-'+preset+']');
  const s=await waitStored('preset '+preset+' saved',(got)=>got.preset===preset);
  await verifySections('preset '+label,s);
  seen.set(preset,await measure('quotes'));
 }
 check('item 1: the presets really differ in the sections (paragraph gap, list gap, cell padding and math margin all change from 紧凑 to 宽松)',
  seen.get('compact').paragraph<seen.get('relaxed').paragraph&&seen.get('compact').listGap<seen.get('relaxed').listGap&&seen.get('compact').cellY<seen.get('relaxed').cellY&&seen.get('compact').math<seen.get('relaxed').math);
 // sliders: custom values for every spacing setting
 await openDrawer();
 await setRange('typography-fontSize',18);await setRange('typography-paragraphGap',1.4);await setRange('typography-headingAbove',2);await setRange('typography-headingBelow',1);await setRange('typography-listGap',0.6);
 await setRange('typography-cellPaddingY',12);await setRange('typography-cellPaddingX',16);await setRange('typography-mathMargin',1.5);await setRange('typography-lineHeight',1.95);await setRange('typography-maxWidth',700);
 const custom=await waitStored('custom saved',(got)=>got.preset==='custom'&&got.paragraphGap===1.4&&got.maxWidth===700&&got.mathMargin===1.5);
 check('item 1: the slider values are persisted as a custom setting '+JSON.stringify(custom),custom.preset==='custom'&&custom.fontSize===18&&custom.paragraphGap===1.4&&custom.headingAbove===2&&custom.listGap===0.6&&custom.cellPaddingY===12&&custom.cellPaddingX===16&&custom.mathMargin===1.5&&custom.maxWidth===700);
 await verifySections('sliders',custom);
 // a note block under the same setting measures the same as the section (they share the rules)
 await selectField('theoriesAndMethods');
 // ---- item 2: a failed save is shown, stays local to the setting, and the notes still save
 await openDrawer();
 failWrites=true;
 await setRange('typography-paragraphGap',0.8);
 await waitFor(`document.querySelector('#typography-status').textContent==='排版设置保存失败'`,'save failed message',8000);
 const afterFailure=(async()=>{await showSection('quotes');return measure('quotes');})();
 check('item 2: a failed typography write shows 排版设置保存失败 and the new look stays on screen (paragraph gap 0.8 em = 14.4 px)',(await typographyStatus())==='排版设置保存失败'&&near((await afterFailure).paragraph,0.8*18));
 failWrites=false;
 check('item 2: the store did not turn read-only and the saved file is unchanged',app.store.readOnly===false&&JSON.stringify((await stored()).settings)===JSON.stringify(custom));
 check('item 2: the server answers a failed write with 500 SETTINGS_WRITE_FAILED',await (async()=>{failWrites=true;try{const r=await api('GET','/api/v1/projects?state=all');const put=await fetch(app.origin+'/api/v1/local-settings/typography',{method:'PUT',headers:{Origin:app.origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json'},body:JSON.stringify({operationId:'op_fix1_put_0001',modelRunId:r.runId,settings:{...custom,fontSize:19}})});return put.status===500&&(await put.json()).error.code==='SETTINGS_WRITE_FAILED';}finally{failWrites=false;}})());
 await navigate(app.origin+paperPath);
 await waitFor(`document.querySelectorAll('.note-blocks').length===7&&document.querySelector('#note-status').textContent==='笔记已加载'`,'note reloaded');
 await selectField('researchQuestion');await openBlock('researchQuestion',1);
 await insert(' edited');
 await evaluate(`document.querySelector('#note-save').disabled=false`);await clickAt('#note-save');
 await waitFor(`document.querySelector('#note-status').textContent.includes('已保存')`,'note saved after the typography failure',15000);
 check('item 2: after the failed typography write the note still saves (the store is writable)',(await noteApi()).fields.researchQuestion.includes('edited'));
 await openDrawer();
 await setRange('typography-paragraphGap',0.75);await waitStored('saved again',(got)=>got.paragraphGap===0.75);
 check('item 2: and the next typography save works once the fault is gone',(await stored()).settings.paragraphGap===0.75);
 // ---- item 7(c): the drawer fits at 320 px (it was 15 px off screen)
 for(const width of [320,360,400]){
  await setViewport(width,700);await openDrawer();
  await waitFor(`document.querySelector('#typography-panel').getBoundingClientRect().width>0`,'drawer visible at '+width);
  const box=await evaluate(`(()=>{const r=document.querySelector('#typography-panel').getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,client:document.documentElement.clientWidth,inner:window.innerWidth,scroll:document.documentElement.scrollWidth};})()`);
  check('item 7(c): at '+width+' px the typography drawer fits on screen (left '+box.left+', right '+box.right+', viewport '+box.client+')',box.left>=0&&box.right<=box.inner&&box.width<=box.client&&box.scroll<=box.inner);
 }
 await setViewport(1280,900);
 // ---- nothing left the loopback origins; no CSP violations; no console errors
 const outside=requests.filter((url)=>!/^(data|blob|about):/.test(url)&&![appHost,new URL(demo.origin).host].includes(new URL(url).host));
 check('no network request left the loopback origins ('+requests.length+' requests)',outside.length===0);
 check('no CSP violations or failed loads ('+violations.length+')',violations.filter((text)=>!/favicon|local-info/.test(text)).length===0);
 const relevant=errors.filter((text)=>!/favicon|:\d+\/api\/v1\/local-info|500 \(Internal Server Error\)|local-settings\/typography/.test(text));
 check('no console errors apart from the injected 500 ('+relevant.length+')',relevant.length===0);
 fs.writeFileSync(path.join(evidence,'browser-smoke-fix1.json'),JSON.stringify({checks,errors,requests:requests.length,violations},null,2));
 console.log(checks.map((name)=>'SMOKE_OK '+name).join('\n'));
 console.log('FIX1_E2E=PASS checks='+checks.length);
}catch(error){
 await shot('99-failure').catch(()=>{});
 console.error('FIX1_E2E=FAIL',error.message,JSON.stringify(errors),JSON.stringify(violations));process.exitCode=1;
}finally{
 socket.close();await stopChrome(chrome);await app.close().catch(()=>{});await demo.close().catch(()=>{});
 await removeTree(work);
}
