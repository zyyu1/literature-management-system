// UI-7 G2 browser e2e (Execution). Run inside tools/offline/run-offline.sh:
//   node packages/r1-local-store/scripts/browser-smoke-ui7.mjs <evidence-dir>
// Starts the local app (and the demo app) on synthetic temp data and drives headless Chrome over CDP. Synthetic fixtures only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {startLocal} from '../src/start.mjs';
import {startProjectsHome} from '../../ui-04-projects-home/src/home.mjs';
import {assertPlatformEgressPrecondition} from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
assertPlatformEgressPrecondition();

const evidence=path.resolve(process.argv[2]??fs.mkdtempSync(path.join(os.tmpdir(),'ui7-smoke-ev-')));
fs.mkdirSync(evidence,{recursive:true});
const work=fs.mkdtempSync(path.join(os.tmpdir(),'ui7-smoke-'));
const data=path.join(work,'data');const source=path.join(work,'synthetic notes folder');fs.mkdirSync(source);
fs.writeFileSync(path.join(source,'j.md'),['---','lms_template: v1-jcas','projects: ["UI7 Project"]','important_in: []','note_id: P09','citation_key: "Smoke2030"',
 'title: "UI7 JCAS"','authors: ["J. Smoke"]','year: 2031','reading_status: "Verified"','---','','# P09 — UI7 JCAS','','> **一句话定位**：smoke positioning','',
 '## 2. Research Problem & Research Gap — 研究问题及研究空白','','gap','','## 9. Key Original Quotations — 核心英文原文','',
 '| Exact short quotation (English) | 中文解释 | 与 Seminar 哪个论点相关 | 原文位置 |','|---|---|---|---|','| “Smoke quote.” | 解释 | RQ1 | p. 2 |','','## 12. Surprise — 额外','','SURPRISE_BODY',''].join('\n'));
