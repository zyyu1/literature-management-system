// FIX-1 tests (deferred fix pack, items 1-7): one test per item plus the QA repros. Synthetic data only, generated in temp folders.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {openStore,inspectData} from '../src/store.mjs';
import {startLocal} from '../src/start.mjs';
import {parseFile,parseFrontMatter} from '../src/import.mjs';
import {cleanPaperInput} from '../src/api.mjs';
import {cleanInputValue} from '../../ui-04-projects-home/web/local-ui.mjs';
import {DEFAULT_TYPOGRAPHY} from '../../ui-04-projects-home/web/note-typography.mjs';
import {renderNote} from '../../ui-04-projects-home/src/note-preview.mjs';
import {renderNote as oracle} from './fixtures/note-preview-96f2cea.mjs';
import {removeTree} from '../scripts/cleanup.mjs';
import {assertPlatformEgressPrecondition} from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
assertPlatformEgressPrecondition();

const here=(relative)=>fileURLToPath(new URL(relative,import.meta.url));
const web=(name)=>fs.readFileSync(here('../../ui-04-projects-home/web/'+name),'utf8');
const temp=(t,prefix='fix1-')=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),prefix));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;};
const settingsFile=(data)=>path.join(data,'settings','typography.json');
const standard={...DEFAULT_TYPOGRAPHY};
const custom={...standard,preset:'custom',fontSize:18,paragraphGap:1.2};
let counter=0;const op=()=>'op_fix1_'+String(++counter).padStart(6,'0');
async function call(app,method,route,body,headers={}){
 const response=await fetch(app.origin+route,{method,headers:{Origin:app.origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json',...headers},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 const text=await response.text();let json=null;try{json=JSON.parse(text);}catch{}
 return {status:response.status,body:json,text};
}
const runIdOf=async(app)=>(await call(app,'GET','/api/v1/projects?state=all')).body.runId;
async function newProject(app,id='project_fix1'){
 const runId=await runIdOf(app);
 const created=await call(app,'POST','/api/v1/projects',{operationId:op(),modelRunId:runId,scope:'PROJECT',action:'CREATE',projectId:id,name:'FIX1 Project',description:''},{'If-None-Match':'*'});
 assert.equal(created.status,201,created.text);return {runId,id};
}

// ---- item 1: the read-only sections take every typography setting (QA72 P2-D). The computed styles are measured in the browser e2e. ----
test('FIX1-01 item 1: rendered content of 引文 / 导入信息 carries .note-rendered and every spacing rule covers it',()=>{
 const editor=web('note-editor.mjs');
 assert.match(editor,/const fill=\(target,source\)=>\{target\.classList\.add\('note-rendered'\);setRenderedHtml\(target,renderNote\(source,\{math\}\)\);\};/,'fill marks the target');
 assert.match(editor,/renderQuotes\([^\n]*,fill\);/);assert.match(editor,/renderRecord\([^\n]*,fill\);/,'both sections render through fill');
 const css=web('styles.css').replace(/\/\*[\s\S]*?\*\//g,'');
 const rules=[...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((match)=>({selector:match[1].trim(),body:match[2]}));
 const spacing=['--note-paragraph-gap','--note-heading-above','--note-heading-below','--note-list-gap','--note-cell-y','--note-cell-x','--note-math-margin'];
 const using=(variable,marker)=>rules.filter((rule)=>rule.body.includes('var('+variable+')')&&rule.selector.includes(marker)&&rule.selector!==marker);
 for(const variable of spacing){
  assert.ok(using(variable,'.note-block').length>0,variable+' is used for note blocks');
  assert.ok(using(variable,'.note-rendered').length>=using(variable,'.note-block').length,variable+' applies to .note-rendered wherever it applies to .note-block');
 }
 const find=(selector)=>rules.find((rule)=>rule.selector===selector);
 assert.ok(find('.note-rendered p').body.includes('var(--note-paragraph-gap)'));
 const heading=rules.find((rule)=>rule.body.includes('var(--note-heading-above) var(--note-heading-below)')&&rule.selector.includes('.note-rendered'));
 for(const level of ['h3','h4','h5','h6'])assert.ok(heading.selector.split(',').some((part)=>part.trim()==='.note-rendered '+level),level+' heading gaps in the sections');
 assert.ok(rules.some((rule)=>rule.selector.startsWith('.note-rendered:has(')&&rule.selector.includes(':first-child')&&rule.body.includes('var(--note-heading-above)')));
 assert.ok(rules.some((rule)=>rule.selector.startsWith('.note-rendered:has(')&&rule.selector.includes(':last-child')&&rule.body.includes('var(--note-heading-below)')));
 assert.ok(find('.note-rendered li + li, .note-rendered li > :is(ul, ol)').body.includes('var(--note-list-gap)'),'nested lists too');
 assert.ok(find('.note-rendered th, .note-rendered td').body.includes('padding: var(--note-cell-y) var(--note-cell-x)'));
 assert.ok(find('.note-rendered .math-display .katex-display').body.includes('var(--note-math-margin)'));
 assert.ok(rules.some((rule)=>rule.selector==='.note-section li + li'&&rule.body.includes('var(--note-list-gap)')),'the quotes list and the source list take the list gap');
 // the Amendment 2 rules for note blocks are still there, untouched
 assert.ok(find('.note-block p').body.includes('var(--note-paragraph-gap)'));
 // the section container is never given a typography-independent font size, line height or width
 assert.match(css,/\.note-field\.note-panel > :is\(\.note-blocks, textarea\), \.note-section \{[^}]*max-width: var\(--note-max-width\)/);
});

// ---- item 2: a typography write failure stays with that request (QA71 P2-C) ----
test('FIX1-02 item 2: a failed typography write is a 500 SETTINGS_WRITE_FAILED; the store stays writable and nothing partial is left',async(t)=>{
 const data=temp(t);let failing=null;
 const app=await startLocal(data,{log:()=>{},step:(stage)=>{if(failing&&stage===failing)throw new Error('injected '+stage);}});
 try{
  const {runId,id}=await newProject(app);
  const put=(settings)=>call(app,'PUT','/api/v1/local-settings/typography',{operationId:op(),modelRunId:runId,settings});
  // the very first save fails: no file, no temp file, the stored flag stays false
  for(const stage of ['write','fsync']){
   failing=stage;
   const failed=await put(custom);
   assert.equal(failed.status,500,stage);assert.deepEqual(failed.body,{error:{code:'SETTINGS_WRITE_FAILED'}},stage);
   assert.equal(fs.existsSync(settingsFile(data)),false,stage+': no file');
   assert.deepEqual(fs.readdirSync(path.join(data,'settings')),[],stage+': no temp file left behind');
   failing=null;
  }
  assert.equal(app.store.readOnly,false,'the store is not read-only');assert.deepEqual(app.store.issues,[]);assert.equal(app.store.typographyStored,false);
  const info=(await call(app,'GET','/api/v1/local-info')).body;assert.equal(info.readOnly,false);assert.deepEqual(info.reasons,[]);
  // a good save, then a failing one: the old file is untouched, byte for byte, and the old setting is still served
  assert.equal((await put(custom)).status,200);
  const disk=fs.readFileSync(settingsFile(data),'utf8');const second={...custom,fontSize:19};
  failing='write';const failedAgain=await put(second);failing=null;
  assert.equal(failedAgain.status,500);assert.equal(failedAgain.body.error.code,'SETTINGS_WRITE_FAILED');
  assert.equal(fs.readFileSync(settingsFile(data),'utf8'),disk,'the previous file is unchanged');assert.deepEqual(fs.readdirSync(path.join(data,'settings')),['typography.json'],'no temp file');
  assert.deepEqual((await call(app,'GET','/api/v1/local-settings/typography')).body.settings,custom,'GET still serves the saved setting');
  // other entities are untouched and still writable: a project, a paper and a note save normally
  const paper=await call(app,'POST','/api/v1/projects/'+id+'/papers',{operationId:op(),modelRunId:runId,action:'CREATE_PAPER',title:'After failure',authors:['A'],year:2030,doi:'',url:'',publication:''},{'If-None-Match':'*'});
  assert.equal(paper.status,201,paper.text);
  const key=paper.body.resource.itemKey;
  const fields=Object.fromEntries(['researchQuestion','argumentsAndContent','theoriesAndMethods','contributionsAndInnovations','limitations'].map((name)=>[name,name]));
  const note=await call(app,'PUT','/api/v1/papers/local/local/'+key+'/research-note',{operationId:op(),modelRunId:runId,scope:'GLOBAL_PAPER',fields},{'If-None-Match':'*'});
  assert.equal(note.status,201,note.text);
  assert.equal((await call(app,'POST','/api/v1/local-export',{modelRunId:runId})).status,200,'export still works');
  // and the setting can be saved again once the fault is gone
  assert.equal((await put(second)).status,200);assert.deepEqual(JSON.parse(fs.readFileSync(settingsFile(data),'utf8')).settings,second);
 }finally{await app.close();}
});
test('FIX1-02b item 2: QA71 repro - `settings` is a regular file, so the folder cannot be created: 500 for the setting only',async(t)=>{
 const data=temp(t);openStore(data).close();
 fs.writeFileSync(path.join(data,'settings'),'not a folder');
 const app=await startLocal(data,{log:()=>{}});
 try{
  assert.equal(app.store.readOnly,false,'a settings file that is not a folder is a soft note, not an issue');
  const {runId}=await newProject(app);
  const failed=await call(app,'PUT','/api/v1/local-settings/typography',{operationId:op(),modelRunId:runId,settings:custom});
  assert.equal(failed.status,500);assert.equal(failed.body.error.code,'SETTINGS_WRITE_FAILED');
  assert.equal(app.store.readOnly,false);assert.equal((await call(app,'GET','/api/v1/local-info')).body.readOnly,false);
  assert.equal((await call(app,'POST','/api/v1/projects',{operationId:op(),modelRunId:runId,scope:'PROJECT',action:'CREATE',projectId:'project_after',name:'After',description:''},{'If-None-Match':'*'})).status,201,'projects still save');
  assert.equal(fs.readFileSync(path.join(data,'settings'),'utf8'),'not a folder','the blocking file is left alone');
 }finally{await app.close();}
});
test('FIX1-02c item 2: the store-level failure is SETTINGS_WRITE_FAILED, other write failures still make the store read-only',(t)=>{
 const data=temp(t);let failing=false;
 const store=openStore(data,{step:(stage)=>{if(failing&&stage==='write')throw new Error('injected');}});
 try{
  failing=true;assert.throws(()=>store.setTypography(custom),/SETTINGS_WRITE_FAILED/);failing=false;
  assert.equal(store.readOnly,false);assert.equal(store.typographyStored,false);assert.deepEqual(store.typography(),standard);
  assert.deepEqual(store.setTypography(custom),custom);
  // an entity write failure keeps its fail-closed behaviour (R1-02)
  const project={id:'project_x',name:'X',description:'',archived:false,createdAt:'t',updatedAt:'t',associations:{}};
  failing=true;assert.throws(()=>store.commit('projects',project,null),/injected/);failing=false;
  assert.equal(store.readOnly,true);assert.ok(store.issues.includes('WRITE_FAILED'));
 }finally{store.close();}
});

// ---- item 3: `lms check` prints the soft notes (QA71 P2-B) ----
test('FIX1-03 item 3: lms check prints one SOFT_NOTE line per soft note after the issues; the exit code ignores them',(t)=>{
 const cli=here('../bin/lms.mjs');
 const run=(data)=>spawnSync(process.execPath,[cli,'check','--data',data],{encoding:'utf8'});
 const data=temp(t);const store=openStore(data);store.close();
 const clean=run(data);assert.equal(clean.status,0,clean.stderr);
 assert.equal(clean.stdout.trim().split('\n').length,1,'no soft note: the output is the one JSON line it always was');
 assert.deepEqual(Object.keys(JSON.parse(clean.stdout)).sort(),['counts','ignoredTemporaryCount','issues']);
 fs.mkdirSync(path.dirname(settingsFile(data)));fs.writeFileSync(settingsFile(data),'{not json');
 const before=JSON.stringify(fs.readdirSync(data).sort().map((name)=>[name,fs.statSync(path.join(data,name)).mtimeMs]));
 const noted=run(data);
 assert.equal(noted.status,0,'soft notes never change the exit code');
 const lines=noted.stdout.trim().split('\n');
 assert.deepEqual(JSON.parse(lines[0]).issues,[]);assert.deepEqual(lines.slice(1),['SOFT_NOTE INVALID_TYPOGRAPHY_SETTINGS'],'the note follows the JSON line, one line each');
 assert.equal(JSON.stringify(fs.readdirSync(data).sort().map((name)=>[name,fs.statSync(path.join(data,name)).mtimeMs])),before,'check stays non-mutating');
 // out-of-range values are the same note; a valid file prints none
 fs.writeFileSync(settingsFile(data),JSON.stringify({schemaVersion:1,settings:{...custom,fontSize:99}}));assert.match(run(data).stdout,/SOFT_NOTE INVALID_TYPOGRAPHY_SETTINGS/);
 fs.writeFileSync(settingsFile(data),JSON.stringify({schemaVersion:1,settings:custom}));const valid=run(data);assert.equal(valid.status,0);assert.equal(valid.stdout.trim().split('\n').length,1);
 // an issue still fails the command, and the soft note is printed after it
 fs.writeFileSync(settingsFile(data),'x');fs.writeFileSync(path.join(data,'projects','broken.json'),'{');
 const failing=run(data);assert.equal(failing.status,1);
 const failingLines=failing.stdout.trim().split('\n');assert.ok(JSON.parse(failingLines[0]).issues.length>0);assert.equal(failingLines.at(-1),'SOFT_NOTE INVALID_TYPOGRAPHY_SETTINGS');
});

// ---- item 4: emphasis fidelity against the 96f2cea renderer (QA71 P2-A) ----
const QA_REPROS=['*c`*y*```','_b`_u_```','~~>`~~d~~```','*``*i*`','*# *\\*','_文 _\\_','***\\**'];
test('FIX1-04 item 4: QA repros render as the 96f2cea renderer does (CommonMark-correct), not literally',()=>{
 for(const source of QA_REPROS)assert.equal(renderNote(source),oracle(source),JSON.stringify(source));
 assert.equal(renderNote('*c`*y*```'),'<p>*c`<em>y</em>```</p>');
 assert.equal(renderNote('_b`_u_```'),'<p>_b`<em>u</em>```</p>');
 assert.equal(renderNote('~~>`~~d~~```'),'<p>~~&gt;`<del>d</del>```</p>');
 assert.equal(renderNote('*# *\\*'),'<p>*# <em>\\</em></p>');
 assert.equal(renderNote('***\\**'),'<p>*<strong>\\</strong></p>');
});
function generator(seed){
 let state=seed>>>0;const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/2**32;};
 const atoms=['*','**','_','__','~~','~','`','``','```','\\','\\*','\\_','\\`','[',']','](http://x.y)','](a)','[a](http://x.y)','$','$$','a','b','文',' ','\n','#','<','&','"','1','.'];
 return ()=>{let text='';const length=1+Math.floor(random()*14);for(let i=0;i<length;i++)text+=atoms[Math.floor(random()*atoms.length)];return text;};
}
test('FIX1-04b item 4: differential corpus - 30,000 generated strings mixing * _ ~~ backticks, escapes and links render identically',()=>{
 const next=generator(20261224);const different=[];let total=0;
 for(const source of QA_REPROS){total++;if(renderNote(source)!==oracle(source))different.push(source);}
 while(total<30000){const source=next();total++;if(renderNote(source)!==oracle(source))different.push(source);}
 assert.ok(total>=5000);
 assert.deepEqual(different.slice(0,5),[],'strings that render differently from the 96f2cea renderer ('+different.length+')');
});
test('FIX1-04c item 4: the pathological 16 KiB block still renders in <= 150 ms, and equals the oracle on smaller copies of every shape',()=>{
 const shapes={'*a ':'*a ','_a ':'_a ','~~a ':'~~a ','**a ':'**a ','__a ':'__a ','[':'[','[a':'[a','[a](':'[a](','`':'`','$$a ':'$$a ','*a`':'*a`','_a`':'_a`','~~a`':'~~a`','*\\':'*\\','*a\\*':'*a\\*','*`a':'*`a','*a`b*':'*a`b*','_a\\_ ':'_a\\_ ','*a ``':'*a ``','***\\**':'***\\**','~~\\`':'~~\\`'};
 for(const [name,unit] of Object.entries(shapes)){
  const big=unit.repeat(Math.ceil(16384/unit.length)).slice(0,16384);
  const started=performance.now();renderNote(big);const best=performance.now()-started;
  let fastest=best;for(let i=0;i<2;i++){const again=performance.now();renderNote(big);fastest=Math.min(fastest,performance.now()-again);}
  assert.ok(fastest<=150,name+' took '+fastest.toFixed(1)+' ms');
  const small=unit.repeat(Math.ceil(600/unit.length)).slice(0,600);
  assert.equal(renderNote(small),oracle(small),'same output as the oracle: '+name);
 }
 // an unclosed opener followed by a long run of valid emphasis stays correct and fast
 const long='*open '+'*x* '.repeat(3000);
 const started=performance.now();const html=renderNote(long);assert.ok(performance.now()-started<=150);
 assert.ok(html.startsWith('<p><em>open *x</em>'));assert.equal(renderNote('*open '+'*x* '.repeat(300)),oracle('*open '+'*x* '.repeat(300)));
 assert.equal(renderNote('*open '+'*x* '.repeat(50)),oracle('*open '+'*x* '.repeat(50)));
});

// ---- item 5: the R1 paper create/edit API cleans its input like the page (UI-7 Amendment 1 item 2) ----
test('FIX1-05 item 5: paper create and edit apply the wrapping-quote clean-up to title, DOI, publication, url and each author',async(t)=>{
 const data=temp(t);const app=await startLocal(data,{log:()=>{}});
 try{
  const {runId,id}=await newProject(app);
  const create=async(values)=>call(app,'POST','/api/v1/projects/'+id+'/papers',{operationId:op(),modelRunId:runId,action:'CREATE_PAPER',title:'T',authors:['A'],year:null,doi:'',url:'',publication:'',...values},{'If-None-Match':'*'});
  const first=await create({title:'  "Quoted Title"  ',doi:" '10.1000/ABC' ",publication:'“The Journal”',url:'"https://example.org/a"',authors:['"A. Smith"','  B. Jones  ',"'C. Lee'",'“D. Wu”','','  ','He said "yes" today']});
  assert.equal(first.status,201,first.text);
  const stored=app.store.get('papers',first.body.resource.itemKey);
  assert.equal(stored.title,'Quoted Title');assert.equal(stored.doi,'10.1000/ABC');assert.equal(stored.publication,'The Journal');assert.equal(stored.url,'https://example.org/a');
  assert.deepEqual(stored.authors,['A. Smith','B. Jones','C. Lee','D. Wu','He said "yes" today'],'authors are cleaned, empty ones dropped');
  // the same cases as the page's clean-up (UI7-04): kept, not stripped
  const kept=await create({title:'"Attention" and "Memory"',publication:'“A” and “B”',doi:"'A' and 'B'",authors:['""Nested""','"unbalanced','"']});
  assert.equal(kept.status,201,kept.text);const keptPaper=app.store.get('papers',kept.body.resource.itemKey);
  assert.equal(keptPaper.title,'"Attention" and "Memory"');assert.equal(keptPaper.publication,'“A” and “B”');assert.equal(keptPaper.doi,"'A' and 'B'");
  assert.deepEqual(keptPaper.authors,['""Nested""','"unbalanced','"']);
  assert.equal(cleanPaperInput({title:'“Kant\'s”',doi:'',publication:'',url:'',authors:[]}).title,"Kant's");
  // every value goes through the very function the page uses
  for(const value of ['  Hello  ','"Quoted Title"',"  'Single'  ",'“Curly Title”','""Nested""','He said "yes" today','"unbalanced','"','','10.1000/ABC','"A" and "B"'])
   assert.equal(cleanPaperInput({title:value,doi:value,publication:value,url:value,authors:[value]}).doi,cleanInputValue(value),JSON.stringify(value));
  // edit: PATCH SET_PAPER_DETAILS cleans too
  const key=first.body.resource.itemKey;
  const patched=await call(app,'PATCH','/api/v1/papers/local/local/'+key,{operationId:op(),modelRunId:runId,scope:'GLOBAL_PAPER',action:'SET_PAPER_DETAILS',title:' "Edited Title" ',authors:['"E. Fox"',' '],year:2031,doi:'"10.2000/X"',publication:" 'Pub' ",url:' "https://example.org/b" '},{'If-Match':'"'+first.body.resource.revision+'"'});
  assert.equal(patched.status,200,patched.text);
  const edited=app.store.get('papers',key);
  assert.equal(edited.title,'Edited Title');assert.deepEqual(edited.authors,['E. Fox']);assert.equal(edited.doi,'10.2000/X');assert.equal(edited.publication,'Pub');assert.equal(edited.url,'https://example.org/b');
  // validation still applies after the clean-up: a value that is only a quote pair is empty, and a non-string is refused, not coerced
  assert.equal((await create({title:'""'})).status,422);
  assert.equal((await create({title:5})).status,422);assert.equal((await create({authors:'A'})).status,422);assert.equal((await create({authors:[5]})).status,422);
  assert.equal((await create({url:'"ftp://example.org"'})).status,422);
  assert.equal((await create({doi:5})).status,422);
 }finally{await app.close();}
});
test('FIX1-05b item 5: the import path keeps its own rules (only the create and edit API cleans)',()=>{
 const source=fs.readFileSync(here('../src/api.mjs'),'utf8');
 assert.equal([...source.matchAll(/validatePaper\(cleanPaperInput\(body\)\)/g)].length,2,'create and edit');
 assert.match(source,/previewImport\(store,body\.folder,\{validatePaper\}\)/);assert.match(source,/applyImport\(store,body\.folder,importSelections\(body\.files\),\{validatePaper\}\)/,'import still gets the plain validator');
});

// ---- item 6: the YAML single-quoted '' escape (A215 limitation) ----
const meta=(lines)=>Object.fromEntries([...parseFrontMatter(lines)].map(([key,entry])=>[key,entry.value]));
const failsAt=(lines)=>{try{parseFrontMatter(lines);}catch(error){return error.line;}return null;};
test("FIX1-06 item 6: '' inside single-quoted arrays and scalars, including values with , or #",()=>{
 assert.deepEqual(meta([`authors: ['O''Brien, P.', 'D''Souza']`]).authors,["O'Brien, P.","D'Souza"],'two authors, the comma stays inside the first');
 assert.equal(meta([`title: 'it''s # x'`]).title,"it's # x");
 assert.equal(meta([`title: 'it''s # x'   # a real comment`]).title,"it's # x",'a comment after the closing quote is still a comment');
 assert.deepEqual(meta([`authors: ['a''', 'b']`]).authors,["a'",'b']);assert.deepEqual(meta([`authors: ['''x', 'y']`]).authors,["'x",'y']);
 assert.equal(meta([`title: ''''`]).title,"'");assert.equal(meta([`title: ''`]).title,'');assert.deepEqual(meta([`authors: ['', 'x']`]).authors,['','x']);
 assert.equal(meta([`title: 'a, b # c: d'`]).title,'a, b # c: d','single-quoted values with , # : need no escape');
 // earlier behaviour is unchanged: apostrophes in unquoted tokens, double quotes, plain scalars
 assert.deepEqual(meta([`authors: [O'Brien, D'Souza]`]).authors,["O'Brien","D'Souza"]);
 assert.deepEqual(meta([`authors: ["O'Brien, P.", 'x']`]).authors,["O'Brien, P.",'x']);assert.equal(meta([`title: "say \\"hi\\" # x"`]).title,'say "hi" # x');
 // unbalanced quotes stay an error with the line number
 assert.equal(failsAt([`title: 'abc`]),2);assert.equal(failsAt(['x: 1',`title: 'abc`]),3);assert.equal(failsAt([`authors: ['a', 'b`]),2);assert.equal(failsAt([`authors: ['a''b]`]),2);
 assert.equal(failsAt([`title: 'a'b'`]),2);assert.equal(failsAt([`title: '''`]),2);assert.equal(failsAt([`authors: ['a''', 'b`]),2);
});
test("FIX1-06b item 6: a whole file imports O'Brien-style values end to end; the README no longer lists the limitation",()=>{
 const file=['---','lms_template: v1',"title: 'it''s # x'","authors: ['O''Brien, P.', 'D''Souza']",'year: 2030','doi: ""','zotero_key: ""','projects: []','important_in: []','reading_status: "未读"','---','','## 研究问题','','RQ',''].join('\n');
 const parsed=parseFile('a.md',Buffer.from(file));
 assert.equal(parsed.outcome,'ok',JSON.stringify(parsed));assert.equal(parsed.meta.title,"it's # x");assert.deepEqual(parsed.meta.authors,["O'Brien, P.","D'Souza"]);
 const broken=parseFile('b.md',Buffer.from(file.replace("title: 'it''s # x'","title: 'it''s")));
 assert.equal(broken.outcome,'error');assert.equal(broken.reason,'YAML_SUBSET');assert.equal(broken.line,3);
 const readme=fs.readFileSync(here('../README.md'),'utf8');
 assert.match(readme,/FIX-1/);assert.match(readme,/single-quoted[^.\n]*`''`/,'the README states that the escape is supported');
 assert.doesNotMatch(readme,/fail-closed[^\n]*`''`|`''`[^\n]*fail-closed|known limitation[^\n]*`''`/i,'the old limitation text is gone');
});

// ---- item 7: INFO clean-ups ----
const UI8_SCRIPTS=['browser-smoke-ui8.mjs','browser-smoke-ui8-typography.mjs','mutation-check-ui8.mjs','mutation-check-ui8-typography.mjs'];
test('FIX1-07a item 7(a): no UI-8 script ends with a blank line (git diff --check)',()=>{
 for(const name of [...UI8_SCRIPTS,'cleanup.mjs','browser-smoke-fix1.mjs','mutation-check-fix1.mjs','verify-fix1-scope.mjs']){
  const text=fs.readFileSync(here('../scripts/'+name),'utf8');
  assert.ok(text.endsWith('\n')&&!text.endsWith('\n\n'),name+' ends with exactly one newline');
  assert.ok(!/[ \t]+\n/.test(text.replace(/`[^`]*`/gs,'')),name+' has no trailing whitespace');
 }
});
test('FIX1-07b item 7(b): removeTree waits and retries on ENOTEMPTY and never fails the run; profiles are unique per run',async(t)=>{
 const directory=temp(t,'fix1-rm-');const target=path.join(directory,'tree');fs.mkdirSync(path.join(target,'Default'),{recursive:true});fs.writeFileSync(path.join(target,'Default','x'),'1');
 const original=fs.rmSync;let calls=0;
 fs.rmSync=(...args)=>{if(++calls<=3)throw Object.assign(new Error('ENOTEMPTY'),{code:'ENOTEMPTY'});return original(...args);};
 try{await assert.doesNotReject(removeTree(target,{attempts:10,delayMs:5}),'ENOTEMPTY is retried, not thrown');}finally{fs.rmSync=original;}
 assert.equal(calls,4,'three failures then success');assert.equal(fs.existsSync(target),false);
 // a directory that never empties is reported and does not throw
 fs.mkdirSync(target);const errors=[];const log=console.error;console.error=(...args)=>errors.push(args.join(' '));
 fs.rmSync=()=>{throw Object.assign(new Error('ENOTEMPTY'),{code:'ENOTEMPTY'});};
 try{assert.equal(await removeTree(target,{attempts:3,delayMs:1}),false);}finally{fs.rmSync=original;console.error=log;}
 assert.match(errors.join('\n'),/CLEANUP_LEFTOVER ENOTEMPTY/);
 // another error is not swallowed
 fs.rmSync=()=>{throw Object.assign(new Error('boom'),{code:'EINVAL'});};
 try{await assert.rejects(removeTree(target,{attempts:3,delayMs:1}),/boom/);}finally{fs.rmSync=original;}
 // a writer that keeps adding files while the tree is removed does not fail the removal
 const busy=path.join(directory,'busy');fs.mkdirSync(busy);let stop=false;
 const writer=(async()=>{for(let i=0;!stop&&i<200;i++){try{fs.writeFileSync(path.join(busy,'f'+i),'x');}catch{}await new Promise((r)=>setTimeout(r,1));}})();
 await new Promise((r)=>setTimeout(r,20));assert.equal(await removeTree(busy,{attempts:60,delayMs:10}),true);stop=true;await writer;
 for(const name of ['browser-smoke-ui8.mjs','browser-smoke-ui8-typography.mjs']){
  const text=fs.readFileSync(here('../scripts/'+name),'utf8');
  assert.match(text,/fs\.mkdtempSync\(path\.join\(work,'chrome-profile-'\)\)/,name+': a unique profile directory per run');
  assert.match(text,/await stopChrome\(chrome\)/);assert.match(text,/await removeTree\(work\)/);assert.doesNotMatch(text,/fs\.rmSync\(work/);
 }
 for(const name of ['mutation-check-ui8.mjs','mutation-check-ui8-typography.mjs'])assert.match(fs.readFileSync(here('../scripts/'+name),'utf8'),/await removeTree\(scratch\)/,name);
});
test('FIX1-07c item 7(c): the typography drawer cannot be wider than the viewport (measured in the browser e2e at 320 px)',()=>{
 const css=web('styles.css');
 const rule=css.match(/\.typography-panel \{([^}]*)\}/)[1];
 assert.match(rule,/box-sizing: border-box/);assert.match(rule,/width: min\(24rem, 100%\)/);assert.doesNotMatch(rule,/100vw/,'100vw includes the scrollbar and pushed the drawer 15 px off screen');
 const strings=fs.readFileSync(here('../../ui-04-projects-home/web/note-strings.mjs'),'utf8');
 assert.match(strings,/saveFailed:'排版设置保存失败'/);assert.match(strings,/saveFailed:'Typography settings could not be saved'/,'item 2 wording');
});
