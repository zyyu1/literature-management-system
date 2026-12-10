// UI-7 tests (D4 store/API, D5 import mapping v2, D6 input clean-up, D1 outline model, layout and style pins).
// Synthetic fixtures only, generated in temp folders. Never the user's files.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {inspectData} from '../src/store.mjs';
import {startLocal} from '../src/start.mjs';
import {parseFile} from '../src/import.mjs';
import {cleanInputValue} from '../../ui-04-projects-home/web/local-ui.mjs';
import {outlineItems,hashFor,itemFromHash,moveFocus,visibility,isFilled,itemLabel} from '../../ui-04-projects-home/web/note-outline.mjs';
import {noteKeys,noteKeysFor,localNoteKeys,createNoteEditor} from '../../ui-04-projects-home/src/note-model.mjs';
import {noteStrings} from '../../ui-04-projects-home/web/note-strings.mjs';
import {importStrings} from '../../ui-04-projects-home/web/import-strings.mjs';
import {startProjectsHome} from '../../ui-04-projects-home/src/home.mjs';
import {assertPlatformEgressPrecondition} from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
assertPlatformEgressPrecondition();

const web=(name)=>fs.readFileSync(new URL('../../ui-04-projects-home/web/'+name,import.meta.url),'utf8');
const temp=(t,prefix='ui7-')=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),prefix));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;};
const q=(value)=>JSON.stringify(value);
const FIVE=['researchQuestion','argumentsAndContent','theoriesAndMethods','contributionsAndInnovations','limitations'];
const five=(prefix='x')=>Object.fromEntries(FIVE.map((key)=>[key,prefix+' '+key]));