const checks=[];const check=(name,value)=>{assert.ok(value,name);checks.push(name);if(process.env.UI7_VERBOSE)console.error('check ok: '+name);};
let app=await startLocal(data);
const demo=await startProjectsHome();
async function api(method,route,body){
 const response=await fetch(app.origin+route,{method,headers:{Origin:app.origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json'},body:body&&JSON.stringify(body)});
 return response.json();
}
let paperPath,paperKey;
{
 const runId=(await api('GET','/api/v1/projects?state=all')).runId;
 const plan=await api('POST','/api/v1/local-import/preview',{operationId:'op_ui7_seed_0001',modelRunId:runId,folder:source});
 const done=await api('POST','/api/v1/local-import/apply',{operationId:'op_ui7_seed_0002',modelRunId:runId,folder:source,files:plan.files.map(({fileName,sha256})=>({fileName,sha256}))});
 assert.equal(done.failed,null);
 const projects=(await api('GET','/api/v1/projects?state=all')).projects;
 const papers=await api('GET','/api/v1/projects/'+projects[0].id+'/papers');
 paperKey='/papers/local/local/'+papers.papers[0].itemKey;paperPath=paperKey+'?from='+projects[0].id;
}
const profile=path.join(work,'chrome-profile');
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
const lum=`const lum=(c)=>{const [r,g,b]=c.match(/[\\d.]+/g).slice(0,3).map(Number).map((v)=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;});return 0.2126*r+0.7152*g+0.0722*b;};const ratio=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+0.05)/(y+0.05);};`;
try{
 await setViewport(1280,900);
 // ---- D5 via the real import: §9 whole section -> keyQuotes, unknown §12 -> other (### heading)
 {const imported=await api('GET',paperKey.replace('/papers/','/api/v1/papers/')+'/research-note');
  check('P09-like import filled keyQuotes (### 9.) and other (### 12. + body)',imported.fields.keyQuotes.startsWith('### 9. Key Original Quotations')&&imported.fields.other.includes('### 12. Surprise — 额外')&&imported.fields.other.includes('SURPRISE_BODY'));}
 // ---- D1: outline on the local detail page
 await navigate(app.origin+paperPath);
 await waitFor(`document.querySelectorAll('[role=tab]').length>0&&document.querySelector('#field-researchQuestion')`,'outline');
 let labels=await tabLabels();
 check('outline lists 7 fields + 引文 + 导入信息 + 文献信息 ('+labels.length+')',labels.length===10&&labels[5].startsWith('核心英文原文')&&labels[6].startsWith('其他')&&labels.slice(7).map((l)=>l.replace(/已填写/,'').trim()).join('|')==='引文|导入信息|文献信息');
 check('outline is a tablist',await evaluate(`document.querySelector('[role=tablist]')!==null&&[...document.querySelectorAll('[role=tab]')].every((t)=>t.getAttribute('aria-controls'))`));
 check('first field selected by default',(await selectedTab())==='tab-field-researchQuestion');
 check('only one section visible',JSON.stringify(await visiblePanels())==='["panel-field-researchQuestion"]');
 // UI-8: the editing surface is the block container (the whole-field textarea is the hidden source of truth)
 check('editor fills the height',await evaluate(`(()=>{const r=document.querySelector('#panel-field-researchQuestion .note-blocks').getBoundingClientRect();return r.height>=window.innerHeight*0.5&&r.bottom<=window.innerHeight+1;})()`));
 check('filled dot on the imported field',await evaluate(`document.querySelector('#tab-field-researchQuestion').dataset.filled==='true'&&document.querySelector('#tab-field-limitations').dataset.filled!=='true'`));
 await shot('01-detail-outline');
 // selection + hash persistence
 await clickAt('#tab-field-other');
 await waitFor(`location.hash==='#field=other'`,'hash written');
 check('selecting writes #field=other',JSON.stringify(await visiblePanels())==='["panel-field-other"]');
 check('focus moves into the field after selection (UI-8: onto its first block)',await evaluate(`document.activeElement.closest('#panel-field-other')!==null`));
 await evaluate(`window.__beforeReload=true`);await send('Page.reload');await waitFor(`window.__beforeReload!==true&&document.readyState==='complete'&&document.querySelector('[role=tab][aria-selected=true]')`,'reload');
 check('hash restores the selection after reload',(await selectedTab())==='tab-field-other');
 await navigate(app.origin+paperPath+'#section=import');
 await waitFor(`document.querySelector('[role=tab][aria-selected=true]')?.id==='tab-section-import'`,'section hash');
 check('#section=import opens the import section only',JSON.stringify(await visiblePanels())==='["panel-section-import"]');
 await navigate(app.origin+paperPath+'#field=nope');
 await waitFor(`document.querySelector('[role=tab][aria-selected=true]')`,'bad hash');
 check('unknown hash falls back to the first field',(await selectedTab())==='tab-field-researchQuestion');
 // keyboard
 await evaluate(`document.querySelector('#tab-field-researchQuestion').focus()`);
 await press('ArrowDown','ArrowDown',40);
 check('ArrowDown moves focus only',(await evaluate(`document.activeElement.id`))==='tab-field-argumentsAndContent'&&(await selectedTab())==='tab-field-researchQuestion');
 await press('ArrowUp','ArrowUp',38);await press('ArrowUp','ArrowUp',38);
 check('ArrowUp wraps to the last tab',(await evaluate(`document.activeElement.id`))==='tab-section-info');
 await press('Home','Home',36);await press('ArrowDown','ArrowDown',40);
 await press('Enter','Enter',13);
 check('Enter selects and moves focus into the editor',(await selectedTab())==='tab-field-argumentsAndContent'&&(await evaluate(`document.activeElement.closest('#panel-field-argumentsAndContent')!==null`)));
 await evaluate(`document.querySelector('#tab-field-theoriesAndMethods').focus()`);
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32,text:' '});await send('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
 await waitFor(`document.querySelector('[role=tab][aria-selected=true]')?.id==='tab-field-theoriesAndMethods'`,'space selects');
 check('Space selects the focused tab',true);
 // switching with unsaved text loses nothing; new fields saved
 await clickAt('#tab-field-keyQuotes');
 await typeInto('field-keyQuotes','UI7 KEYQUOTES TEXT');
 await clickAt('#tab-field-limitations');await clickAt('#tab-field-keyQuotes');
 check('switching sections keeps unsaved text',(await evaluate(`document.querySelector('#field-keyQuotes').value`))==='UI7 KEYQUOTES TEXT');
 await clickAt('#tab-field-other');
 await typeInto('field-other','### UI7 OTHER\n\nother body');
 await waitFor(`document.querySelector('#note-status')?.textContent.includes('已保存')`,'autosave',15000).catch(()=>{});
 await clickAt('#note-save').catch(()=>{});
 await new Promise((r)=>setTimeout(r,2500));
 const saved=await api('GET',paperKey.replace('/papers/','/api/v1/papers/')+'/research-note');
 check('keyQuotes and other are saved by the editor',saved.fields.keyQuotes==='UI7 KEYQUOTES TEXT'&&saved.fields.other==='### UI7 OTHER\n\nother body');
 await app.close();app=await startLocal(data);
 await navigate(app.origin+paperPath+'#field=keyQuotes');
 await waitFor(`document.querySelector('#field-keyQuotes')?.value==='UI7 KEYQUOTES TEXT'`,'persisted after restart');
 check('new fields persist across restart',await evaluate(`document.querySelector('#field-other').value.includes('UI7 OTHER')`));
 await shot('02-detail-new-fields');
 // ---- D2 chrome in the top bar on all four pages
 const projectId=(await api('GET','/api/v1/projects?state=all')).projects[0].id;
 for(const [name,url]of [['home','/'],['literature','/projects/'+projectId],['detail',paperPath],['import','/import']]){
  await navigate(app.origin+url);
  await waitFor(`document.querySelector('.topbar .local-chrome')`,'chrome '+name);
  check('chrome in the top bar: '+name,await evaluate(`(()=>{const c=document.querySelector('.topbar .local-chrome');const b=[...c.querySelectorAll('button')].map((x)=>x.textContent);return b[0].startsWith('本机数据：')&&b.includes('导出全部数据')&&c.getBoundingClientRect().bottom<=document.querySelector('.topbar').getBoundingClientRect().bottom+1&&!document.querySelector('main > .local-banner button:not(.x)')?.textContent.includes('导出');})()`));
 }
 await navigate(app.origin+paperPath);await waitFor(`document.querySelector('.topbar .local-chrome')`,'chrome detail');
 await evaluate(`(()=>{const s=document.querySelector('#note-language');s.value='en';s.dispatchEvent(new Event('change'));})()`);
 await waitFor(`document.querySelector('.topbar .local-chrome button:last-of-type')?.textContent==='Export all data'||[...document.querySelectorAll('.local-chrome button')].some((b)=>b.textContent==='Export all data')`,'chrome en');
 labels=await tabLabels();
 check('zh⇄en: outline labels switch',labels[0].startsWith('Research Question')&&labels[5].startsWith('Key original quotations')&&labels[6].startsWith('Other')&&labels[9]==='Paper info');
 check('zh⇄en: chrome switches',await evaluate(`document.querySelector('.local-chrome button').textContent.startsWith('Local data: ')`));
 await evaluate(`(()=>{const s=document.querySelector('#note-language');s.value='zh-CN';s.dispatchEvent(new Event('change'));})()`);
 await waitFor(`document.querySelector('[role=tab]')?.textContent.includes('研究问题')`,'back to zh');
 // ---- D3 links: colour, underline, focus, contrast
 await navigate(app.origin+'/');await waitFor(`document.querySelector('#import-link')`,'home link');
 await evaluate(`document.querySelector('#import-link').focus()`);
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Shift',code:'ShiftLeft',windowsVirtualKeyCode:16});await press('Tab','Tab',9);await press('Tab','Tab',9);await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Shift',code:'ShiftLeft',windowsVirtualKeyCode:16});
 await evaluate(`document.querySelector('#import-link').focus()`);
 const linkState=async(label)=>evaluate(`(()=>{${lum}const a=document.querySelector('#import-link');const link=getComputedStyle(a),body=getComputedStyle(document.body);const bg=getComputedStyle(a.closest('header')||document.body).backgroundColor;const page=body.backgroundColor;return {color:link.color,body:body.color,line:link.textDecorationLine,outline:link.outlineStyle,width:parseFloat(link.outlineWidth),contrast:ratio(link.color,(bg==='rgba(0, 0, 0, 0)'?page:bg))};})()`);
 let state=await linkState();
 check('link (focused) uses body colour and no underline',state.color===state.body&&state.line==='none');
 check('link focus outline is visible',state.outline!=='none'&&state.width>=2);
 check('link contrast >= 4.5 ('+state.contrast.toFixed(2)+')',state.contrast>=4.5);
 await evaluate(`document.activeElement.blur()`);
 const box=await evaluate(`(()=>{const r=document.querySelector('#import-link').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:box.x,y:box.y});
 state=await linkState();
 check('link (hover) uses body colour and no underline',state.color===state.body&&state.line==='none');
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:1,y:1});
 state=await linkState();
 check('link (default/visited) uses body colour and no underline',state.color===state.body&&state.line==='none');
 // ---- narrow width: outline becomes a horizontal strip
 await navigate(app.origin+paperPath);await waitFor(`document.querySelectorAll('[role=tab]').length>0`,'narrow load');
 await setViewport(800,900);
 await new Promise((r)=>setTimeout(r,300));
 check('narrow width (<1000px): outline is a horizontal strip',await evaluate(`(()=>{const tabs=[...document.querySelectorAll('[role=tab]')];const tops=new Set(tabs.map((t)=>Math.round(t.getBoundingClientRect().top)));const nav=document.querySelector('[role=tablist]');return tops.size===1&&nav.scrollWidth>=nav.clientWidth&&getComputedStyle(nav).overflowX==='auto';})()`));
 await shot('03-narrow-strip');
 // ---- A223 item 1: short and narrow windows keep a >=240px editor that is reachable by scrolling, and typing works
 for(const [width,height]of [[640,360],[640,450],[683,768],[960,540],[480,800],[400,700]]){
  await setViewport(width,height);
  await navigate(app.origin+paperPath+'#field=researchQuestion');
  await waitFor(`document.querySelector('#field-researchQuestion')&&document.querySelector('#tab-field-researchQuestion')`,'size '+width+'x'+height);
  // the URL differs only by size, so the page may be the previous (same-document) one: leave 源码模式 from the last iteration
  await evaluate(`(()=>{const p=document.querySelector('#panel-field-researchQuestion');if(p.querySelector('.note-blocks').hidden)p.querySelector('.note-source-toggle').click();})()`);
  await new Promise((r)=>setTimeout(r,250));
  const probe=await evaluate(`(()=>{const t=document.querySelector('#panel-field-researchQuestion .note-blocks');t.scrollIntoView({block:'start'});const r=t.getBoundingClientRect();const visible=Math.min(r.bottom,innerHeight)-Math.max(r.top,0);return {height:r.height,visible,scrolled:Math.max(scrollY,document.scrollingElement.scrollTop,document.querySelector('.note-page').scrollTop),canScroll:document.scrollingElement.scrollHeight>innerHeight||document.querySelector('.note-page').scrollHeight>document.querySelector('.note-page').clientHeight,innerHeight};})()`);
  check('editor >= 240px and reachable at '+width+'x'+height+' (h='+Math.round(probe.height)+', visible='+Math.round(probe.visible)+')',probe.height>=239.5&&probe.visible>=Math.min(239,probe.innerHeight-1)&&(probe.scrolled>0||!probe.canScroll));
  await evaluate(`(()=>{const p=document.querySelector('#panel-field-researchQuestion');if(p.querySelector('.note-blocks').hidden===false)p.querySelector('.note-source-toggle').click();const t=document.querySelector('#field-researchQuestion');t.focus();t.value='';return true;})()`);
  await send('Input.insertText',{text:'typed at '+width+'x'+height});
  check('typing works at '+width+'x'+height,(await evaluate(`document.querySelector('#field-researchQuestion').value`))==='typed at '+width+'x'+height);
  if(width===640&&height===360)await shot('05-short-window');
 }
 await setViewport(1280,900);
 // ---- demo mode: five fields only
 await navigate(demo.origin+'/papers/group/fakeLib02/XFAKE001?from=project_synth_alpha');
 await waitFor(`document.querySelectorAll('[role=tab]').length>0`,'demo outline');
 const demoTabs=await evaluate(`[...document.querySelectorAll('[role=tab]')].map((t)=>t.id)`);
 check('demo mode shows five fields + 文献信息 only',JSON.stringify(demoTabs)===JSON.stringify(['tab-field-researchQuestion','tab-field-argumentsAndContent','tab-field-theoriesAndMethods','tab-field-contributionsAndInnovations','tab-field-limitations','tab-section-info']));
 check('demo mode has no keyQuotes/other editors',await evaluate(`!document.querySelector('#field-keyQuotes')&&!document.querySelector('#field-other')`));
 check('demo mode has no local chrome',await evaluate(`!document.querySelector('.local-chrome')`));
 await shot('04-demo-detail');
 // Demo mode probes /api/v1/local-info and gets 404 by design (baseline behaviour of local-ui.mjs / note-editor.mjs); favicon has no route.
 const relevant=errors.filter((text)=>!/favicon|:\d+\/api\/v1\/local-info/.test(text));
 check('no console errors ('+relevant.length+')',relevant.length===0);
 fs.writeFileSync(path.join(evidence,'browser-smoke-ui7.json'),JSON.stringify({checks,errors},null,2));
 console.log(checks.map((name)=>'SMOKE_OK '+name).join('\n'));
 console.log('UI7_BROWSER_E2E=PASS checks='+checks.length);
}catch(error){
 await shot('99-failure').catch(()=>{});
 console.error('UI7_BROWSER_E2E=FAIL',error.message,JSON.stringify(errors));process.exitCode=1;
}finally{
 socket.close();chrome.kill('SIGKILL');await app.close().catch(()=>{});await demo.close().catch(()=>{});
 fs.rmSync(work,{recursive:true,force:true});
}
