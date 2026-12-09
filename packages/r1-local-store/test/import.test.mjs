// P-IMP D12 tests. Synthetic fixtures only, generated in temp folders. Never the user's files.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {openStore,inspectData} from '../src/store.mjs';
import {startLocal} from '../src/start.mjs';
import {mapWindowsPath,resolveSourceFolder,parseFile,MAX_FILE_BYTES} from '../src/import.mjs';
import {importStrings} from '../../ui-04-projects-home/web/import-strings.mjs';
import {initialSelection,applyState,applyFiles,displayValue,unusedProjectNames} from '../../ui-04-projects-home/web/import-model.mjs';
import {panelModel} from '../../ui-04-projects-home/web/import-panel.mjs';
import {INNER_CONTROLS,isInnerControl,makeOpenable} from '../../ui-04-projects-home/web/click-open.mjs';
import {localStrings} from '../../ui-04-projects-home/web/local-strings.mjs';
import {startProjectsHome} from '../../ui-04-projects-home/src/home.mjs';
import {assertPlatformEgressPrecondition} from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
assertPlatformEgressPrecondition();

const web=(name)=>fs.readFileSync(new URL('../../ui-04-projects-home/web/'+name,import.meta.url),'utf8');
const temp=(t,prefix='pimp-')=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),prefix));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;};
function folder(t,files){
 const dir=path.join(temp(t),'synthetic notes folder');fs.mkdirSync(dir);
 for(const [name,content]of Object.entries(files))fs.writeFileSync(path.join(dir,name),content);
 return dir;
}
function treeHash(dir){
 const rows=[];
 for(const entry of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)){
  const full=path.join(dir,entry.name);
  rows.push([entry.name,entry.isSymbolicLink()?'link:'+fs.readlinkSync(full):entry.isDirectory()?'dir:'+treeHash(full):createHash('sha256').update(fs.readFileSync(full)).digest('hex')]);
 }
 return createHash('sha256').update(JSON.stringify(rows)).digest('hex');
}
const q=(value)=>JSON.stringify(value);
function v1({title='Synthetic Paper',authors=['A. Synth'],year=2030,doi='',zotero='',projects=['Synthetic Project'],important=[],status='未读',extra='',sections}={}){
 const body=sections??{
  '研究问题':'<!-- 提示 -->\nRQ text with $E=mc^2$',
  '论点与内容':'AC text',
  '理论与方法':'TM text',
  '贡献与创新':'CI text',
  '局限':'L text',
  '关键引文':'> A synthetic quotation.\n>\n> — p. 7',
 };
 return ['---','# comment line','lms_template: v1','title: '+q(title)+'   # trailing comment','authors: '+q(authors),'year: '+(year??''),'doi: '+q(doi),
  'zotero_key: '+q(zotero),'zotero_library: "user"','projects: '+q(projects),'important_in: '+q(important),'reading_status: '+q(status),extra,'---','',
  ...Object.entries(body).map(([heading,text])=>'## '+heading+'\n\n'+text+'\n')].join('\n');
}
function jcas({title='Synthetic JCAS Paper',noteId='P07',status='Skimmed',projects=['JCAS Synthetic'],summary='Synthetic summary paragraph.',tableTitle,skip=[]}={}){
 const sections={
  1:`## 1. Bibliographic Information — 文献基本信息\n\n| 字段 | 内容 |\n|---|---|\n| Title | ${tableTitle??title} |\n| Authors | X |\n\n**简要摘要（自行概述）：**\n\n${summary}\n`,
  2:'## 2. Research Problem & Research Gap — 研究问题及研究空白\n\n- **RQ：** gap text [原文支持]\n',
  3:'## 3. Main Ideas & Research Content — 主要观点与研究内容\n\n1. idea\n',
  4:'## 4. Theoretical Foundations — 理论与核心公式\n\n| 理论 | 公式 |\n|---|---|\n| CRB | $$\\mathrm{CRB}=1/I$$ |\n',
  5:'## 5. Methodology & Implementation — 方法和实现\n\n- method [我的分析]\n',
  6:'## 6. Experiments, Metrics & Baselines — 评估与结果\n\nresults [待核实]\n',
  7:'## 7. Innovations & Contributions — 创新与贡献\n\ncontrib\n',
  8:'## 8. Limitations & Open Problems — 局限与开放问题\n\nlimits\n',
  9:'## 9. Key Original Quotations — 核心英文原文\n\n| Exact short quotation (English) | 中文解释 | 与 Seminar 哪个论点相关 | 原文位置 |\n|---|---|---|---|\n| “Sensing shares the waveform.” | 解释 | RQ1 | §2, PDF p.3 |\n| “...” | | | §__, PDF p.__ |\n',
  10:'## 10. Relevance to Our Seminar — 主题关联与综述写作\n\nrelevance\n',
  11:'## 11. Reading To-Dos & Cross-References — 待办及交叉引用\n\n- [ ] todo\n',
 };
 return ['---','lms_template: v1-jcas','projects: '+q(projects),'important_in: []','note_id: '+noteId,'citation_key: "Synth2030"','zotero_key: ""','title: '+q(title),
  'authors: ["J. Synth"]','year: 2031','publication: "Synthetic Journal"','volume: "4"','issue: ""','pages: "1-9"','doi: ""','url: "https://example.invalid/paper"',
  'reading_status: '+q(status)+' # comment','relevance: 4','keywords: [JCAS, ISAC]','---','','# '+noteId+' — '+title,'',
  '> **一句话定位**：positioning line','>','> **证据约定**：tags','',
  ...Object.entries(sections).filter(([n])=>!skip.includes(Number(n))).map(([,text])=>text)].join('\n');
}
const PROJECT_LIST='---\n# 项目清单\nlms_template: v1\n---\n\n## Synthetic Project\n\n<!-- hint -->\nListed description\n\n## Extra Listed\n\nSecond\n';
async function app(t,options={}){
 const data=temp(t,'pimp-data-');const logs=[];
 const instance=await startLocal(data,{log:(value)=>logs.push(value),...options});
 t.after(()=>instance.close().catch(()=>{}));
 const call=async(method,route,body,headers={})=>{
  const response=await fetch(instance.origin+route,{method,headers:{Origin:instance.origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json',...headers},body:body===undefined?undefined:JSON.stringify(body)});
  return {status:response.status,body:await response.json().catch(()=>null)};
 };
 let counter=0;const op=()=>'op_pimp_test_'+(counter++).toString().padStart(6,'0');
 const run=async()=>(await call('GET','/api/v1/projects?state=all')).body.runId;
 const preview=async(source)=>call('POST','/api/v1/local-import/preview',{operationId:op(),modelRunId:await run(),folder:source});
 const apply=async(source,files)=>call('POST','/api/v1/local-import/apply',{operationId:op(),modelRunId:await run(),folder:source,files});
 const all=(plan)=>plan.files.filter((file)=>['new','update'].includes(file.status)).map((file)=>({fileName:file.fileName,sha256:file.sha256}));
 return {data,logs,instance,call,op,run,preview,apply,all,store:instance.store};
}
const byName=(plan,name)=>plan.files.find((file)=>file.fileName===name);

test('PIMP-01 folder input: Windows mapping, absolute paths, .. and data-folder rejection',async(t)=>{
 assert.equal(mapWindowsPath('E:\\learning\\literature notes'),'/mnt/e/learning/literature notes');
 assert.equal(mapWindowsPath('c:/Synth Folder/x'),'/mnt/c/Synth Folder/x');
 assert.equal(mapWindowsPath('/tmp/x'),null);
 const data=temp(t,'pimp-data-');fs.mkdirSync(path.join(data,'inner'));
 const source=folder(t,{'a.md':v1()});
 assert.equal(resolveSourceFolder(source,data),fs.realpathSync(source),'path with spaces accepted');
 const code=(input)=>{try{resolveSourceFolder(input,data);return 'OK';}catch(error){return error.code;}};
 assert.equal(code('relative/notes'),'PATH_RELATIVE');
 assert.equal(code(source+'/../x'),'PATH_DOTDOT');
 assert.equal(code('E:\\learning\\..\\lms-data'),'PATH_DOTDOT');
 assert.equal(code(data),'PATH_IN_DATA');
 assert.equal(code(path.join(data,'inner')),'PATH_IN_DATA');
 assert.equal(code(path.join(source,'a.md')),'PATH_NOT_DIRECTORY');
 assert.equal(code('Q:\\no such synthetic folder'),'PATH_NOT_FOUND');
 assert.equal(code(''),'PATH_INVALID');
});

test('PIMP-02 recognition: encodings, comments, LaTeX, skipped and over-limit files',async(t)=>{
 const crlf=Buffer.concat([Buffer.from([0xef,0xbb,0xbf]),Buffer.from(v1({title:'CRLF Paper'}).replace(/\n/g,'\r\n'))]);
 const source=folder(t,{
  'crlf.md':crlf,'使用说明.md':'# 使用说明\n\n普通文本','plain.md':'---\ntitle: x\n---\nplain',
  'unfilled.md':v1({title:''}),'unfilled-jcas.md':jcas({noteId:'PXX'}),
  'badutf8.md':Buffer.concat([Buffer.from('---\nlms_template: v1\n'),Buffer.from([0xff,0xfe]),Buffer.from('\n---\n')]),
  'big.md':'---\nlms_template: v1\ntitle: "Big"\n---\n'+'x'.repeat(MAX_FILE_BYTES),
  'yaml.md':'---\nlms_template: v1\ntitle: "Nested"\nmeta:\n  nested: value\n---\n',
  'flow.md':'---\nlms_template: v1\ntitle: "Flow"\nmap: {a: 1}\n---\n',
  'status.md':v1({title:'Bad Status',status:'maybe'}),
  'notes.txt':'ignored',
 });
 fs.mkdirSync(path.join(source,'sub'));fs.writeFileSync(path.join(source,'sub','deep.md'),v1({title:'Deep'}));
 fs.symlinkSync(path.join(source,'crlf.md'),path.join(source,'link.md'));
 const parsed=parseFile('crlf.md',crlf);
 assert.equal(parsed.outcome,'ok');assert.equal(parsed.meta.title,'CRLF Paper');
 assert.equal(parsed.fields.researchQuestion,'RQ text with $E=mc^2$','comment removed, LaTeX kept, trimmed');
 assert.deepEqual(parsed.quotes,[{text:'A synthetic quotation.',location:'p. 7',source:'v1',matched:false}]);
 assert.equal(parsed.record.zotero_library,'user');
 const {preview}=await app(t);const plan=(await preview(source)).body;
 const reason=(name)=>[byName(plan,name)?.status,byName(plan,name)?.reason];
 assert.deepEqual(reason('crlf.md'),['new',undefined]);
 assert.deepEqual(reason('使用说明.md'),['skip','NOT_TEMPLATE']);
 assert.deepEqual(reason('plain.md'),['skip','NOT_TEMPLATE']);
 assert.deepEqual(reason('unfilled.md'),['skip','TEMPLATE_UNFILLED']);
 assert.deepEqual(reason('unfilled-jcas.md'),['skip','TEMPLATE_UNFILLED']);
 assert.deepEqual(reason('badutf8.md'),['skip','INVALID_UTF8']);
 assert.deepEqual(reason('big.md'),['skip','TOO_LARGE']);
 assert.deepEqual(reason('link.md'),['skip','SYMLINK']);
 assert.deepEqual([...reason('yaml.md'),byName(plan,'yaml.md').line],['error','YAML_SUBSET',5]);
 assert.deepEqual([...reason('flow.md'),byName(plan,'flow.md').line],['error','YAML_SUBSET',4]);
 assert.deepEqual(reason('status.md'),['error','INVALID_STATUS']);
 assert.equal(byName(plan,'deep.md'),undefined,'not recursive');assert.equal(byName(plan,'notes.txt'),undefined);
 const many=folder(t,Object.fromEntries(Array.from({length:501},(_,i)=>['n'+String(i).padStart(3,'0')+'.md','plain'])));
 const counted=(await preview(many)).body;assert.equal(counted.files.length,501);
 assert.equal(byName(counted,'n500.md').reason,'TOO_MANY_FILES');assert.equal(byName(counted,'n499.md').reason,'NOT_TEMPLATE');
});

test('PIMP-03 unmapped content is kept in 其他 (UI-7 D5), listed in the preview, never silently dropped',async(t)=>{
 const source=folder(t,{
  'renamed.md':v1({title:'Renamed',sections:{'研究问题':'RQ','研究背景X':'UNMAPPED_MARKER_TEXT','局限':'L','论点与内容':'OUT_OF_ORDER_TEXT'}}),
  'jcas.md':jcas({skip:[11]}),
 });
 const {preview,apply,all,store}=await app(t);const plan=(await preview(source)).body;
 const renamed=byName(plan,'renamed.md');
 assert.deepEqual(renamed.sources.other,['研究背景X','论点与内容'],'the preview lists what goes to 其他');
 assert.deepEqual(renamed.unmapped,[],'nothing is left unmapped for a note');
 assert.deepEqual(renamed.warnings.map((w)=>w.code).sort(),['HEADING_ORDER','HEADING_UNKNOWN']);
 const jc=byName(plan,'jcas.md');
 assert.ok(jc.unmapped.some((item)=>item.section==='§11'&&item.missing),'a missing JCAS section is still listed (nothing to store)');
 assert.deepEqual(jc.sources.other??[],[],'a file with no leftover text has no 其他 line');
 assert.equal((await apply(source,all(plan))).body.failed,null);
 const note=store.all('notes').find((entry)=>entry.fields.other.includes('UNMAPPED_MARKER_TEXT'));
 assert.equal(note.fields.other,'### 研究背景X\n\nUNMAPPED_MARKER_TEXT\n\n### 论点与内容\n\nOUT_OF_ORDER_TEXT','each part under its original heading demoted to ###, in file order');
});

test('PIMP-04 v1-jcas mapping keeps sections, quotes, evidence tags and record verbatim',async(t)=>{
 const parsed=parseFile('j.md',Buffer.from(jcas({tableTitle:'Different Title'})));
 assert.equal(parsed.outcome,'ok');assert.equal(parsed.readingStatus,'Reading');
 assert.ok(parsed.fields.researchQuestion.startsWith('> **一句话定位**：positioning line'),'positioning first');
 assert.match(parsed.fields.researchQuestion,/\n\n### 2\. Research Problem & Research Gap — 研究问题及研究空白\n\n- \*\*RQ：\*\* gap text \[原文支持\]$/);
 assert.ok(parsed.fields.argumentsAndContent.startsWith('### 简要摘要\n\nSynthetic summary paragraph.\n\n### 3. Main Ideas'));
 assert.match(parsed.fields.argumentsAndContent,/### 6\. Experiments, Metrics & Baselines — 评估与结果\n\nresults \[待核实\]$/);
 assert.match(parsed.fields.theoriesAndMethods,/\| CRB \| \$\$\\mathrm\{CRB\}=1\/I\$\$ \|/);
 assert.match(parsed.fields.theoriesAndMethods,/### 5\. Methodology/);
 assert.match(parsed.fields.contributionsAndInnovations,/^### 7\..*\n\ncontrib\n\n### 10\./s);
 assert.match(parsed.fields.limitations,/^### 8\..*### 11\./s);
 assert.doesNotMatch(Object.values(parsed.fields).join('\n'),/# P07 —/);
 assert.deepEqual(parsed.quotes,[{text:'“Sensing shares the waveform.”',explanation:'解释',argument:'RQ1',location:'§2, PDF p.3',source:'v1-jcas',matched:false}]);
 assert.deepEqual(parsed.record,{note_id:'P07',citation_key:'Synth2030',volume:'4',pages:'1-9',relevance:'4',keywords:['JCAS','ISAC']});
 assert.equal(parsed.meta.publication,'Synthetic Journal');assert.equal(parsed.meta.url,'https://example.invalid/paper');
 assert.ok(parsed.warnings.some((w)=>w.code==='IDENTITY_MISMATCH'));
 assert.deepEqual(parsed.sources.researchQuestion,['一句话定位','2. Research Problem & Research Gap — 研究问题及研究空白']);
 const source=folder(t,{'j.md':jcas()});const {preview,apply,all,call}=await app(t);
 const plan=(await preview(source)).body;const result=(await apply(source,all(plan))).body;
 const done=result.done.find((d)=>d.fileName==='j.md');
 const info=(await call('GET','/api/v1/papers/local/local/'+done.paperId+'/import-info')).body;
 assert.equal(info.exists,true);assert.equal(info.record.note_id,'P07');assert.equal(info.quotes.length,1);assert.deepEqual(info.sources.map((s)=>s.fileName),['j.md']);
 const papers=(await call('GET','/api/v1/projects/'+done.projectId+'/papers')).body.papers;
 assert.equal(papers[0].publication,'Synthetic Journal');assert.equal(papers[0].readingStatus,'Reading');
});

test('PIMP-05 matching order, ambiguous choice, duplicate files and zotero key',async(t)=>{
 const {preview,apply,all,store}=await app(t);
 const seed=folder(t,{'z.md':v1({title:'Zotero Synth',zotero:'ZKEY0001',doi:'10.1/SYNTH'}),'t1.md':v1({title:'Twin  Title',year:2031}),
  'd.md':v1({title:'Doi Synth',doi:'10.5555/ABC'})});
 assert.equal((await apply(seed,all((await preview(seed)).body))).status,200);
 const twin=store.all('papers').find((p)=>p.title==='Twin  Title');
 const s2=folder(t,{'t2.md':v1({title:'twin title',year:2031,projects:['Other Project']})});
 assert.equal((await apply(s2,[{...all((await preview(s2)).body)[0],paper:'new'}])).status,200,'explicit new paper with the same title');
 const probe=folder(t,{
  'by-zotero.md':v1({title:'Renamed Zotero',zotero:'ZKEY0001'}),
  'by-doi.md':v1({title:'Other title',doi:'https://doi.org/10.5555/abc'}),
  'ambiguous.md':v1({title:'TWIN title',year:2031}),
  'dup.md':v1({title:'Doi  synth',year:2030,zotero:'NEWKEY01'}),
 });
 const plan=(await preview(probe)).body;
 assert.equal(byName(plan,'by-zotero.md').paperId,store.all('papers').find((p)=>p.zoteroKey==='ZKEY0001').id);
 const doiPaper=store.all('papers').find((p)=>p.doi==='10.5555/ABC');
 assert.equal(byName(plan,'by-doi.md').paperId,doiPaper.id);
 assert.equal(byName(plan,'ambiguous.md').needsChoice,true);assert.equal(byName(plan,'ambiguous.md').candidates.length,2);
 assert.deepEqual([byName(plan,'dup.md').status,byName(plan,'dup.md').reason],['error','DUPLICATE_PAPER']);
 const files=all(plan).filter((f)=>f.fileName!=='dup.md');
 assert.equal((await apply(probe,files)).body.error.code,'CHOICE_REQUIRED');
 const chosen=files.map((f)=>f.fileName==='ambiguous.md'?{...f,paper:twin.id}:f);
 const result=(await apply(probe,chosen)).body;assert.equal(result.failed,null);
 assert.equal(result.done.find((d)=>d.fileName==='ambiguous.md').paperId,twin.id);
 assert.equal(store.get('papers',doiPaper.id).zoteroKey,null,'by-doi had no key');
 assert.equal(store.get('papers',store.all('papers').find((p)=>p.zoteroKey==='ZKEY0001').id).title,'Zotero Synth','title is identity, never overwritten');
 const fill=folder(t,{'fill.md':v1({title:'Doi Synth',doi:'10.5555/ABC',zotero:'FILLED01'})});
 await apply(fill,all((await preview(fill)).body));
 assert.equal(store.get('papers',doiPaper.id).zoteroKey,'FILLED01','stored when empty');
 const keep=folder(t,{'keep.md':v1({title:'Doi Synth',doi:'10.5555/ABC',zotero:'OTHER002'})});
 await apply(keep,all((await preview(keep)).body));
 assert.equal(store.get('papers',doiPaper.id).zoteroKey,'FILLED01','never overwritten');
});

test('PIMP-06 conflicts: default keeps system, file and both choices',async(t)=>{
 const {preview,apply,all,store,call}=await app(t);
 const seed=folder(t,{'p.md':v1({title:'Conflict Synth',status:'已读',sections:{'研究问题':'SYS RQ','理论与方法':'SYS TM','贡献与创新':'SYS CI','局限':'SYS L'}})});
 await apply(seed,all((await preview(seed)).body));
 const paper=store.all('papers')[0];
 const next=folder(t,{'p.md':v1({title:'Conflict Synth',status:'在读',authors:['B. Other'],sections:{'研究问题':'FILE RQ','论点与内容':'FILE AC','理论与方法':'FILE TM','贡献与创新':'FILE CI','局限':''}})});
 const plan=(await preview(next)).body;const row=byName(plan,'p.md');
 assert.equal(row.status,'update');
 assert.deepEqual(row.conflicts.map((c)=>c.field).sort(),['authors','contributionsAndInnovations','readingStatus','researchQuestion','theoriesAndMethods'].sort());
 assert.deepEqual(row.conflicts.find((c)=>c.field==='researchQuestion').options,['system','file','both']);
 assert.deepEqual(row.conflicts.find((c)=>c.field==='readingStatus').options,['system','file']);
 assert.ok(Object.values(initialSelection(plan.files).get('p.md').conflicts).every((v)=>v==='system'),'page default is 保留系统');
 const [file]=all(plan);
 const result=(await apply(next,[{...file,conflicts:{theoriesAndMethods:'file',contributionsAndInnovations:'both'}}])).body;
 assert.equal(result.failed,null);
 const note=(await call('GET','/api/v1/papers/local/local/'+paper.id+'/research-note')).body.fields;
 assert.equal(note.researchQuestion,'SYS RQ','unspecified conflict defaults to 保留系统');
 assert.equal(note.argumentsAndContent,'FILE AC','empty system takes the file value');
 assert.equal(note.theoriesAndMethods,'FILE TM');
 assert.equal(note.contributionsAndInnovations,'SYS CI\n\n---\n\nFILE CI');
 assert.equal(note.limitations,'SYS L','empty file keeps the system value');
 assert.equal(store.get('papers',paper.id).readingStatus,'Read','status conflict default keeps system');
 assert.deepEqual(store.get('papers',paper.id).authors,['A. Synth']);
 const both=folder(t,{'p.md':v1({title:'Conflict Synth',status:'在读',sections:{'研究问题':'X'}})});
 assert.equal((await apply(both,[{...all((await preview(both)).body)[0],conflicts:{readingStatus:'file'}}])).body.failed,null);
 assert.equal(store.get('papers',paper.id).readingStatus,'Reading');
});

test('PIMP-07 projects: created with listed description, archived matched, Important only added',async(t)=>{
 const {preview,apply,all,store,call,run,op}=await app(t);
 const seed=folder(t,{'s.md':v1({title:'Keep Important',projects:['Kept Project'],important:['Kept Project']})});
 await apply(seed,all((await preview(seed)).body));
 const kept=store.all('projects').find((p)=>p.name==='Kept Project');
 const archivedId='project_synth_archived';
 assert.equal((await call('POST','/api/v1/projects',{operationId:op(),modelRunId:await run(),scope:'PROJECT',action:'CREATE',projectId:archivedId,name:'Archived Synth',description:''},{'If-None-Match':'*'})).status,201);
 const created=store.get('projects',archivedId);
 assert.equal((await call('PATCH','/api/v1/projects/'+archivedId,{operationId:op(),modelRunId:await run(),scope:'PROJECT',action:'ARCHIVE'},{'If-Match':'"'+created.revision+'"'})).status,200);
 const source=folder(t,{'项目清单.md':PROJECT_LIST,
  'n.md':v1({title:'New Membership',projects:['Synthetic Project','Archived Synth'],important:['Archived Synth','Not Listed']}),
  's.md':v1({title:'Keep Important',projects:['Synthetic Project','Kept Project'],important:[],extra:'note_extra: "x"'})});
 const plan=(await preview(source)).body;
 assert.deepEqual(byName(plan,'项目清单.md').projects,[{name:'Synthetic Project',isNew:true,unused:false},{name:'Extra Listed',isNew:true,unused:true}]);
 const n=byName(plan,'n.md');
 assert.deepEqual(n.projects.map((p)=>[p.name,p.isNew,p.archived]),[['Synthetic Project',true,false],['Archived Synth',false,true]]);
 assert.deepEqual(n.warnings.map((w)=>w.code).sort(),['ARCHIVED_PROJECT','IMPORTANT_NOT_IN_PROJECTS']);
 const result=(await apply(source,all(plan))).body;assert.equal(result.failed,null);
 const listed=store.all('projects').filter((p)=>p.name==='Synthetic Project');
 assert.equal(listed.length,1,'created once');assert.equal(listed[0].description,'Listed description');
 assert.equal(store.all('projects').some((p)=>p.name==='Extra Listed'),false,'listed but unreferenced: not created (Amendment 2 item 6)');
 const paperId=result.done.find((d)=>d.fileName==='n.md').paperId;
 const archived=store.get('projects',archivedId);
 assert.equal(archived.archived,true);assert.equal(archived.associations[paperId].important,true);
 assert.equal(listed[0].associations[paperId].important,false);
 const keptPaper=store.all('papers').find((p)=>p.title==='Keep Important');
 assert.equal(store.get('projects',kept.id).associations[keptPaper.id].important,true,'Important never cleared');
 assert.ok(store.get('projects',listed[0].id).associations[keptPaper.id],'membership added');
 assert.ok(store.get('projects',kept.id).associations[keptPaper.id],'membership never removed');
});

test('PIMP-08 apply: SHA binding, one backup, idempotence, selected errors and read-only',async(t)=>{
 const {preview,apply,all,data}=await app(t);
 const source=folder(t,{'a.md':v1({title:'Alpha Synth'}),'b.md':v1({title:'Beta Synth'}),'c.md':v1({title:'Gamma Synth'}),'bad.md':v1({title:'Bad',status:'maybe'})});
 const plan=(await preview(source)).body;
 const backups=()=>fs.readdirSync(path.join(data,'backups')).length;
 assert.equal((await apply(source,[...all(plan),{fileName:'bad.md',sha256:byName(plan,'bad.md').sha256}])).body.error.code,'SELECTED_ERRORS');
 const before=backups();
 fs.appendFileSync(path.join(source,'b.md'),'\nchanged\n');
 const result=(await apply(source,all(plan))).body;
 assert.deepEqual(result.changed,['b.md']);assert.deepEqual(result.done.map((d)=>d.fileName),['a.md','c.md']);
 assert.equal(backups(),before+1,'exactly one snapshot before the first write');
 const again=(await preview(source)).body;
 assert.equal(byName(again,'a.md').status,'unchanged');assert.equal(byName(again,'b.md').status,'new');
 const second=(await apply(source,all(again))).body;assert.deepEqual(second.done.map((d)=>[d.fileName,d.status]),[['b.md','new']]);
 const quiet=backups();
 const third=(await apply(source,[{fileName:'a.md',sha256:byName(again,'a.md').sha256}])).body;
 assert.deepEqual(third.done.map((d)=>d.status),['unchanged']);assert.equal(backups(),quiet,'no write, no snapshot');
 const ro=await app(t);await ro.instance.close();
 fs.writeFileSync(path.join(ro.data,'papers','broken.json'),'{torn');
 const reopened=await startLocal(ro.data);t.after(()=>reopened.close().catch(()=>{}));
 const call=async(route,body)=>{const response=await fetch(reopened.origin+route,{method:'POST',headers:{Origin:reopened.origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json'},body:JSON.stringify(body)});return {status:response.status,body:await response.json()};};
 const runId=(await (await fetch(reopened.origin+'/api/v1/projects?state=all')).json()).runId;
 const readOnlyPreview=await call('/api/v1/local-import/preview',{operationId:'op_pimp_ro_000001',modelRunId:runId,folder:source});
 assert.equal(readOnlyPreview.status,200);assert.equal(readOnlyPreview.body.readOnly,true);
 assert.equal((await call('/api/v1/local-import/apply',{operationId:'op_pimp_ro_000002',modelRunId:runId,folder:source,files:[]})).status,503);
});

test('PIMP-08b write failure stops, lists done/failed/not done and turns read-only',async(t)=>{
 let fail=false;let writes=0;
 const {preview,apply,all,store}=await app(t,{step:(stage)=>{if(stage==='write'&&fail&&++writes===7)throw new Error('injected');}});
 const source=folder(t,{'a.md':v1({title:'One'}),'b.md':v1({title:'Two'}),'c.md':v1({title:'Three'})});
 const plan=(await preview(source)).body;fail=true;
 const response=await apply(source,all(plan));
 assert.equal(response.status,503);
 assert.deepEqual(response.body.done.map((d)=>d.fileName),['a.md']);
 assert.equal(response.body.failed.fileName,'b.md');assert.deepEqual(response.body.notDone,['c.md']);
 assert.equal(response.body.readOnly,true);assert.equal(store.readOnly,true);
});

test('PIMP-09 imports kind: strict, optional directory, relationship, export/backup/check and restart',async(t)=>{
 const {preview,apply,all,data,instance}=await app(t);
 const source=folder(t,{'j.md':jcas()});
 const result=(await apply(source,all((await preview(source)).body))).body;
 const paperId=result.done[0].paperId;
 await instance.close();
 const file=path.join(data,'imports',paperId+'.json');
 const entity=JSON.parse(fs.readFileSync(file,'utf8'));
 assert.deepEqual(Object.keys(entity).sort(),['id','paperId','quotes','record','revision','sources']);
 assert.equal(entity.sources[0].profile,'v1-jcas');assert.match(entity.sources[0].sha256,/^[0-9a-f]{64}$/);assert.equal(entity.quotes[0].matched,false);
 assert.deepEqual(inspectData(data).issues,[]);
 const cli=fileURLToPath(new URL('../bin/lms.mjs',import.meta.url));
 const checked=JSON.parse(spawnSync(process.execPath,[cli,'check','--data',data],{encoding:'utf8'}).stdout);assert.equal(checked.counts.imports,1);
 let store=openStore(data);
 try{
  assert.equal(store.readOnly,false);assert.equal(store.get('imports',paperId).record.note_id,'P07','persisted across restart');
  const bundle=JSON.parse(fs.readFileSync(path.join(data,'export',store.export()),'utf8'));assert.ok(bundle.imports[paperId]);
  const last=fs.readdirSync(path.join(data,'backups')).sort().at(-1);assert.ok(fs.existsSync(path.join(data,'backups',last,'imports',paperId+'.json')));
  assert.throws(()=>store.commit('imports',{id:'LAAAAAAA',paperId:'LAAAAAAA',sources:[{fileName:'x',sha256:'0'.repeat(64),profile:'v1',importedAt:'t'}],record:{},quotes:[]},null),/INVALID_ENTITY/,'paper must exist');
 }finally{store.close();}
 const fresh=temp(t,'pimp-fresh-');store=openStore(fresh);store.close();
 assert.equal(fs.existsSync(path.join(fresh,'imports')),false);assert.deepEqual(inspectData(fresh).issues,[],'missing imports/ is valid');
 fs.writeFileSync(file,JSON.stringify({...entity,unknown:true}));
 assert.ok(inspectData(data).issues.includes('INVALID_IMPORTS_FILE'),'strict validation');
 fs.writeFileSync(file,JSON.stringify(entity));
 fs.writeFileSync(path.join(data,'imports','LZZZZZZZ.json'),JSON.stringify({...entity,id:'LZZZZZZZ',paperId:'LZZZZZZZ'}));
 store=openStore(data);try{assert.equal(store.readOnly,true);assert.ok(store.issues.includes('MISSING_IMPORT_PAPER'));}finally{store.close();}
});

test('PIMP-10 privacy: the source folder is never written and logs hold counts and ids only',async(t)=>{
 const marker='ZQXMARKER';
 const source=folder(t,{['file-'+marker+'.md']:v1({title:'Title '+marker,sections:{'研究问题':'Body '+marker,'关键引文':'> Quote '+marker+'\n>\n> — p. 1'}}),
  'crlf.md':v1({title:'Second '+marker}).replace(/\n/g,'\r\n'),'项目清单.md':PROJECT_LIST.replace('Listed description','Desc '+marker)});
 const before=treeHash(source);
 const {preview,apply,all,logs,instance}=await app(t);
 const plan=(await preview(source)).body;
 assert.equal((await apply(source,all(plan))).body.failed,null);
 assert.equal(treeHash(source),before,'source byte-hash manifest unchanged');
 const text=JSON.stringify(logs)+JSON.stringify(instance.store.issues);
 assert.ok(logs.some((entry)=>entry.event==='import-apply'));
 for(const leak of [marker,'file-','crlf.md','项目清单',source,path.basename(source)])assert.ok(!text.includes(leak),'log leaked '+leak);
});

test('PIMP-11 contract: closed schema, operationId, same-origin and local-only routes',async(t)=>{
 const {call,run,op,instance}=await app(t);
 const source=folder(t,{'a.md':v1()});
 const runId=await run();
 assert.equal((await call('POST','/api/v1/local-import/preview',{modelRunId:runId,folder:source})).status,400);
 assert.equal((await call('POST','/api/v1/local-import/preview',{operationId:op(),modelRunId:runId,folder:source,extra:1})).status,400);
 assert.equal((await call('POST','/api/v1/local-import/apply',{modelRunId:runId,folder:source,files:[]})).status,400);
 assert.equal((await call('POST','/api/v1/local-import/apply',{operationId:op(),modelRunId:runId,folder:source,files:[],extra:1})).status,400);
 assert.equal((await call('POST','/api/v1/local-import/apply',{operationId:op(),modelRunId:runId,folder:source,files:[{fileName:'a.md',sha256:'0'.repeat(64),bogus:1}]})).status,400);
 assert.equal((await call('POST','/api/v1/local-import/apply',{operationId:op(),modelRunId:runId,folder:source,files:[{fileName:'a.md',sha256:'0'.repeat(64),conflicts:{title:'file'}}]})).status,400);
 assert.equal((await call('POST','/api/v1/local-import/preview',{operationId:op(),modelRunId:'run_stale',folder:source})).status,409);
 assert.equal((await call('POST','/api/v1/local-import/preview',{operationId:op(),modelRunId:runId,folder:source},{Origin:'http://evil.invalid'})).status,403);
 assert.equal((await call('POST','/api/v1/local-import/preview',{operationId:op(),modelRunId:runId,folder:source},{'Sec-Fetch-Site':'cross-site'})).status,403);
 assert.equal((await call('GET','/api/v1/local-import/preview')).status,404);
 const page=await fetch(instance.origin+'/import');assert.equal(page.status,200);assert.match(await page.text(),/src="\/import.mjs"/);
 for(const asset of ['/import.mjs','/import-model.mjs','/import-strings.mjs','/import-panel.mjs','/click-open.mjs'])assert.equal((await fetch(instance.origin+asset)).status,200,asset);
 const demo=await startProjectsHome();t.after(demo.close);
 for(const route of ['/import','/import.mjs','/import-panel.mjs'])assert.equal((await fetch(demo.origin+route)).status,404,'demo mode '+route);
 assert.equal((await fetch(demo.origin+'/click-open.mjs')).status,200);
 const demoPost=await fetch(demo.origin+'/api/v1/local-import/preview',{method:'POST',headers:{Origin:demo.origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json'},body:'{}'});
 assert.equal(demoPost.status,404);
});

test('PIMP-12 strings parity, text-only rendering and the 导入信息 panel model',()=>{
 const zh=importStrings['zh-CN'];const en=importStrings.en;
 assert.deepEqual(Object.keys(en),Object.keys(zh));
 for(const key of ['reasons','warningText','fieldNames'])assert.deepEqual(Object.keys(en[key]),Object.keys(zh[key]),key);
 for(const [code,text]of [['NOT_TEMPLATE','不是模板笔记'],['TEMPLATE_UNFILLED','模板未填写'],['DUPLICATE_PAPER','同一文献重复'],['FILE_CHANGED','文件已变化，请重新预览']])assert.equal(zh.reasons[code],text);
 assert.deepEqual([zh.statusNew,zh.statusUpdate,zh.statusUnchanged,zh.statusSkip,zh.statusError],['新建','更新','无变化','跳过','错误']);
 assert.deepEqual([zh.keepSystem,zh.useFile,zh.keepBoth,zh.apply,zh.newPaper,zh.newProject,zh.panelTitle],['保留系统','使用文件','两者都保留','确认导入','新文献','新项目','导入信息']);
 assert.equal(localStrings['zh-CN'].importLink,'导入笔记');assert.equal(localStrings.en.importLink,'Import notes');
 for(const name of ['import.mjs','import-panel.mjs','import-model.mjs','click-open.mjs'])assert.doesNotMatch(web(name),/innerHTML|insertAdjacentHTML|outerHTML|document\.write/,name);
 assert.doesNotMatch(web('import-panel.mjs'),/<input|<textarea|createElement\('(?:input|textarea|button)'\)/,'no edit controls');
 assert.match(web('note-editor.mjs'),/import\('\/import-panel\.mjs'\)/,'UI-7: the import sections are outline items rendered by the detail page');assert.match(web('local-ui.mjs'),/importLink\.href='\/import'/);
 assert.equal(panelModel({exists:false}),null);
 assert.deepEqual(panelModel({exists:true,record:{keywords:['A','B'],note_id:'P1'},quotes:[{text:'<b>q</b>',location:'p. 2'}],sources:[{fileName:'f.md',importedAt:'t'}]}),
  {record:[['keywords','A, B'],['note_id','P1']],quotes:[{text:'<b>q</b>',explanation:'',argument:'',location:'p. 2'}],sources:[{fileName:'f.md',importedAt:'t'}]});
});

function fakeTree(){
 const make=(tagName,parent=null)=>{const node={tagName,parentElement:parent,dataset:{},attributes:{},listeners:{},
  setAttribute(name,value){this.attributes[name]=value;},getAttribute(name){return this.attributes[name]??null;},
  addEventListener(type,handler){(this.listeners[type]??=[]).push(handler);}};return node;};
 const card=make('ARTICLE');const heading=make('H2',card);const actions=make('DIV',card);
 const edit=make('BUTTON',actions);const label=make('SPAN',edit);const details=make('DETAILS',card);const summary=make('SUMMARY',details);
 const fire=(target,type,extra={})=>{let prevented=false;const event={target,type,button:0,defaultPrevented:false,preventDefault(){prevented=true;},...extra};
  for(const handler of card.listeners[type]??[])handler(event);return prevented;};
 return {card,heading,edit,label,summary,fire};
}
test('PIMP-13 UX-CLICK: whole card/row opens, inner controls keep their action, keyboard Enter',()=>{
 const {card,heading,edit,label,summary,fire}=fakeTree();const opened=[];
 makeOpenable(card,{href:'/projects/p1',name:'Synthetic Project',navigate:(url)=>opened.push(url)});
 assert.equal(card.tabIndex,0);assert.equal(card.attributes['aria-label'],'Synthetic Project');assert.equal(card.dataset.openable,'true');
 fire(heading,'click');assert.deepEqual(opened,['/projects/p1']);
 fire(edit,'click');fire(label,'click');fire(summary,'click');assert.equal(opened.length,1,'inner Edit and menu do not navigate');
 fire(card,'click',{button:1});assert.equal(opened.length,1,'middle click not handled');
 fire(card,'keydown',{key:'Enter'});assert.equal(opened.length,2);
 fire(edit,'keydown',{key:'Enter'});fire(card,'keydown',{key:' '});assert.equal(opened.length,2);
 assert.equal(isInnerControl(label,card),true);assert.equal(isInnerControl(heading,card),false);
 for(const tag of ['BUTTON','A','INPUT','SELECT','TEXTAREA','SUMMARY','DETAILS'])assert.ok(INNER_CONTROLS.includes(tag),tag);
 const app=web('app.mjs');
 assert.doesNotMatch(app,/s\.openProject/,'separate Open link removed');
 assert.match(app,/makeOpenable\(article, \{ href: '\/projects\/' \+ encodeURIComponent\(project\.id\), name: project\.name \}\)/);
 assert.match(web('literature.mjs'),/makeOpenable\(tr, \{ href: link\.href, name: row\.title \}\)/);
 assert.match(web('styles.css'),/\[data-openable\]:focus-visible \{ outline: 3px solid/);
});

test('PIMP-14 page model: defaults, apply blocking and request body',()=>{
 const files=[
  {fileName:'n.md',status:'new',sha256:'1'.repeat(64),conflicts:[]},
  {fileName:'u.md',status:'update',sha256:'2'.repeat(64),conflicts:[{field:'researchQuestion'},{field:'record.relevance'}]},
  {fileName:'c.md',status:'update',sha256:'3'.repeat(64),needsChoice:true,conflicts:[]},
  {fileName:'e.md',status:'error',sha256:'4'.repeat(64)},
  {fileName:'s.md',status:'skip'},{fileName:'x.md',status:'unchanged',sha256:'5'.repeat(64)},
 ];
 const selection=initialSelection(files);
 assert.deepEqual(selection.get('u.md').conflicts,{researchQuestion:'system','record.relevance':'system'});
 assert.equal(selection.has('s.md'),false);assert.equal(selection.has('x.md'),false);
 assert.equal(applyState(files,selection,true).reason,'blockedReadOnly');
 assert.equal(selection.get('e.md').selected,false,'error rows start deselected');
 assert.equal(selection.get('n.md').selected,true);
 assert.equal(applyState(files,selection,false).reason,'blockedChoice');
 selection.get('c.md').paper='new';assert.equal(applyState(files,selection,false).allowed,true,'a valid selected row enables apply');
 selection.get('e.md').selected=true;assert.equal(applyState(files,selection,false).reason,'blockedErrors');
 selection.get('e.md').selected=false;
 selection.get('u.md').conflicts.researchQuestion='both';
 assert.deepEqual(applyFiles(files,selection),[
  {fileName:'n.md',sha256:'1'.repeat(64)},
  {fileName:'u.md',sha256:'2'.repeat(64),conflicts:{researchQuestion:'both','record.relevance':'system'}},
  {fileName:'c.md',sha256:'3'.repeat(64),paper:'new'}]);
 for(const file of files)if(selection.has(file.fileName))selection.get(file.fileName).selected=false;
 assert.equal(applyState(files,selection,false).reason,'blockedNothing');
});

// ---------- Amendment 2 (A213) fix round ----------
const fm=(lines)=>['---','lms_template: v1',...lines,'---',''].join('\n');
test('PIMP-15 item 1: an apostrophe inside an unquoted token is a plain character',()=>{
 const parse=(lines)=>parseFile('a.md',Buffer.from(fm(lines)));
 const authors=parse(['title: "T"',"authors: [O'Brien, D'Souza]"]).meta.authors;
 assert.deepEqual(authors,["O'Brien","D'Souza"],'two authors, not one merged author (QA repro)');
 assert.deepEqual(parse(['title: "T"',"authors: [O'Brien]"]).meta.authors,["O'Brien"],'odd number of apostrophes is fine too');
 assert.equal(parse(["title: Kant's Critique   # my comment",'authors: []']).meta.title,"Kant's Critique",'comment stripped, apostrophe kept (QA repro)');
 assert.equal(parse(["title: Kant's Critique",'authors: []']).meta.title,"Kant's Critique");
 assert.deepEqual(parse(['title: "T"','authors: ["Quoted, Name", \'Single, Name\', Plain\'s]']).meta.authors,['Quoted, Name','Single, Name',"Plain's"],'quotes that start an item still quote');
 assert.equal(parse(["title: 'It''s quoted' # c",'authors: []']).meta.title,"It's quoted",'a quote that starts the value still quotes');
 for(const [line,bad]of [[3,"title: 'unbalanced"],[3,'title: "unbalanced # c'],[4,'authors: ["open, other]']]){
  const lines=line===3?[bad,'authors: []']:['title: "T"',bad];
  const result=parse(lines);
  assert.equal(result.outcome,'error',bad);assert.equal(result.reason,'YAML_SUBSET',bad);assert.equal(result.line,line,'error keeps its line number: '+bad);
 }
});

test('PIMP-16 item 2: inline-array items are kept verbatim, year still parses as an integer',()=>{
 const parsed=parseFile('a.md',Buffer.from(fm(['title: "T"','year: 2024','keywords: [007, 2024, -5, "08", x1]'])));
 assert.equal(parsed.meta.year,2024);
 assert.equal(typeof parsed.meta.year,'number');
 assert.deepEqual(parsed.record.keywords,['007','2024','-5','08','x1']);
 assert.equal(parseFile('a.md',Buffer.from(fm(['title: "T"','pages: 007']))).record.pages,'007','scalar behaviour unchanged');
});

test('PIMP-17 item 3: both on a non-note field or an unknown choice is 400 with zero writes',async(t)=>{
 const {preview,apply,all,store,data}=await app(t);
 const seed=folder(t,{'p.md':v1({title:'Choice Synth',status:'已读'})});
 await apply(seed,all((await preview(seed)).body));
 const next=folder(t,{'p.md':v1({title:'Choice Synth',status:'在读',authors:['B. Other'],sections:{'研究问题':'FILE RQ'}})});
 const plan=(await preview(next)).body;const [file]=all(plan);
 const snapshot=()=>createHash('sha256').update(JSON.stringify([store.all('papers'),store.all('notes'),store.all('projects'),store.all('imports')])).digest('hex');
 const backups=()=>fs.readdirSync(path.join(data,'backups')).length;
 const before=snapshot();const backupCount=backups();
 for(const conflicts of [{authors:'both'},{readingStatus:'both'},{year:'both'},{doi:'both'},{'record.relevance':'both'},{researchQuestion:'maybe'},{researchQuestion:'BOTH'},{authors:7},{researchQuestion:null}]){
  const response=await apply(next,[{...file,conflicts}]);
  assert.equal(response.status,400,JSON.stringify(conflicts));
  assert.equal(response.body.error.code,'INVALID_CONFLICT_CHOICE',JSON.stringify(conflicts));
  assert.equal(snapshot(),before,'zero writes: '+JSON.stringify(conflicts));assert.equal(backups(),backupCount,'no snapshot either');
 }
 assert.equal((await apply(next,[{...file,conflicts:{nonsenseField:'file'}}])).status,400,'unknown field is still 400');
 assert.equal(snapshot(),before);
 const good=await apply(next,[{...file,conflicts:{researchQuestion:'both',authors:'file'}}]);
 assert.equal(good.status,200);assert.equal(good.body.failed,null,'both stays valid for note fields');
});

test('PIMP-18 item 4: the conflict card shows the reading status localized',()=>{
 const zh=importStrings['zh-CN'];const en=importStrings.en;
 assert.deepEqual(zh.readingStatusNames,{'To Read':'未读',Reading:'在读',Read:'已读'});
 assert.deepEqual(en.readingStatusNames,{'To Read':'To read',Reading:'Reading',Read:'Read'});
 for(const value of ['To Read','Reading','Read']){
  assert.equal(displayValue(zh,value,'readingStatus'),zh.readingStatusNames[value]);
  assert.equal(displayValue(en,value,'readingStatus'),en.readingStatusNames[value]);
  assert.notEqual(displayValue(zh,value,'readingStatus'),value,'the internal value is not shown in zh: '+value);
 }
 assert.equal(displayValue(zh,'To Read','researchQuestion'),'To Read','other fields are not translated');
 assert.equal(displayValue(zh,'Reading'),'Reading','no field, no translation');
 assert.equal(displayValue(zh,'','readingStatus'),zh.emptyValue);
 assert.match(web('import.mjs'),/displayValue\(s\(\),value,conflict\.field\)/,'the page passes the field name');
});

test('PIMP-19 item 5: error rows start deselected, stay visible, apply needs a valid selected row',async(t)=>{
 const {preview}=await app(t);
 const source=folder(t,{'ok.md':v1({title:'Valid Synth'}),'bad.md':v1({title:'Bad Synth',status:'maybe'})});
 const plan=(await preview(source)).body;
 assert.equal(byName(plan,'bad.md').status,'error');assert.equal(byName(plan,'bad.md').reason,'INVALID_STATUS');
 const selection=initialSelection(plan.files);
 assert.equal(selection.get('bad.md').selected,false,'error row starts deselected');
 assert.equal(selection.get('ok.md').selected,true);
 assert.equal(applyState(plan.files,selection,false).allowed,true,'enabled with one valid row selected, the error row is still listed');
 assert.deepEqual(applyFiles(plan.files,selection).map((f)=>f.fileName),['ok.md'],'the error row is never sent');
 selection.get('ok.md').selected=false;
 assert.equal(applyState(plan.files,selection,false).reason,'blockedNothing','only an error row exists: nothing to apply');
 selection.get('bad.md').selected=true;
 assert.equal(applyState(plan.files,selection,false).reason,'blockedErrors','selecting an error row still blocks');
 assert.ok(plan.files.some((f)=>f.fileName==='bad.md'&&f.reason),'the row and its reason stay visible');
});

test('PIMP-20 item 6: the project list creates only projects referenced by selected valid notes',async(t)=>{
 const {preview,apply,all,store}=await app(t);
 const list='---\nlms_template: v1\n---\n\n## Used Project\n\nUsed description\n\n## Only Bad Note\n\nbad\n\n## Unselected Note\n\nu\n\n## Nobody Project\n\nn\n';
 const source=folder(t,{'项目清单.md':list,
  'ok.md':v1({title:'Ok Synth',projects:['Used Project']}),
  'bad.md':v1({title:'Bad Synth',projects:['Only Bad Note'],status:'maybe'}),
  'skipped.md':v1({title:'Unselected Synth',projects:['Unselected Note']})});
 const plan=(await preview(source)).body;
 const row=byName(plan,'项目清单.md');
 assert.deepEqual(row.projects.map((p)=>[p.name,p.isNew,p.unused]),[['Used Project',true,false],['Only Bad Note',true,true],['Unselected Note',true,false],['Nobody Project',true,true]]);
 const selection=initialSelection(plan.files);
 selection.get('skipped.md').selected=false;
 assert.deepEqual([...unusedProjectNames(plan.files,selection)].sort(),['Nobody Project','Only Bad Note','Unselected Note'],'the page recomputes from the current selection');
 selection.get('skipped.md').selected=true;
 assert.deepEqual([...unusedProjectNames(plan.files,selection)].sort(),['Nobody Project','Only Bad Note']);
 selection.get('skipped.md').selected=false;
 const files=applyFiles(plan.files,selection);
 assert.deepEqual(files.map((f)=>f.fileName).sort(),['ok.md','项目清单.md']);
 const result=(await apply(source,files)).body;assert.equal(result.failed,null);
 assert.deepEqual(store.all('projects').map((p)=>p.name).sort(),['Used Project'],'only the referenced project exists');
 assert.equal(store.all('projects')[0].description,'Used description','description comes from the list');
 assert.equal(result.done.find((d)=>d.fileName==='项目清单.md').status,'new');
 // A list whose projects nobody references creates nothing and counts as unchanged.
 const lonely=folder(t,{'项目清单.md':list});
 const lonelyPlan=(await preview(lonely)).body;assert.equal(byName(lonelyPlan,'项目清单.md').status,'unchanged');
 const before=store.all('projects').length;
 const lonelyResult=(await apply(lonely,[{fileName:'项目清单.md',sha256:byName(lonelyPlan,'项目清单.md').sha256}])).body;
 assert.equal(lonelyResult.failed,null);assert.equal(store.all('projects').length,before);
 // Existing projects are unaffected: listed + existing is not "new" and not "unused".
 const again=(await preview(source)).body;
 const usedRow=byName(again,'项目清单.md').projects.find((p)=>p.name==='Used Project');
 assert.deepEqual([usedRow.isNew,usedRow.unused],[false,false]);
 // The strings exist in both languages.
 assert.equal(importStrings['zh-CN'].unusedProject,'未使用，不创建');assert.equal(importStrings.en.unusedProject,'Unused, not created');
});