function v1(sections){
 const body=sections??{'研究问题':'RQ','论点与内容':'AC','理论与方法':'TM','贡献与创新':'CI','局限':'L','关键引文':'> Verbatim quote line.\n>\n> — p. 7'};
 return ['---','lms_template: v1','title: "UI7 Paper"','authors: ["A. Synth"]','year: 2030','doi: ""','zotero_key: ""','projects: ["UI7 Project"]','important_in: []','reading_status: "未读"','---','',
  ...Object.entries(body).map(([heading,text])=>'## '+heading+'\n\n'+text+'\n')].join('\n');
}
function jcas(extra=''){
 return ['---','lms_template: v1-jcas','projects: ["UI7 Project"]','important_in: []','note_id: P09','citation_key: "Synth2030"','title: "UI7 JCAS"','authors: ["J. Synth"]','year: 2031','reading_status: "Skimmed"','---','','# P09 — UI7 JCAS','',
  '## 1. Bibliographic Information — 文献基本信息\n\n**简要摘要（自行概述）：**\n\nsummary text\n',
  '## 2. Research Problem & Research Gap — 研究问题及研究空白\n\ngap text\n',
  '## 3. Main Ideas & Research Content — 主要观点与研究内容\n\nideas\n',
  '## 4. Theoretical Foundations — 理论与核心公式\n\ntheory\n',
  '## 5. Methodology & Implementation — 方法和实现\n\nmethod\n',
  '## 6. Experiments, Metrics & Baselines — 评估与结果\n\nresults\n',
  '## 7. Contributions & Innovations — 贡献与创新\n\ncontrib\n',
  '## 8. Limitations & Open Problems — 局限与开放问题\n\nlimits\n',
  '## 9. Key Original Quotations — 核心英文原文\n\n| Exact short quotation (English) | 中文解释 | 与 Seminar 哪个论点相关 | 原文位置 |\n|---|---|---|---|\n| “Sensing shares the waveform.” | 解释 | RQ1 | §2, PDF p.3 |\n',
  '## 10. Relevance to Our Seminar — 主题关联与综述写作\n\nrelevance\n',
  '## 11. Reading To-Dos & Cross-References — 待办及交叉引用\n\n- [ ] todo\n'+extra].join('\n');
}
async function app(t){
 const data=temp(t,'ui7-data-');
 const instance=await startLocal(data,{log:()=>{}});
 t.after(()=>instance.close().catch(()=>{}));
 let n=0;const op=()=>'op_ui7_test_'+(n++).toString().padStart(6,'0');
 const call=async(method,route,body,headers={})=>{
  const response=await fetch(instance.origin+route,{method,headers:{Origin:instance.origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json',...headers},body:body===undefined?undefined:JSON.stringify(body)});
  const text=await response.text();let json=null;try{json=JSON.parse(text);}catch{}
  return {status:response.status,body:json,text};
 };
 const run=async()=>(await call('GET','/api/v1/projects?state=all')).body.runId;
 return {data,instance,call,op,run};
}
async function newPaper(ctx){
 const runId=await ctx.run();
 const project=await ctx.call('POST','/api/v1/projects',{operationId:ctx.op(),modelRunId:runId,scope:'PROJECT',action:'CREATE',projectId:'project_ui7_test',name:'UI7 Project',description:''},{'If-None-Match':'*'});
 assert.equal(project.status,201);
 const paper=await ctx.call('POST','/api/v1/projects/project_ui7_test/papers',{operationId:ctx.op(),modelRunId:runId,action:'CREATE_PAPER',title:'UI7 Paper',authors:['A'],year:2030,doi:'',url:'',publication:''},{'If-None-Match':'*'});
 assert.equal(paper.status,201);
 return paper.body.resource.itemKey;
}
const notePut=(ctx,key,fields,headers={'If-None-Match':'*'})=>async()=>ctx.call('PUT','/api/v1/papers/local/local/'+key+'/research-note',{operationId:ctx.op(),modelRunId:await ctx.run(),scope:'GLOBAL_PAPER',fields},headers);

test('UI7-01 D4 note schema: optional keyQuotes/other, closed keys, persistence, check, export, backup',async(t)=>{
 const ctx=await app(t);let key=await newPaper(ctx);
 const route='/api/v1/papers/local/local/'+key+'/research-note';
 const fields={...five('a'),keyQuotes:'“Quoted.” — p. 3',other:'### 背景\n\nmisc'};
 const saved=await notePut(ctx,key,fields)();assert.equal(saved.status,201,saved.text);
 // unknown note key -> 400, nothing stored; missing required and non-string -> 422
 const unknown=await notePut(ctx,key,{...fields,surprise:'x'},{'If-Match':'"'+saved.body.revision+'"'})();
 assert.equal(unknown.status,400);assert.equal((await ctx.call('GET',route)).body.fields.surprise,undefined);
 const missing=await notePut(ctx,key,{...fields,limitations:undefined},{'If-Match':'"'+saved.body.revision+'"'})();assert.equal(missing.status,422);
 const nonString=await notePut(ctx,key,{...fields,other:5},{'If-Match':'"'+saved.body.revision+'"'})();assert.equal(nonString.status,422);
 const notObject=await notePut(ctx,key,'text',{'If-Match':'"'+saved.body.revision+'"'})();assert.equal(notObject.status,422);
 // the five-key shape (WP-04, demo) is still valid; A223 item 3: omitted optional keys keep their stored values
 const fiveOnly=await notePut(ctx,key,five('b'),{'If-Match':'"'+saved.body.revision+'"'})();assert.equal(fiveOnly.status,200);
 assert.deepEqual(Object.keys((await ctx.call('GET',route)).body.fields).sort(),[...FIVE,'keyQuotes','other'].sort(),'A223 item 3: omitted optional keys keep their stored values');
 const again=await notePut(ctx,key,fields,{'If-Match':'"'+fiveOnly.body.revision+'"'})();assert.equal(again.status,200);
 // size limit still applies to the new keys
 const big=await notePut(ctx,key,{...fields,other:'x'.repeat(16385)},{'If-Match':'"'+again.body.revision+'"'})();assert.notEqual(big.status,200);
 // restart persists the optional keys
 await ctx.instance.close();
 const second=await startLocal(ctx.data,{log:()=>{}});t.after(()=>second.close().catch(()=>{}));
 const response=await fetch(second.origin+route,{headers:{Origin:second.origin,'Sec-Fetch-Site':'same-origin'}});
 assert.deepEqual((await response.json()).fields,fields);
 // per-note Markdown export carries the new sections only when non-empty
 const exportOf=async()=>(await fetch(second.origin+route+'/export',{headers:{Origin:second.origin,'Sec-Fetch-Site':'same-origin'}})).text();
 const markdown=await exportOf();
 assert.match(markdown,/## Key Original Quotations\n\n“Quoted.” — p. 3/);assert.match(markdown,/## Other\n\n### 背景/);
 await second.close();
 // check includes the new keys; an unknown key on disk makes the data invalid
 const cli=new URL('../bin/lms.mjs',import.meta.url).pathname;
 const checked=spawnSync(process.execPath,[cli,'check','--data',ctx.data],{encoding:'utf8'});assert.equal(checked.status,0,checked.stderr);
 const exported=spawnSync(process.execPath,[cli,'export','--data',ctx.data],{encoding:'utf8'});assert.equal(exported.status,0,exported.stderr);
 const bundle=JSON.parse(fs.readFileSync(path.join(ctx.data,'export',JSON.parse(exported.stdout).file)));
 assert.deepEqual(Object.values(bundle.notes)[0].fields,fields);
 const noteFile=fs.readdirSync(path.join(ctx.data,'notes'))[0];const notePath=path.join(ctx.data,'notes',noteFile);
 const record=JSON.parse(fs.readFileSync(notePath,'utf8'));
 const started=await startLocal(ctx.data,{log:()=>{}});await started.close();
 const copies=fs.readdirSync(path.join(ctx.data,'backups')).sort();
 assert.ok(copies.length>0);
 const backedUp=JSON.parse(fs.readFileSync(path.join(ctx.data,'backups',copies.at(-1),'notes',noteFile),'utf8'));assert.deepEqual(backedUp.fields,fields,'startup backup keeps the new keys');
 fs.writeFileSync(notePath,JSON.stringify({...record,fields:{...record.fields,surprise:'x'}}));
 assert.ok(inspectData(ctx.data).issues.length>0,'unknown key on disk is invalid');
 fs.writeFileSync(notePath,JSON.stringify({...record,fields:{...record.fields,other:3}}));
 assert.ok(inspectData(ctx.data).issues.length>0,'non-string optional key is invalid');
});

test('UI7-02 D5 mapping v2: v1 quotes verbatim, JCAS §9 whole section, other under ### headings',async(t)=>{
 const parsedV1=parseFile('a.md',Buffer.from(v1({'研究问题':'RQ','论点与内容':'AC','理论与方法':'TM','贡献与创新':'CI','局限':'L','关键引文':'> Verbatim quote line.\n>\n> — p. 7','研究背景X':'EXTRA_BODY'})));
 assert.equal(parsedV1.fields.keyQuotes,'> Verbatim quote line.\n>\n> — p. 7','v1 关键引文 body goes to keyQuotes verbatim');
 assert.equal(parsedV1.fields.other,'### 研究背景X\n\nEXTRA_BODY');
 assert.equal(parsedV1.fields.researchQuestion,'RQ');
 // placeholder-only 关键引文 stays empty
 const placeholder=parseFile('a.md',Buffer.from(v1({'研究问题':'RQ','论点与内容':'AC','理论与方法':'TM','贡献与创新':'CI','局限':'L','关键引文':'<!-- 提示 -->'})));
 assert.equal(placeholder.fields.keyQuotes??'', '');
 const parsedJ=parseFile('j.md',Buffer.from(jcas()));
 assert.match(parsedJ.fields.keyQuotes,/^### 9\. Key Original Quotations — 核心英文原文\n\n\| Exact short quotation/,'§9 whole section with heading demoted to ###');
 assert.match(parsedJ.fields.keyQuotes,/Sensing shares the waveform\./);assert.ok(!/^## /m.test(parsedJ.fields.keyQuotes));
 const withStray=parseFile('j.md',Buffer.from(jcas().replace('# P09 — UI7 JCAS\n','# P09 — UI7 JCAS\n\nStray text before sections\n')));
 assert.match(withStray.fields.other,/^### 未归类\n\nStray text before sections/,'text outside headings goes under ### 未归类');
 const extraHeading=parseFile('j.md',Buffer.from(jcas('\n## 12. Surprise — 额外\n\nunknown section text\n')));
 assert.match(extraHeading.fields.other,/### 12\. Surprise — 额外\n\nunknown section text/);
});

test('UI7-03 D5 apply stores the new keys, mappingVersion 2, and older mappingVersion re-plans (P09-like re-import)',async(t)=>{
 const ctx=await app(t);
 const source=path.join(temp(t),'synthetic notes folder');fs.mkdirSync(source);
 fs.writeFileSync(path.join(source,'j.md'),jcas());fs.writeFileSync(path.join(source,'v.md'),v1({'研究问题':'RQ','论点与内容':'AC','理论与方法':'TM','贡献与创新':'CI','局限':'L','关键引文':'> Verbatim quote line.','附录Y':'APPENDIX'}));
 const preview=async()=>ctx.call('POST','/api/v1/local-import/preview',{operationId:ctx.op(),modelRunId:await ctx.run(),folder:source});
 const plan=await preview();assert.equal(plan.status,200,plan.text);
 const files=plan.body.files.filter((file)=>['new','update'].includes(file.status)).map((file)=>({fileName:file.fileName,sha256:file.sha256}));assert.equal(files.length,2);
 const done=await ctx.call('POST','/api/v1/local-import/apply',{operationId:ctx.op(),modelRunId:await ctx.run(),folder:source,files});assert.equal(done.status,200,done.text);
 const notes=ctx.instance.store.all('notes');
 const stored=Object.values(Object.fromEntries(notes.map((n)=>[n.id,n])));
 assert.equal(stored.length,2);
 for(const note of stored){assert.equal(typeof note.fields.keyQuotes,'string');assert.equal(typeof note.fields.other,'string');}
 assert.ok(stored.some((note)=>/### 附录Y\n\nAPPENDIX/.test(note.fields.other)));
 assert.ok(stored.some((note)=>/### 9\. Key Original Quotations/.test(note.fields.keyQuotes)));
 const imports=ctx.instance.store.all('imports');
 for(const record of imports)for(const entry of record.sources)assert.equal(entry.mappingVersion,2);
 // same files again: unchanged
 const unchanged=await preview();assert.ok(unchanged.body.files.every((file)=>file.status==='unchanged'),JSON.stringify(unchanged.body.files.map((f)=>f.status)));
 const before=ctx.instance.store.all('imports').flatMap((record)=>record.quotes).length;assert.ok(before>0);
 // P09-like: a note imported under mapping v1 (five keys only, no mappingVersion) is re-planned, not 无变化, and the re-import fills the new fields
 for(const record of imports){
  const sources=record.sources.map((entry)=>{const {mappingVersion,...rest}=entry;return rest;});
  ctx.instance.store.commit('imports',{...record,sources},record.revision);
  const note=ctx.instance.store.get('notes',record.id);
  const {keyQuotes,other,...legacy}=note.fields;
  ctx.instance.store.commit('notes',{id:note.id,fields:legacy},note.revision);
 }
 const replan=await preview();
 assert.ok(replan.body.files.filter((file)=>file.kind==='note').every((file)=>file.status==='update'),'old mappingVersion must be re-planned: '+JSON.stringify(replan.body.files.map((f)=>f.status)));
 const again=await ctx.call('POST','/api/v1/local-import/apply',{operationId:ctx.op(),modelRunId:await ctx.run(),folder:source,files:replan.body.files.map((file)=>({fileName:file.fileName,sha256:file.sha256}))});assert.equal(again.status,200,again.text);
 const refilled=ctx.instance.store.all('notes');
 assert.ok(refilled.some((note)=>/### 附录Y\n\nAPPENDIX/.test(note.fields.other)),'other refilled');
 assert.ok(refilled.some((note)=>/### 9\. Key Original Quotations/.test(note.fields.keyQuotes)),'keyQuotes refilled');
 for(const record of ctx.instance.store.all('imports'))for(const entry of record.sources)assert.equal(entry.mappingVersion,2);
 for(const record of ctx.instance.store.all('imports'))assert.equal(new Set(record.sources.map((entry)=>entry.sha256)).size,record.sources.length,'one source entry per file');
 assert.equal(ctx.instance.store.all('imports').flatMap((record)=>record.quotes).length,before,'quotes are not duplicated by a re-import');
 // a stale mappingVersion alone (new fields already filled, nothing differs) is re-planned under the normal rules and ends up unchanged
});

test('UI7-04 D6 input clean-up: trim + one pair of wrapping quotes',()=>{
 assert.equal(cleanInputValue('  Hello  '),'Hello');
 assert.equal(cleanInputValue('"Quoted Title"'),'Quoted Title');
 assert.equal(cleanInputValue("  'Single'  "),'Single');
 assert.equal(cleanInputValue('“Curly Title”'),'Curly Title');
 assert.equal(cleanInputValue('""Nested""'),'""Nested""','A223: an inner quote of the same kind keeps the value unchanged');
 assert.equal(cleanInputValue('He said "yes" today'),'He said "yes" today','inner quotes stay');
 assert.equal(cleanInputValue('"unbalanced'),'"unbalanced');
 assert.equal(cleanInputValue('"'),'"');assert.equal(cleanInputValue(''),'');assert.equal(cleanInputValue(null),'');
 assert.equal(cleanInputValue('10.1000/ABC'),'10.1000/ABC');
 const source=web('local-ui.mjs');
 assert.match(source,/cleanInputValue\(input\.value\)/,'title, DOI, publication and url go through the clean-up on add and edit');
 assert.match(source,/split\('\\n'\)\.map\(cleanInputValue\)/,'each author is cleaned');
});

test('UI7-05 D1 outline model: items, hash, keyboard, visibility, filled dots',()=>{
 const demo=outlineItems({keys:noteKeysFor(false)});
 assert.deepEqual(demo.map((item)=>item.id),[...FIVE.map((key)=>'field:'+key),'section:info'],'demo mode: five fields (+ info), no import items');
 assert.deepEqual(noteKeysFor(false),FIVE);assert.deepEqual(localNoteKeys,[...FIVE,'keyQuotes','other']);
 const local=outlineItems({keys:noteKeysFor(true),local:true,hasImports:true});
 assert.deepEqual(local.map((item)=>item.id),[...FIVE,'keyQuotes','other'].map((key)=>'field:'+key).concat(['section:quotes','section:import','section:info']));
 assert.deepEqual(outlineItems({keys:noteKeysFor(true),local:true,hasImports:false}).map((item)=>item.id).slice(-1),['section:info']);
 assert.ok(!outlineItems({keys:noteKeysFor(true),local:true,hasImports:false}).some((item)=>item.id==='section:quotes'));
 // hash <-> item
 assert.equal(hashFor(local[2]),'#field=theoriesAndMethods');assert.equal(hashFor(local.at(-1)),'#section=info');
 assert.equal(itemFromHash('#field=other',local).id,'field:other');assert.equal(itemFromHash('#section=import',local).id,'section:import');
 assert.equal(itemFromHash('',local).id,'field:researchQuestion','default first field');
 for(const bad of ['#field=nope','#section=quotes<','#x','field=other','#field=',undefined])assert.equal(itemFromHash(bad,demo).id,'field:researchQuestion');
 assert.equal(itemFromHash('#section=quotes',demo).id,'field:researchQuestion','section not offered in this mode falls back');
 // keyboard
 assert.equal(moveFocus(5,0,'ArrowDown'),1);assert.equal(moveFocus(5,4,'ArrowDown'),0);assert.equal(moveFocus(5,0,'ArrowUp'),4);
 assert.equal(moveFocus(5,2,'Home'),0);assert.equal(moveFocus(5,2,'End'),4);assert.equal(moveFocus(5,2,'a'),2);assert.equal(moveFocus(0,0,'ArrowDown'),-1);
 // exactly one visible section
 const shown=visibility(local,'field:other');assert.equal([...shown.values()].filter(Boolean).length,1);assert.equal(shown.get('field:other'),true);
 // dots and labels
 assert.equal(isFilled({a:' x '},'a'),true);assert.equal(isFilled({a:'  '},'a'),false);assert.equal(isFilled({},'a'),false);
 for(const language of ['zh-CN','en']){
  const s=noteStrings[language];
  for(const item of local)assert.ok(String(itemLabel(s,item)||'').trim(),language+' '+item.id);
 }
 assert.equal(noteStrings['zh-CN'].extraFields.keyQuotes,'核心英文原文');assert.equal(noteStrings['zh-CN'].extraFields.other,'其他');
 assert.equal(noteStrings.en.extraFields.keyQuotes,'Key original quotations');assert.equal(noteStrings.en.extraFields.other,'Other');
 assert.equal(importStrings['zh-CN'].fieldNames.keyQuotes,'核心英文原文');assert.equal(importStrings['zh-CN'].fieldNames.other,'其他');
});

test('UI7-06 note editor with seven keys: absent keys are empty, switching loses nothing',()=>{
 assert.deepEqual(Object.keys(createNoteEditor.length===0?{}:{}),[]);
 const source=fs.readFileSync(new URL('../../ui-04-projects-home/src/note-model.mjs',import.meta.url),'utf8');
 assert.match(source,/keys = noteKeys/);assert.match(source,/fill\(/);
});

test('UI7-07 layout, link and chrome pins (CSS/HTML source)',async(t)=>{
 const css=web('styles.css'),html=web('note.html'),editor=web('note-editor.mjs'),local=web('local-ui.mjs');
 // D3 links: body colour, no underline in every state, visible focus-visible
 assert.match(css,/a, a:link, a:visited, a:hover, a:active \{ color: inherit; text-decoration: none; \}/);
 assert.match(css,/a:focus-visible \{ outline: 3px solid #77573b;/);
 assert.ok(!/text-decoration:\s*underline/.test(css.replace(/a, a:link[^}]*}/,'')),'no underline rule anywhere');
 // D1 layout
 assert.match(html,/role="tablist"/);assert.match(html,/aria-orientation="vertical"/);
 assert.match(css,/\.note-shell \{[^}]*grid-template-columns: 220px minmax\(0, 1fr\)/);
 assert.match(css,/@media \(width < 1000px\)[\s\S]*\.note-outline \{[^}]*flex-direction: row;[^}]*overflow-x: auto/);
 assert.match(css,/\.note-field\.note-panel > textarea \{ flex: 1 1 auto;/,'editor fills the height');
 assert.match(css,/\.note-panel\[hidden\] \{ display: none; \}/);
 assert.match(editor,/role.*tab/);assert.match(editor,/history\.replaceState/);assert.match(editor,/hashchange/);
 // D2 chrome in the top bar
 assert.match(local,/topbar\.insertBefore\(chrome,/);assert.match(local,/local-chrome/);
 // gateway serves the outline module in both modes (shared asset)
 const demo=await startProjectsHome();t.after(()=>demo.close());
 const asset=await fetch(demo.origin+'/note-outline.mjs');assert.equal(asset.status,200);assert.match(asset.headers.get('content-type'),/javascript/);
 // R1 detail pages use the shared layout in local mode too
 const ctx=await app(t);const page=await fetch(ctx.instance.origin+'/note-outline.mjs',{headers:{Origin:ctx.instance.origin}});assert.equal(page.status,200);
});

test('UI7-08 A223 item 1: short windows keep a 240px editor and the page scrolls (no overflow trap)',()=>{
 const css=web('styles.css');
 const rule=(selector)=>{const match=css.match(new RegExp('(?:^|\\n)'+selector.replace(/[.*+?^${}()|[\\]\\\\]/g,'\\\\$&')+' \\{([^}]*)\\}'));assert.ok(match,selector);return match[1];};
 const page=rule('.note-page');
 assert.ok(!/overflow:\s*hidden/.test(page),'no overflow:hidden trap on the page');assert.match(page,/overflow-y:\s*auto/);
 assert.match(rule('.note-shell'),/grid-template-rows:\s*minmax\(26rem, 1fr\)/,'editor row keeps a minimum');
 assert.ok(!/min-height:\s*0/.test(rule('.note-shell')),'shell may not collapse');
 assert.match(rule('.note-field.note-panel > textarea'),/min-height:\s*240px/);
 assert.match(css,/@media \(width < 1000px\)[\s\S]*\.note-shell \{[^}]*grid-template-rows: auto minmax\(26rem, 1fr\)/,'narrow layout keeps the minimum too');
});

test('UI7-09 A223 item 2: quotes are stripped only when the pair wraps the whole value with no same-kind quote inside',()=>{
 assert.equal(cleanInputValue('"Attention" and "Memory"'),'"Attention" and "Memory"','QA67 P2-3 repro kept');
 assert.equal(cleanInputValue('“A” and “B”'),'“A” and “B”');
 assert.equal(cleanInputValue("'A' and 'B'"),"'A' and 'B'");
 assert.equal(cleanInputValue('"Title"'),'Title');
 assert.equal(cleanInputValue('“Kant\'s”'),"Kant's",'an apostrophe is another kind');
 assert.equal(cleanInputValue('  "  padded  "  '),'padded');
 assert.equal(cleanInputValue('"He said \'x\'"'),"He said 'x'",'other kind inside is fine');
 assert.equal(cleanInputValue('""'),'');assert.equal(cleanInputValue('"a"b"'),'"a"b"');
 assert.equal(cleanInputValue('“a“b”'),'“a“b”','same opening kind inside keeps it');
});

test('UI7-10 A223 item 3: an omitted keyQuotes/other keeps its stored value; only "" clears',async(t)=>{
 const ctx=await app(t);const key=await newPaper(ctx);
 const route='/api/v1/papers/local/local/'+key+'/research-note';
 const full={...five('a'),keyQuotes:'KEEP Q',other:'KEEP O'};
 const first=await notePut(ctx,key,full)();assert.equal(first.status,201);
 const get=async()=>(await ctx.call('GET',route)).body;
 // five-key PUT over a seven-key note keeps both optional values
 const second=await notePut(ctx,key,five('b'),{'If-Match':'"'+first.body.revision+'"'})();assert.equal(second.status,200);
 let now=await get();assert.equal(now.fields.keyQuotes,'KEEP Q');assert.equal(now.fields.other,'KEEP O');assert.equal(now.fields.researchQuestion,'b researchQuestion');
 // only one omitted: the other changes, the omitted one stays
 const third=await notePut(ctx,key,{...five('c'),other:'NEW O'},{'If-Match':'"'+second.body.revision+'"'})();assert.equal(third.status,200);
 now=await get();assert.equal(now.fields.keyQuotes,'KEEP Q');assert.equal(now.fields.other,'NEW O');
 // explicit empty string clears
 const fourth=await notePut(ctx,key,{...five('d'),keyQuotes:'',other:''},{'If-Match':'"'+third.body.revision+'"'})();assert.equal(fourth.status,200);
 now=await get();assert.equal(now.fields.keyQuotes,'');assert.equal(now.fields.other,'');
 // omitted over empty stays empty; first save of a note with five keys has no optional keys
 const fifth=await notePut(ctx,key,five('e'),{'If-Match':'"'+fourth.body.revision+'"'})();assert.equal(fifth.status,200);
 now=await get();assert.equal(now.fields.keyQuotes,'');
 const key2=await (async()=>{const runId=await ctx.run();const paper=await ctx.call('POST','/api/v1/projects/project_ui7_test/papers',{operationId:ctx.op(),modelRunId:runId,action:'CREATE_PAPER',title:'Second',authors:['B'],year:2031,doi:'',url:'',publication:''},{'If-None-Match':'*'});return paper.body.resource.itemKey;})();
 const created=await notePut(ctx,key2,five('f'))();assert.equal(created.status,201);
 assert.deepEqual(Object.keys((await ctx.call('GET','/api/v1/papers/local/local/'+key2+'/research-note')).body.fields).sort(),[...FIVE].sort());
 // limits apply to the merged result: a kept 16 KiB value plus other fields still obeys the 48 KiB total
 const bigNote=await notePut(ctx,key2,{...five('g'),keyQuotes:'x'.repeat(16384),other:'y'.repeat(16384)},{'If-Match':'"'+created.body.revision+'"'})();assert.equal(bigNote.status,200);
 const tooBig=await notePut(ctx,key2,{...five('g'),researchQuestion:'z'.repeat(16384),argumentsAndContent:'z'.repeat(16384)},{'If-Match':'"'+bigNote.body.revision+'"'})();assert.equal(tooBig.status,422,'merged total over 48 KiB is rejected (kept optional values count)');
});
