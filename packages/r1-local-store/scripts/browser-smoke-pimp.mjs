// P-IMP G2 browser smoke (Execution). Run inside tools/offline/run-offline.sh:
//   node packages/r1-local-store/scripts/browser-smoke-pimp.mjs <evidence-dir>
// Starts the local app on a synthetic temp data folder and drives headless Chrome over CDP
// (Node's built-in WebSocket). Synthetic fixtures only. The full end-to-end G3 belongs to QA.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {startLocal} from '../src/start.mjs';
import {assertPlatformEgressPrecondition} from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
assertPlatformEgressPrecondition();

const evidence=path.resolve(process.argv[2]??fs.mkdtempSync(path.join(os.tmpdir(),'pimp-smoke-ev-')));
fs.mkdirSync(evidence,{recursive:true});
const work=fs.mkdtempSync(path.join(os.tmpdir(),'pimp-smoke-'));
const data=path.join(work,'data');const seed=path.join(work,'seed notes');const source=path.join(work,'synthetic notes folder');
fs.mkdirSync(seed);fs.mkdirSync(source);
const v1=(title,rq,projects='["Smoke Project"]',status='未读')=>`---\nlms_template: v1\ntitle: "${title}"\nauthors: ["S. Smoke"]\nyear: 2030\ndoi: ""\nzotero_key: ""\nprojects: ${projects}\nimportant_in: []\nreading_status: "${status}"\n---\n\n## 研究问题\n\n${rq}\n\n## 论点与内容\n\nAC\n`;
fs.writeFileSync(path.join(seed,'p.md'),v1('Smoke Conflict','SYSTEM RQ'));
fs.writeFileSync(path.join(source,'p.md'),v1('Smoke Conflict','FILE RQ','["Smoke Project"]','已读'));
fs.writeFileSync(path.join(source,'bad.md'),v1('Smoke Bad','x','["Smoke Project"]','maybe'));
fs.writeFileSync(path.join(source,'使用说明.md'),'# 使用说明\n');
fs.writeFileSync(path.join(source,'项目清单.md'),'---\nlms_template: v1\n---\n\n## Smoke Project\n\nSmoke description\n\n## Unused Smoke\n\nNobody uses this\n');
fs.writeFileSync(path.join(source,'j.md'),['---','lms_template: v1-jcas','projects: ["Smoke Project"]','important_in: ["Smoke Project"]','note_id: P01','citation_key: "Smoke2030"',
 'title: "Smoke JCAS"','authors: ["J. Smoke"]','year: 2031','reading_status: "Verified"','keywords: [JCAS, ISAC]','---','','# P01 — Smoke JCAS','','> **一句话定位**：smoke positioning','',
 '## 2. Research Problem & Research Gap — 研究问题及研究空白','','gap','','## 9. Key Original Quotations — 核心英文原文','',
 '| Exact short quotation (English) | 中文解释 | 与 Seminar 哪个论点相关 | 原文位置 |','|---|---|---|---|','| “Smoke quote <b>bold</b>.” | 解释 | RQ1 | p. 2 |',''].join('\n'));
const hash=(dir)=>createHash('sha256').update(JSON.stringify(fs.readdirSync(dir).sort().map((name)=>[name,createHash('sha256').update(fs.readFileSync(path.join(dir,name))).digest('hex')]))).digest('hex');
const sourceHash=hash(source);
const checks=[];const check=(name,value)=>{assert.ok(value,name);checks.push(name);};

