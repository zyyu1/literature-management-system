// UI-8 Amendment 2 (A230, DEC-154) tests: typography schema, settings file, API, gateway, check/backup/export, wiring. Synthetic data only.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {openStore,inspectData,StoreError} from '../src/store.mjs';
import {startLocal} from '../src/start.mjs';
import {startProjectsHome} from '../../ui-04-projects-home/src/home.mjs';
import {SETTING_KEYS,RANGES,PRESETS,PRESET_NAMES,DEFAULT_TYPOGRAPHY,typographyProblem,validTypography,presetOf,withPreset,withChange,cssVariables} from '../../ui-04-projects-home/web/note-typography.mjs';
import {noteStrings} from '../../ui-04-projects-home/web/note-strings.mjs';
import {assertPlatformEgressPrecondition} from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
assertPlatformEgressPrecondition();

const web=(name)=>fs.readFileSync(new URL('../../ui-04-projects-home/web/'+name,import.meta.url),'utf8');
const temp=(t)=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ui8typo-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;};
const file=(data)=>path.join(data,'settings','typography.json');
const standard={...DEFAULT_TYPOGRAPHY};
const custom={...standard,preset:'custom',fontSize:18,paragraphGap:1.2,maxWidth:'full',cjkFont:'serif'};
async function call(app,method,route,body){
 const response=await fetch(app.origin+route,{method,headers:{Origin:app.origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json'},body:body&&JSON.stringify(body),signal:AbortSignal.timeout(8000)});
 return {status:response.status,body:await response.json().catch(()=>null)};
}
let counter=0;const op=()=>'op_typo_'+String(++counter).padStart(6,'0');

test('TYPO-01 T3 schema: closed, every value in range, presets valid and distinct, preset label consistent',()=>{
 assert.equal(typographyProblem(standard),null);
 for(const name of PRESET_NAMES)assert.equal(typographyProblem(withPreset(name)),null,name);
 assert.equal(new Set(PRESET_NAMES.map((name)=>JSON.stringify(PRESETS[name]))).size,3);
 assert.equal(standard.fontSize,16);assert.equal(standard.lineHeight,1.75);assert.equal(standard.paragraphGap,0.9);assert.equal(standard.headingAbove,1.4);assert.equal(standard.headingBelow,0.6);
 assert.equal(standard.listGap,0.35);assert.equal(standard.cellPaddingY,8);assert.equal(standard.cellPaddingX,12);assert.equal(standard.mathMargin,1);assert.equal(standard.maxWidth,960);
 assert.ok(SETTING_KEYS.length===13);
 // each range: its edges are accepted, just outside is refused
 for(const [key,[min,max,step]] of Object.entries(RANGES)){
  const edit=(value)=>({...standard,preset:'custom',[key]:value});
  assert.equal(typographyProblem(edit(min)),null,key+' min');assert.equal(typographyProblem(edit(max)),null,key+' max');
  assert.equal(typographyProblem(edit(round(min-step))),'OUT_OF_RANGE',key+' below');assert.equal(typographyProblem(edit(round(max+step))),'OUT_OF_RANGE',key+' above');
  for(const bad of ['16',null,NaN,Infinity,-Infinity,[],{},true])assert.equal(typographyProblem(edit(bad)),'OUT_OF_RANGE',key+' '+String(bad));
 }
 function round(number){return Math.round(number*100)/100;}
 assert.equal(typographyProblem({...standard,preset:'custom',fontSize:16.5}),'OUT_OF_RANGE','fontSize is an integer');
 assert.equal(typographyProblem({...standard,preset:'custom',lineHeight:1.755}),'OUT_OF_RANGE','at most two decimals');
 assert.equal(typographyProblem({...standard,maxWidth:'wide'}),'OUT_OF_RANGE');assert.equal(typographyProblem({...standard,preset:'custom',maxWidth:'full'}),null);
 assert.equal(typographyProblem({...standard,extra:1}),'UNKNOWN_FIELD');assert.equal(typographyProblem({...standard,__proto__x:1}),'UNKNOWN_FIELD');
 const {fontSize,...missing}=standard;assert.equal(typographyProblem(missing),'MISSING_FIELD');
 for(const bad of [null,[],'standard',7,undefined])assert.equal(typographyProblem(bad),'INVALID_SETTINGS');
 assert.equal(typographyProblem({...standard,cjkFont:'comic'}),'INVALID_FONT');assert.equal(typographyProblem({...standard,latinFont:'mono'}),'INVALID_FONT');
 assert.equal(typographyProblem({...standard,preset:'huge'}),'INVALID_PRESET');
 assert.equal(typographyProblem({...standard,preset:'compact'}),'PRESET_MISMATCH','label must match the values');
 assert.equal(typographyProblem({...standard,preset:'custom'}),'PRESET_MISMATCH','custom with preset values is that preset');
 assert.equal(typographyProblem({...standard,preset:'custom',fontSize:15}),null);
 // helpers
 assert.equal(presetOf(PRESETS.relaxed),'relaxed');assert.equal(withChange(standard,'fontSize',17).preset,'custom');assert.equal(withChange(withPreset('compact'),'paragraphGap',0.9).preset,'custom');
 assert.equal(withChange({...standard,preset:'custom',fontSize:17},'fontSize',16).preset,'standard','moving back onto a preset names it again');
 const vars=cssVariables(custom);assert.equal(vars['--note-font-size'],'18px');assert.equal(vars['--note-paragraph-gap'],'1.2em');assert.equal(vars['--note-max-width'],'none');assert.match(vars['--note-cjk-font'],/Songti SC/);
 assert.equal(cssVariables(standard)['--note-max-width'],'960px');assert.equal(cssVariables(standard)['--note-line-height'],'1.75');
 assert.ok(Object.values(vars).every((text)=>typeof text==='string'&&!/url\(|;|[{}]/.test(text)),'system font stacks only, nothing loadable');
});

test('TYPO-02 T3 store: defaults when absent, persists across restart, atomic, invalid input writes nothing',(t)=>{
 const data=temp(t);
 let store=openStore(data);
 assert.deepEqual(store.typography(),standard);assert.equal(store.typographyStored,false);assert.deepEqual(store.softNotes,[]);assert.equal(fs.existsSync(file(data)),false);
 assert.equal(store.setTypography(custom).fontSize,18);
 assert.ok(fs.existsSync(file(data)),'settings/typography.json is written');
 assert.deepEqual(JSON.parse(fs.readFileSync(file(data),'utf8')),{schemaVersion:1,settings:custom});
 assert.deepEqual(fs.readdirSync(path.dirname(file(data))),['typography.json'],'no temp file is left behind');
 store.close();
 store=openStore(data);
 assert.deepEqual(store.typography(),custom,'persisted across restart');assert.equal(store.typographyStored,true);assert.equal(store.readOnly,false);
 const before=fs.readFileSync(file(data),'utf8');
 for(const bad of [{...custom,fontSize:99},{...custom,evil:1},{...custom,preset:'standard'},null,'x']){
  assert.throws(()=>store.setTypography(bad),(error)=>error instanceof StoreError&&error.code==='INVALID_SETTINGS');
  assert.equal(fs.readFileSync(file(data),'utf8'),before,'zero writes for invalid input');
 }
 assert.deepEqual(store.typography(),custom);
 store.close();
});

test('TYPO-03 T3 an invalid or missing file means defaults and a non-fatal note; the store stays writable',(t)=>{
 const damages={
  'not json':'{oops',
  'out of range':JSON.stringify({schemaVersion:1,settings:{...custom,fontSize:99}}),
  'unknown key in settings':JSON.stringify({schemaVersion:1,settings:{...custom,extra:true}}),
  'unknown top-level key':JSON.stringify({schemaVersion:1,settings:custom,extra:1}),
  'wrong schema version':JSON.stringify({schemaVersion:2,settings:custom}),
  'settings missing':JSON.stringify({schemaVersion:1}),
 };
 for(const [name,content] of Object.entries(damages)){
  const data=temp(t);
  openStore(data).close();
  fs.mkdirSync(path.dirname(file(data)),{recursive:true});fs.writeFileSync(file(data),content);
  const report=inspectData(data);
  assert.deepEqual(report.softNotes,['INVALID_TYPOGRAPHY_SETTINGS'],name);assert.equal(report.settings.typography,null,name);assert.deepEqual(report.issues,[],name+': not an issue');
  const store=openStore(data);
  try{
   assert.deepEqual(store.typography(),standard,name);assert.equal(store.readOnly,false,name);assert.deepEqual(store.softNotes,['INVALID_TYPOGRAPHY_SETTINGS']);
   store.setTypography(custom);assert.deepEqual(store.softNotes,[],'a good save clears the note');
  }finally{store.close();}
 }
 const data=temp(t);openStore(data).close();
 const report=inspectData(data);assert.deepEqual(report.softNotes,[]);assert.equal(report.settings.typography,null);
 // a temp file in settings/ is reported as ignored like the others
 fs.mkdirSync(path.dirname(file(data)));fs.writeFileSync(path.join(path.dirname(file(data)),'.typography.json.x.tmp'),'x');
 assert.ok(inspectData(data).ignored.includes('settings/.typography.json.x.tmp'));
 // a symlinked settings folder is not followed
 const other=temp(t);fs.rmSync(path.dirname(file(data)),{recursive:true});fs.writeFileSync(path.join(other,'typography.json'),JSON.stringify({schemaVersion:1,settings:custom}));fs.symlinkSync(other,path.dirname(file(data)));
 assert.deepEqual(inspectData(data).softNotes,['INVALID_TYPOGRAPHY_SETTINGS']);
});

test('TYPO-04 T3 check, backup and export include the settings file',(t)=>{
 const data=temp(t);
 let store=openStore(data);
 assert.equal(JSON.parse(fs.readFileSync(path.join(data,'export',store.export()),'utf8')).settings,undefined,'nothing stored, nothing exported');
 store.setTypography(custom);
 const report=inspectData(data);assert.deepEqual(report.settings.typography,custom);assert.deepEqual(report.issues,[]);assert.deepEqual(report.softNotes,[]);
 const bundle=JSON.parse(fs.readFileSync(path.join(data,'export',store.export()),'utf8'));
 assert.deepEqual(bundle.settings,{typography:custom},'export bundle');
 const stamp=store.backup();
 assert.ok(fs.existsSync(path.join(data,'backups',stamp,'settings','typography.json')),'backup contains the settings file');
 assert.deepEqual(JSON.parse(fs.readFileSync(path.join(data,'backups',stamp,'settings','typography.json'),'utf8')),{schemaVersion:1,settings:custom},'backup copy');
 store.close();
 // a backup restored as a data folder carries the setting along
 const restored=temp(t);fs.cpSync(path.join(data,'backups',stamp),restored,{recursive:true});
 assert.deepEqual(inspectData(restored).settings.typography,custom);
});

test('TYPO-05 T3 API: GET/PUT with operationId and closed schema; 400 with zero writes; persists across restart; demo has no such route',async(t)=>{
 const data=temp(t);
 let app=await startLocal(data);
 const demo=await startProjectsHome();
 try{
 const got=await call(app,'GET','/api/v1/local-settings/typography');
 assert.equal(got.status,200);assert.deepEqual(got.body.settings,standard);assert.equal(got.body.stored,false);assert.equal(typeof got.body.runId,'string');
 const runId=got.body.runId;
 const put=(settings,extra={})=>call(app,'PUT','/api/v1/local-settings/typography',{operationId:op(),modelRunId:runId,settings,...extra});
 const saved=await put(custom);
 assert.equal(saved.status,200);assert.equal(saved.body.outcome,'CONFIRMED');assert.equal(saved.body.durable,true);assert.deepEqual(saved.body.settings,custom);
 assert.ok(fs.existsSync(file(data)),'the PUT wrote the file');assert.deepEqual(JSON.parse(fs.readFileSync(file(data),'utf8')).settings,custom);
 assert.deepEqual((await call(app,'GET','/api/v1/local-settings/typography')).body.settings,custom);
 const disk=fs.readFileSync(file(data),'utf8');
 const refusals=[
  ['out of range',put({...custom,fontSize:21}),400,'OUT_OF_RANGE'],['below range',put({...custom,lineHeight:1.2}),400,'OUT_OF_RANGE'],
  ['unknown settings key',put({...custom,sneaky:1}),400,'UNKNOWN_FIELD'],['missing key',put((({fontSize,...rest})=>rest)(custom)),400,'MISSING_FIELD'],
  ['wrong type',put({...custom,fontSize:'18'}),400,'OUT_OF_RANGE'],['bad font',put({...custom,cjkFont:'comic'}),400,'INVALID_FONT'],
  ['unknown top-level key',put(custom,{extra:true}),400,'UNKNOWN_FIELD'],
  ['no operationId',call(app,'PUT','/api/v1/local-settings/typography',{modelRunId:runId,settings:custom}),400,'INVALID_OPERATION_ID'],
  ['stale run',call(app,'PUT','/api/v1/local-settings/typography',{operationId:op(),modelRunId:'run_old',settings:custom}),409,'STALE_MODEL_RUN'],
  ['not an object',call(app,'PUT','/api/v1/local-settings/typography',{operationId:op(),modelRunId:runId,settings:'standard'}),400,'INVALID_SETTINGS'],
 ];
 for(const [name,pending,status,code] of refusals){const result=await pending;assert.equal(result.status,status,name);assert.equal(result.body.error.code,code,name);}
 assert.equal(fs.readFileSync(file(data),'utf8'),disk,'every refusal wrote nothing');
 assert.equal((await call(app,'DELETE','/api/v1/local-settings/typography')).status,404,'no other methods');
 assert.equal((await call(app,'GET','/api/v1/local-settings/other')).status,404);
 // restart: the setting survives
 await app.close();
 app=await startLocal(data);
 const again=await call(app,'GET','/api/v1/local-settings/typography');
 assert.deepEqual(again.body.settings,custom);assert.equal(again.body.stored,true);
 // demo mode: no local settings route at all (the page keeps its typography for the session only)
 assert.equal((await call(demo,'GET','/api/v1/local-settings/typography')).status,404);
 assert.equal((await call(demo,'PUT','/api/v1/local-settings/typography',{operationId:op(),modelRunId:'x',settings:custom})).status,404);
 }finally{await app.close().catch(()=>{});await demo.close().catch(()=>{});}
});

test('TYPO-06 T3 a read-only store refuses to save but still serves the setting',async(t)=>{
 const data=temp(t);openStore(data).close();
 fs.writeFileSync(path.join(data,'projects','broken.json'),'{');
 const app=await startLocal(data);
 try{
  const got=await call(app,'GET','/api/v1/local-settings/typography');
  assert.equal(got.status,200);
  const result=await call(app,'PUT','/api/v1/local-settings/typography',{operationId:op(),modelRunId:got.body.runId,settings:custom});
  assert.equal(result.status,503);assert.equal(fs.existsSync(file(data)),false);
 }finally{await app.close();}
});

test('TYPO-07 T2/T4 wiring: variables drive the note CSS, strings in zh and en match, drawer and button exist, only the note container is styled',()=>{
 const css=web('styles.css');
 for(const rule of [/\.note-block \{ margin-block: calc\(var\(--note-paragraph-gap\) \/ 2\)/,/\.note-block p \{ margin-block: var\(--note-paragraph-gap\)/,/line-height: var\(--note-line-height\)/,
  /\.note-block th, \.note-block td \{[^}]*padding: var\(--note-cell-y\) var\(--note-cell-x\)/,/\.katex-display \{ margin-block: var\(--note-math-margin\)/,/max-width: var\(--note-max-width\)/,/li \+ li[^{]*\{ margin-block-start: var\(--note-list-gap\)/,
  /h3, \.note-block h4, \.note-block h5, \.note-block h6 \{ margin-block: var\(--note-heading-above\) var\(--note-heading-below\)/,/font-size: var\(--note-font-size\)/])assert.match(css,rule);
 assert.match(css,/\.typography-panel\[hidden\] \{ display: none; \}/);
 const mainRule=css.match(/\.note-main \{\n[\s\S]*?\n\}/)[0];assert.match(mainRule,/--note-font-size: 16px; --note-line-height: 1\.75; --note-paragraph-gap: \.9em;/,'CSS defaults equal the 标准 preset');
 assert.doesNotMatch(css.split('Amendment 2: typography drawer')[0].replace(mainRule,''),/--note-font-size/,'variables are only defined on the note container');
 const zh=noteStrings['zh-CN'].typography,en=noteStrings.en.typography;
 const shape=(value)=>Array.isArray(value)?'[]':value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([key,item])=>[key,shape(item)])):typeof value;
 assert.deepEqual(shape(zh),shape(en),'zh/en parity');
 for(const key of ['fontSize','lineHeight','paragraphGap','headingAbove','headingBelow','listGap','cellPaddingY','cellPaddingX','mathMargin','maxWidth','cjkFont','latinFont'])assert.ok(zh.labels[key]&&en.labels[key],key);
 for(const name of [...PRESET_NAMES,'custom'])assert.ok(zh.presetNames[name]&&en.presetNames[name]);
 assert.equal(zh.button,'排版');assert.equal(en.button,'Typography');assert.equal(zh.presetNames.compact+zh.presetNames.standard+zh.presetNames.relaxed,'紧凑标准宽松');assert.equal(zh.reset,'恢复默认');assert.equal(zh.cjkNames.system,'系统默认');assert.equal(zh.cjkNames.serif,'宋体（衬线）');assert.equal(zh.cjkNames.sans,'黑体（无衬线）');assert.equal(zh.full,'全宽');
 assert.match(web('note.html'),/<button id="note-typography" type="button"><\/button>/);
 const panel=web('note-typography-panel.mjs');
 assert.match(panel,/event\.key === 'Escape'/);assert.match(panel,/aria-expanded/);assert.match(panel,/htmlFor/);assert.match(panel,/role', 'status'/);
 assert.doesNotMatch(panel+web('note-typography.mjs'),/https?:\/\/|fetch\(|localStorage/,'the panel itself neither fetches nor stores; persistence is injected');
 const editor=web('note-editor.mjs');assert.match(editor,/localInfo\?\.local\?saveTypography:null/,'demo mode passes no saver: page session only');
});