let app=await startLocal(data);
async function api(method,route,body){
 const response=await fetch(app.origin+route,{method,headers:{Origin:app.origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json'},body:body&&JSON.stringify(body)});
 return response.json();
}
{ // seed an existing paper so that the preview has a conflict
 const runId=(await api('GET','/api/v1/projects?state=all')).runId;
 const plan=await api('POST','/api/v1/local-import/preview',{operationId:'op_smoke_seed_0001',modelRunId:runId,folder:seed});
 const done=await api('POST','/api/v1/local-import/apply',{operationId:'op_smoke_seed_0002',modelRunId:runId,folder:seed,files:plan.files.map(({fileName,sha256})=>({fileName,sha256}))});
 assert.equal(done.failed,null);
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

try{
 // Home: import link, UX-CLICK on cards
 await navigate(app.origin+'/');
 await waitFor(`document.querySelector('#import-link')?.textContent==='导入笔记'`,'import link');
 check('home header import link 导入笔记',true);
 await waitFor(`document.querySelectorAll('#projects article[data-openable]').length>0`,'cards');
 check('card focusable with accessible name',await evaluate(`(()=>{const a=document.querySelector('#projects article');return a.tabIndex===0&&a.getAttribute('aria-label')==='Smoke Project';})()`));
 check('separate 打开 link removed',await evaluate(`![...document.querySelectorAll('#projects article a')].some((a)=>a.textContent==='打开')`));
 await shot('01-home');
 await clickAt('#projects article [data-action="edit"]');
 await waitFor(`document.querySelector('#project-dialog').open`,'edit dialog');
 check('inner Edit opens dialog and does not navigate',(await pathname())==='/');
 await evaluate(`document.querySelector('#cancel').click()`);
 await clickAt('#projects article h2');
 await waitFor(`location.pathname.startsWith('/projects/')`,'card click navigates');
 check('card click opens the project',true);
 const projectPath=await pathname();
 await navigate(app.origin+'/');await waitFor(`document.querySelector('#projects article')`,'cards again');
 await pressEnter('#projects article');
 await waitFor(`location.pathname.startsWith('/projects/')`,'card Enter navigates');
 check('card Enter opens the project',true);
 await evaluate(`document.querySelector('#cards')?.click()`);
 // Literature rows
 await waitFor(`document.querySelectorAll('tr[data-openable]').length>0`,'rows');
 await clickAt('tr[data-openable] summary');
 check('inner menu does not navigate',(await pathname())===projectPath);
 await clickAt('tr[data-openable] td:nth-child(4)');
 await waitFor(`location.pathname.startsWith('/papers/local/local/')`,'row click navigates');
 check('row click opens the paper detail',true);
 await navigate(app.origin+projectPath);await waitFor(`document.querySelector('tr[data-openable]')`,'rows again');
 await pressEnter('tr[data-openable]');
 await waitFor(`location.pathname.startsWith('/papers/local/local/')`,'row Enter navigates');
 check('row Enter opens the paper detail',true);
 // Import page
 await navigate(app.origin+'/import');
 await waitFor(`document.querySelector('#import-preview')?.textContent==='预览'`,'import page');
 await evaluate(`(()=>{const i=document.querySelector('#import-folder');i.value=${JSON.stringify(source)};i.dispatchEvent(new Event('input'));})()`);
 await clickAt('#import-preview');
 await waitFor(`document.querySelectorAll('.import-row').length===5`,'preview rows');
 const summary=await evaluate(`document.querySelector('#import-summary').textContent`);
 check('preview summary counts '+summary,summary==='新建 1 · 更新 1 · 无变化 1 · 跳过 1 · 错误 1'||summary==='新建 2 · 更新 1 · 无变化 0 · 跳过 1 · 错误 1');
 check('skipped 使用说明 shows 不是模板笔记',await evaluate(`document.querySelector('[data-file="使用说明.md"]').textContent.includes('不是模板笔记')`));
 check('conflict defaults to 保留系统',await evaluate(`document.querySelector('[data-file="p.md"] input[type=radio][value="system"]').checked`));
 check('error row stays visible with its reason',await evaluate(`document.querySelector('[data-file="bad.md"]').textContent.includes('阅读状态无效')`));
 check('error row starts deselected',await evaluate(`!document.querySelector('[data-file="bad.md"] input[type=checkbox]').checked`));
 check('apply enabled with the error row listed',await evaluate(`!document.querySelector('#import-apply').disabled`));
 check('unreferenced listed project shows 未使用，不创建',await evaluate(`document.querySelector('[data-file="项目清单.md"]').textContent.includes('Unused Smoke [未使用，不创建]')`));
 check('reading status in the conflict card is localized',await evaluate(`(()=>{const t=document.querySelector('[data-file="p.md"] .import-conflicts').textContent;return t.includes('未读')&&t.includes('已读')&&!t.includes('To Read')&&!t.includes('Read')})()`));
 await shot('02-import-preview');
 await clickAt('[data-file="p.md"] input[type=radio][value="file"]');
 check('apply enabled',await evaluate(`!document.querySelector('#import-apply').disabled`));
 await clickAt('#import-apply');
 await waitFor(`!document.querySelector('#import-result').hidden`,'result');
 const links=await evaluate(`[...document.querySelectorAll('#import-result a')].map((a)=>[a.textContent,a.getAttribute('href')])`);
 check('result links to created/updated papers',links.length===2);
 check('unreferenced listed project was not created',!(await api('GET','/api/v1/projects?state=all')).projects.some((project)=>project.name==='Unused Smoke'));
 await shot('03-import-result');
 check('zh→en on import page',(await (async()=>{await evaluate(`(()=>{const s=document.querySelector('#import-language');s.value='en';s.dispatchEvent(new Event('change'));})()`);return evaluate(`document.querySelector('#import-title').textContent`);})())==='Import notes');
 await evaluate(`(()=>{const s=document.querySelector('#import-language');s.value='zh-CN';s.dispatchEvent(new Event('change'));})()`);
 // Detail page with 导入信息 panel
 const jcasLink=links.find(([text])=>text==='j.md')[1];const conflictLink=links.find(([text])=>text==='p.md')[1];
 await navigate(app.origin+conflictLink);
 await waitFor(`document.querySelector('#field-researchQuestion')?.value==='FILE RQ'`,'conflict resolved to file value');
 check('chosen 使用文件 value is on the detail page',true);
 await navigate(app.origin+jcasLink);
 await waitFor(`document.querySelector('#panel-section-import h2')?.textContent==='导入信息'`,'import panel (UI-7: outline section)');
 const panel=await evaluate(`document.querySelector('#panel-section-quotes').textContent+document.querySelector('#panel-section-import').textContent`);
 check('panel shows record, quote and source',panel.includes('note_id')&&panel.includes('P01')&&panel.includes('“Smoke quote <b>bold</b>.”')&&panel.includes('j.md'));
 check('panel renders text only',await evaluate(`!document.querySelector('#panel-section-quotes b, #panel-section-import b')&&!document.querySelector('#panel-section-quotes input,#panel-section-quotes textarea,#panel-section-quotes button,#panel-section-import input,#panel-section-import textarea,#panel-section-import button')`));
 check('JCAS fields on detail page',await evaluate(`document.querySelector('#field-researchQuestion').value.startsWith('> **一句话定位**')`));
 await shot('04-detail-panel');
 await evaluate(`(()=>{const s=document.querySelector('#note-language');s.value='en';s.dispatchEvent(new Event('change'));})()`);
 await waitFor(`document.querySelector('#panel-section-import h2')?.textContent==='Import info'`,'panel en');
 check('panel zh→en',true);
 // Restart persistence
 await app.close();app=await startLocal(data);
 await navigate(app.origin+jcasLink);
 await waitFor(`document.querySelector('#panel-section-import')?.textContent.includes('P01')`,'panel after restart');
 check('import info persists across restart',true);
 check('source folder unchanged',hash(source)===sourceHash);
 const relevant=errors.filter((text)=>!/favicon/.test(text));
 check('no console errors ('+relevant.length+')',relevant.length===0);
 fs.writeFileSync(path.join(evidence,'browser-smoke.json'),JSON.stringify({checks,errors},null,2));
 console.log(checks.map((name)=>'SMOKE_OK '+name).join('\n'));
 console.log('BROWSER_SMOKE=PASS checks='+checks.length);
}catch(error){
 await shot('99-failure').catch(()=>{});
 console.error('BROWSER_SMOKE=FAIL',error.message,JSON.stringify(errors));process.exitCode=1;
}finally{
 socket.close();chrome.kill('SIGKILL');await app.close().catch(()=>{});
 fs.rmSync(work,{recursive:true,force:true});
}
