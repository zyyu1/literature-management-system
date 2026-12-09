import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {openStore,inspectData,atomicWrite} from '../src/store.mjs';
import {startLocal} from '../src/start.mjs';
import {localStrings} from '../../ui-04-projects-home/web/local-strings.mjs';
import {buildLocalPaperRequest,createLocalIntentIds} from '../../ui-04-projects-home/web/local-ui.mjs';
import {assertPlatformEgressPrecondition} from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
import {startServer as startWp03,createBody as wp03CreateBody,importantBody as wp03ImportantBody,readingStatusBody as wp03ReadingBody,IMPORTANT_PATH as wp03ImportantPath,READING_STATUS_PATH as wp03ReadingPath,XFAKE001} from '../../wp-03-guarded-r1-writes/support/harness.mjs';
assertPlatformEgressPrecondition();
const root=fileURLToPath(new URL('../',import.meta.url));
const temp=(t)=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'r1-test-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;};
const project={id:'project_test',name:'Synthetic Private Title',description:'Synthetic',archived:false,createdAt:'2030-01-01',updatedAt:'2030-01-01',associations:{}};
const op=()=>`op_r1_${Math.random().toString(36).slice(2,12)}`;
function treeHash(dir){
 const rows=[];
 const visit=(current,relative='')=>{
  for(const entry of fs.readdirSync(current,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
   const full=path.join(current,entry.name);const name=path.posix.join(relative,entry.name);
   if(entry.isDirectory())visit(full,name);else rows.push([name,createHash('sha256').update(fs.readFileSync(full)).digest('hex')]);
  }
 };
 visit(dir);return createHash('sha256').update(JSON.stringify(rows)).digest('hex');
}
async function localCall(app,method,route,body,headers={}){
 const response=await fetch(app.origin+route,{method,headers:{Origin:app.origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json',...headers},body:body===undefined?undefined:JSON.stringify(body)});
 return {status:response.status,body:await response.json()};
}

test('R1-01 revisions persist across process restart and stale writes fail',async(t)=>{
 const dir=temp(t);let store=openStore(dir);const saved=store.commit('projects',project,null);store.close();
 const script="import {openStore} from "+JSON.stringify(new URL('../src/store.mjs',import.meta.url).href)+"; const s=openStore("+JSON.stringify(dir)+"); console.log(s.get('projects','project_test').revision);s.close();";
 const child=spawnSync(process.execPath,['--input-type=module','-e',script],{encoding:'utf8'});
 assert.equal(child.status,0,child.stderr);assert.equal(child.stdout.trim(),saved.revision);
 store=openStore(dir);try{assert.throws(()=>store.commit('projects',project,'wrong'),/STALE_REVISION/);}finally{store.close();}
});
test('R1-02 atomic failure steps retain complete files and corruption is readonly',async(t)=>{
 const dir=temp(t);const file=path.join(dir,'record.json');fs.writeFileSync(file,'{"old":true}\n');
 let calls=0;const original=fs.fsyncSync;fs.fsyncSync=(...args)=>{calls++;return original(...args);};
 try{atomicWrite(file,{next:true},(stage)=>{if(['write','fsync'].includes(stage))assert.equal(JSON.parse(fs.readFileSync(file)).old,true,'destination unchanged before rename');});}finally{fs.fsyncSync=original;}
 assert.ok(calls>=2);
 for(const stage of ['write','fsync','rename','directory-fsync']){
  fs.writeFileSync(file,'{"old":true}\n');
  assert.throws(()=>atomicWrite(file,{next:true},(point)=>{if(point===stage)throw new Error('simulated kill');}));
  const value=JSON.parse(fs.readFileSync(file));assert.ok(value.old||value.next);
 }
 const data=path.join(dir,'data');let s=openStore(data);s.commit('projects',project,null);s.close();
 fs.writeFileSync(path.join(data,'projects','broken.json'),'{torn');
 fs.writeFileSync(path.join(data,'projects','.left.tmp'),'garbage');
 s=openStore(data);try{assert.equal(s.readOnly,true);assert.ok(s.issues.length);assert.equal(s.ignored.length,1);assert.throws(()=>s.commit('projects',project,null),/READ_ONLY/);}finally{s.close();}
 assert.equal(fs.readFileSync(path.join(data,'projects','broken.json'),'utf8'),'{torn');
});
test('R1-03 exclusive lock and stale takeover require consent',async(t)=>{
 const dir=temp(t);const s=openStore(dir);
 assert.throws(()=>openStore(dir),/已有一个实例在运行/);s.close();
 fs.writeFileSync(path.join(dir,'instance.lock'),JSON.stringify({pid:2147483647,startedAt:'2030-01-01',token:'stale'}));
 assert.throws(()=>openStore(dir),/STALE_LOCK_CONSENT_REQUIRED/);
 const second=openStore(dir,{takeover:()=>true});second.close();
});
test('R1-04 startup backup precedes mutations, rotation and export/check',async(t)=>{
 const dir=temp(t);
 let s=openStore(dir);s.commit('projects',project,null);s.close();
 for(let i=0;i<11;i++){s=openStore(dir);s.close();}
 const copies=fs.readdirSync(path.join(dir,'backups')).sort();assert.equal(copies.length,10);
 s=openStore(dir);try{
 const before=s.get('projects',project.id);s.commit('projects',{...before,name:'Changed'},before.revision);
 const recent=fs.readdirSync(path.join(dir,'backups')).sort().at(-1);
 assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'backups',recent,'projects',project.id+'.json'))).name,project.name);
 const file=s.export();const bundle=JSON.parse(fs.readFileSync(path.join(dir,'export',file)));assert.equal(Object.keys(bundle.projects).length,1);
 }finally{s.close();}
 const before=fs.readFileSync(path.join(dir,'manifest.json'),'utf8');const checked=inspectData(dir);
 assert.deepEqual(checked.issues,[]);assert.equal(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'),before);
});
test('R1-05 local paper create/edit duplicate warning and note survive restart',async(t)=>{
 const dir=temp(t);let app=await startLocal(dir);
 const request=async(method,route,body,headers={})=>{
   if(body)body={operationId:op(),...body};
   const response=await fetch(app.origin+route,{method,headers:{Origin:app.origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json',...headers},body:body&&JSON.stringify(body)});
   return {status:response.status,body:await response.json()};
 };
 try{
 const list=await request('GET','/api/v1/projects?state=all');assert.equal(list.body.projects.length,0);
 const run=list.body.runId;
 assert.equal((await request('POST','/api/v1/projects',{modelRunId:run,scope:'PROJECT',action:'CREATE',projectId:project.id,name:project.name,description:''},{'If-None-Match':'*'})).status,201);
 const values={modelRunId:run,action:'CREATE_PAPER',title:'Synthetic Paper',authors:['Synthetic Author'],year:2025,doi:'10.0000/fake',publication:'Synthetic',url:''};
 const create=await request('POST','/api/v1/projects/'+project.id+'/papers',values);assert.equal(create.status,201);
 const key=create.body.resource.itemKey;assert.match(key,/^L[A-Z2-7]{7}$/);
 const duplicate=await request('POST','/api/v1/projects/'+project.id+'/papers',values);assert.equal(duplicate.status,201);assert.equal(duplicate.body.duplicateWarning,true);
 const edited=await request('PATCH','/api/v1/papers/local/local/'+key,{...values,action:'SET_PAPER_DETAILS',title:'Edited'},{'If-Match':'"'+create.body.resource.readingStatusRevision+'"'});
 assert.equal(edited.status,200);
 const fields=Object.fromEntries(['researchQuestion','argumentsAndContent','theoriesAndMethods','contributionsAndInnovations','limitations'].map(k=>[k,'Synthetic note']));
 const note=await request('PUT','/api/v1/papers/local/local/'+key+'/research-note',{modelRunId:run,scope:'GLOBAL_PAPER',fields},{'If-None-Match':'*'});
 assert.equal(note.status,201);await app.close();app=await startLocal(dir);
 const after=await request('GET','/api/v1/papers/local/local/'+key+'/research-note');assert.deepEqual(after.body.fields,fields);assert.equal(after.body.revision,note.body.revision);
 const papers=await request('GET','/api/v1/projects/'+project.id+'/papers');assert.equal(papers.body.papers.length,2);
 const child=spawnSync(process.execPath,['--input-type=module','-e',"import {inspectData} from "+JSON.stringify(new URL('../src/store.mjs',import.meta.url).href)+";console.log(JSON.stringify(inspectData("+JSON.stringify(dir)+").data));"],{encoding:'utf8'});
 assert.equal(child.status,0,child.stderr);const persisted=JSON.parse(child.stdout);assert.equal(persisted.papers[key].title,'Edited');assert.deepEqual(persisted.notes[key].fields,fields);assert.equal(Object.keys(persisted.projects[project.id].associations).length,2);
 }finally{await app.close();}
});
test('R1-06 repository refusal, private log and loopback binding',async(t)=>{
 assert.throws(()=>openStore(path.join(root,'unwanted-data')),/DATA_DIR_IN_REPOSITORY/);
 const dir=temp(t);const logs=[];const s=openStore(dir,{log:(value)=>logs.push(value)});
 s.commit('projects',project,null);s.close();
 assert.doesNotMatch(JSON.stringify(logs),/Synthetic|Private|Title/);
 const app=await startLocal(dir);try{assert.match(app.origin,/^http:\/\/127\.0\.0\.1:/);}finally{await app.close();}
});
test('R1-07 UI locale and read-only indicators',async()=>{
 const source=await fs.promises.readFile(new URL('../../ui-04-projects-home/web/local-ui.mjs',import.meta.url),'utf8');
 assert.match(source,/CREATE_PAPER/);assert.match(source,/SET_PAPER_DETAILS/);assert.match(source,/info.readOnly/);
 for(const key of ['local-form-title','local-banner','local-export','local-info','#note-metadata','clipboard','inputs','error.textContent','dialog.showModal'])assert.ok(source.includes(key),key);
 for(const name of ['index.html','literature.html','note.html'])assert.match(fs.readFileSync(new URL('../../ui-04-projects-home/web/'+name,import.meta.url),'utf8'),/src="\/local-ui.mjs"/);
 for(const language of Object.values(localStrings))for(const value of Object.values(language))assert.ok(typeof value==='string'&&value.length>0);
 assert.deepEqual(Object.keys(localStrings.en),Object.keys(localStrings['zh-CN']));
});

test('R1-01 every write, CAS and project projections persist through API restart',async(t)=>{
 const dir=temp(t);let app=await startLocal(dir);
 const call=async(method,route,body,revision)=>{
  if(body)body={operationId:op(),...body};
  if(body&&/^\/api\/v1\/projects(?:\/project_[^/]+)?$/.test(route))body={scope:'PROJECT',...(method==='POST'?{action:'CREATE'}:{}),...body};
  const response=await fetch(app.origin+route,{method,headers:{Origin:app.origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json',...(revision?{'If-Match':'"'+revision+'"'}:{'If-None-Match':'*'})},body:body&&JSON.stringify(body)});
  return {code:response.status,body:await response.json()};
 };
 try{
 let run=(await call('GET','/api/v1/projects')).body.runId;
 let p=(await call('POST','/api/v1/projects',{modelRunId:run,projectId:project.id,name:project.name,description:''})).body.resource;
 const created=await call('POST','/api/v1/projects/'+p.id+'/papers',{modelRunId:run,action:'CREATE_PAPER',title:'Synthetic all writes',authors:[],year:null,doi:'',url:'',publication:''});
 const paper=created.body.resource;const route='/api/v1/papers/local/local/'+paper.itemKey;
 assert.equal((await call('PATCH',route+'/reading-status',{modelRunId:run,scope:'GLOBAL_PAPER',action:'SET_READING_STATUS',value:'Read'},paper.readingStatusRevision)).code,200);
 assert.equal((await call('PATCH','/api/v1/projects/'+p.id+'/papers/local/local/'+paper.itemKey+'/important',{modelRunId:run,scope:'PROJECT_ASSOCIATION',action:'SET_IMPORTANT',value:true},paper.importantRevision)).code,200);
 p=(await call('GET','/api/v1/projects?state=all')).body.projects[0];
 const details=await call('PATCH','/api/v1/projects/'+p.id,{modelRunId:run,action:'SET_DETAILS',name:'Updated synthetic',description:'Retained'},p.revision);assert.equal(details.code,200);
 const archived=await call('PATCH','/api/v1/projects/'+p.id,{modelRunId:run,action:'ARCHIVE'},details.body.revision);assert.equal(archived.code,200);
 await app.close();app=await startLocal(dir);
 const list=(await call('GET','/api/v1/projects?state=all')).body;run=list.runId;p=list.projects[0];
 assert.equal(p.archived,true);assert.equal(p.name,'Updated synthetic');assert.equal(p.description,'Retained');assert.equal(p.importantCount,1);assert.equal(p.statusCounts.read,1);assert.equal(p.revision,archived.body.revision);
 const restore=await call('PATCH','/api/v1/projects/'+p.id,{modelRunId:run,action:'RESTORE'},p.revision);assert.equal(restore.code,200);
 assert.equal((await call('PATCH','/api/v1/projects/'+p.id,{modelRunId:run,action:'ARCHIVE'},p.revision)).code,412);
 await app.close();app=await startLocal(dir);
 assert.equal((await call('GET','/api/v1/projects')).body.projects[0].archived,false);
 }finally{await app.close();}
});

test('R1-01 existing project validation and precondition distinctions stay compatible',async(t)=>{
 const dir=temp(t);const app=await startLocal(dir);
 try{
  const run=(await fetch(app.origin+'/api/v1/projects').then(r=>r.json())).runId;
  const send=async(method,route,body,headers={})=>{
   const r=await fetch(app.origin+route,{method,headers:{Origin:app.origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json',...headers},body:JSON.stringify({operationId:op(),modelRunId:run,scope:'PROJECT',...body})});return {code:r.status,body:await r.json()};
  };
  const made=await send('POST','/api/v1/projects',{action:'CREATE',projectId:project.id,name:'  Synthetic  ',description:'  retained  '},{'If-None-Match':'*'});assert.equal(made.code,201);assert.equal(made.body.resource.name,'  Synthetic  ');assert.equal(made.body.resource.description,'retained');
  const route='/api/v1/projects/'+project.id;
  assert.equal((await send('PATCH',route,{action:'RENAME',name:'Renamed'})).code,428);
  assert.equal((await send('PATCH',route,{action:'RENAME',name:'Renamed'},{'If-Match':'*'})).code,400);
  assert.equal((await send('PATCH',route,{action:'RENAME',name:'Renamed'},{'If-Match':'"stale"'})).code,412);
  const headers={'If-Match':'"'+made.body.resource.revision+'"'};
  assert.equal((await send('PATCH',route,{scope:'GLOBAL_PAPER',action:'RENAME',name:'Renamed'},headers)).code,422);
  assert.equal((await send('PATCH',route,{action:'RENAME',name:'invalid\nname'},headers)).code,422);
  assert.equal((await send('PATCH',route,{action:'RENAME',name:'Renamed'},headers)).code,200);
 }finally{await app.close();}
});

test('R1-QA-001 complete local tuple mismatch matches WP-03 403 and leaves all data bytes unchanged',async(t)=>{
 const wp=await startWp03(t);
 const wpBefore=wp.srv.control.stateDigest();
 const wpTuple=['user','wrongLibrary',XFAKE001[2]];
 const wpAssoc=wp.srv.control.association('project_synth_alpha',['owner_synth_001',...XFAKE001]);
 const wpResult=await wp.call('PATCH',wp03ImportantPath('project_synth_alpha',wpTuple),wp.owner,{body:wp03ImportantBody(wp.runId,false),ifMatch:`"${wpAssoc.revision}"`});
 assert.equal(wpResult.status,403,'WP-03 denies a tuple with the right item key but wrong library identity');
 assert.equal(wp.srv.control.stateDigest(),wpBefore);

 const dir=temp(t);let app=await startLocal(dir);
 try{
  const run=(await localCall(app,'GET','/api/v1/projects')).body.runId;
  const projectId='project_tuple_guard';
  assert.equal((await localCall(app,'POST','/api/v1/projects',{operationId:op(),modelRunId:run,scope:'PROJECT',action:'CREATE',projectId,name:'Tuple guard',description:''},{'If-None-Match':'*'})).status,201);
  const paper=(await localCall(app,'POST',`/api/v1/projects/${projectId}/papers`,{operationId:op(),modelRunId:run,scope:'GLOBAL_PAPER',action:'CREATE_PAPER',title:'Tuple test paper',authors:[],year:null,doi:'',publication:'',url:''},{'If-None-Match':'*'}));
  assert.equal(paper.status,201);
  const key=paper.body.resource.itemKey;
  const validRoute=`/api/v1/projects/${projectId}/papers/local/local/${key}/important`;
  const good=await localCall(app,'PATCH',validRoute,{operationId:op(),modelRunId:run,scope:'PROJECT_ASSOCIATION',action:'SET_IMPORTANT',value:true},{'If-Match':`"${paper.body.resource.importantRevision}"`});
  assert.equal(good.status,200);
  for(const [method,route,body] of [
   ['PATCH',`/api/v1/projects/${projectId}/papers/user/wrongLibrary/${key}/important`,{operationId:op(),modelRunId:run,scope:'PROJECT_ASSOCIATION',action:'SET_IMPORTANT',value:false}],
   ['PATCH',`/api/v1/papers/user/wrongLibrary/${key}/reading-status`,{operationId:op(),modelRunId:run,scope:'GLOBAL_PAPER',action:'SET_READING_STATUS',value:'Read'}],
   ['PUT',`/api/v1/papers/user/wrongLibrary/${key}/research-note`,{operationId:op(),modelRunId:run,scope:'GLOBAL_PAPER',fields:{}}],
  ]){
   const before=treeHash(dir);
   const bad=await localCall(app,method,route,body,{'If-Match':`"${good.body.resource.importantRevision}"`,'If-None-Match':'*'});
   assert.equal(bad.status,403,route);assert.equal(treeHash(dir),before,`no file bytes changed for ${route}`);
  }
 }finally{await app.close();}
});

test('R1-QA-002 missing operationId and unknown fields match WP-03 400 with unchanged data bytes',async(t)=>{
 const wp=await startWp03(t);
 const wpCreate=wp03CreateBody(wp.runId,'project_schema_missing','Parity project');delete wpCreate.operationId;
 const wpCreateMissing=await wp.call('POST','/api/v1/projects',wp.owner,{body:wpCreate,ifNoneMatch:'*'});
 assert.equal(wpCreateMissing.status,400);
 const wpCreateUnknown={...wp03CreateBody(wp.runId,'project_schema_unknown','Parity project'),unexpected:'x'};
 const wpCreateExtra=await wp.call('POST','/api/v1/projects',wp.owner,{body:wpCreateUnknown,ifNoneMatch:'*'});
 assert.equal(wpCreateExtra.status,400);
 const wpReadMissing={...wp03ReadingBody(wp.runId,'Read')};delete wpReadMissing.operationId;
 assert.equal((await wp.call('PATCH',wp03ReadingPath(XFAKE001),wp.owner,{body:wpReadMissing,ifMatch:'"not-used"'})).status,400);
 const wpReadUnknown={...wp03ReadingBody(wp.runId,'Read'),unexpected:'x'};
 assert.equal((await wp.call('PATCH',wp03ReadingPath(XFAKE001),wp.owner,{body:wpReadUnknown,ifMatch:'"not-used"'})).status,400);
 const wpAssoc=wp.srv.control.association('project_synth_alpha',['owner_synth_001',...XFAKE001]);
 const wpImportantMissing={...wp03ImportantBody(wp.runId,false)};delete wpImportantMissing.operationId;
 assert.equal((await wp.call('PATCH',wp03ImportantPath('project_synth_alpha',XFAKE001),wp.owner,{body:wpImportantMissing,ifMatch:`"${wpAssoc.revision}"`})).status,400);
 const wpImportantUnknown={...wp03ImportantBody(wp.runId,false),unexpected:'x'};
 assert.equal((await wp.call('PATCH',wp03ImportantPath('project_synth_alpha',XFAKE001),wp.owner,{body:wpImportantUnknown,ifMatch:`"${wpAssoc.revision}"`})).status,400);

 const dir=temp(t);let app=await startLocal(dir);
 try{
  const run=(await localCall(app,'GET','/api/v1/projects')).body.runId;
  const missing={modelRunId:run,scope:'PROJECT',action:'CREATE',projectId:'project_schema_missing',name:'Schema parity',description:''};
  const unknown={...wp03CreateBody(run,'project_schema_unknown','Schema parity'),unexpected:'x'};
  for(const body of [missing,unknown]){
   const before=treeHash(dir);const bad=await localCall(app,'POST','/api/v1/projects',body,{'If-None-Match':'*'});
   assert.equal(bad.status,400);assert.equal(treeHash(dir),before,'project rejection must not change any data bytes');
  }
  const created=await localCall(app,'POST','/api/v1/projects',{operationId:op(),modelRunId:run,scope:'PROJECT',action:'CREATE',projectId:'project_schema_target',name:'Schema target',description:''},{'If-None-Match':'*'});
  assert.equal(created.status,201);
  const paper=(await localCall(app,'POST','/api/v1/projects/project_schema_target/papers',{operationId:op(),modelRunId:run,scope:'GLOBAL_PAPER',action:'CREATE_PAPER',title:'Schema target paper',authors:[],year:null,doi:'',publication:'',url:''},{'If-None-Match':'*'}));
  assert.equal(paper.status,201);const key=paper.body.resource.itemKey;
  const projectRevision=created.body.resource.revision;
  const paperBase={modelRunId:run,scope:'GLOBAL_PAPER',action:'CREATE_PAPER',title:'Rejected paper',authors:[],year:null,doi:'',publication:'',url:''};
  const noteFields={researchQuestion:'',argumentsAndContent:'',theoriesAndMethods:'',contributionsAndInnovations:'',limitations:''};
  for(const [route,body,method] of [
   ['/api/v1/projects/project_schema_target',{modelRunId:run,scope:'PROJECT',action:'SET_DETAILS',name:'No operation id'},'PATCH'],
   ['/api/v1/projects/project_schema_target',{operationId:op(),modelRunId:run,scope:'PROJECT',action:'SET_DETAILS',name:'Unknown field',unexpected:'x'},'PATCH'],
   ['/api/v1/projects/project_schema_target/papers',paperBase,'POST'],
   ['/api/v1/projects/project_schema_target/papers',{...paperBase,operationId:op(),unexpected:'x'},'POST'],
   [`/api/v1/papers/local/local/${key}`,{modelRunId:run,scope:'GLOBAL_PAPER',action:'SET_PAPER_DETAILS',title:'No operation id',authors:[],year:null,doi:'',publication:'',url:''},'PATCH'],
   [`/api/v1/papers/local/local/${key}`,{operationId:op(),modelRunId:run,scope:'GLOBAL_PAPER',action:'SET_PAPER_DETAILS',title:'Unknown field',authors:[],year:null,doi:'',publication:'',url:'',unexpected:'x'},'PATCH'],
   [`/api/v1/papers/local/local/${key}/reading-status`,{modelRunId:run,scope:'GLOBAL_PAPER',action:'SET_READING_STATUS',value:'Read'},'PATCH'],
   [`/api/v1/papers/local/local/${key}/reading-status`,{operationId:op(),modelRunId:run,scope:'GLOBAL_PAPER',action:'SET_READING_STATUS',value:'Read',unexpected:'x'},'PATCH'],
   [`/api/v1/projects/project_schema_target/papers/local/local/${key}/important`,{modelRunId:run,scope:'PROJECT_ASSOCIATION',action:'SET_IMPORTANT',value:true},'PATCH'],
   [`/api/v1/projects/project_schema_target/papers/local/local/${key}/important`,{operationId:op(),modelRunId:run,scope:'PROJECT_ASSOCIATION',action:'SET_IMPORTANT',value:true,unexpected:'x'},'PATCH'],
   [`/api/v1/papers/local/local/${key}/research-note`,{modelRunId:run,scope:'GLOBAL_PAPER',fields:noteFields},'PUT'],
   [`/api/v1/papers/local/local/${key}/research-note`,{operationId:op(),modelRunId:run,scope:'GLOBAL_PAPER',fields:noteFields,unexpected:'x'},'PUT'],
  ]){
   const before=treeHash(dir);const bad=await localCall(app,method,route,body,{'If-Match':`"${paper.body.resource.readingStatusRevision}"`,'If-None-Match':'*'});
   assert.equal(bad.status,400,route);assert.equal(treeHash(dir),before,`no file bytes changed for ${route}`);
  }
  assert.ok(projectRevision,'project revision available for later valid edits');
 }finally{await app.close();}
});

test('R1-AM4 dialog paper request bodies satisfy the R1 closed schema and retries reuse operationId',async(t)=>{
 const dir=temp(t);let app=await startLocal(dir);let sequence=0;
 const ids=createLocalIntentIds(()=>`op_ui4_${String(++sequence).padStart(16,'0')}`);
 try{
  const run=(await localCall(app,'GET','/api/v1/projects')).body.runId;
  const projectId='project_dialog_intent';
  const project=await localCall(app,'POST','/api/v1/projects',{operationId:op(),modelRunId:run,scope:'PROJECT',action:'CREATE',projectId,name:'Dialog intent',description:''},{'If-None-Match':'*'});
  assert.equal(project.status,201);
  const createEndpoint=`/api/v1/projects/${projectId}/papers`;
  const createPayload={title:'Dialog created paper',authors:['Synthetic Author'],year:2025,doi:'',publication:'',url:'',modelRunId:run,action:'CREATE_PAPER'};
  const createIntent={endpoint:createEndpoint,method:'POST',payload:createPayload};
  const createId=ids.forIntent(createIntent);
  assert.equal(ids.forIntent(structuredClone(createIntent)),createId,'retrying the same dialog submission reuses its operationId');
  const createRequest=buildLocalPaperRequest({...createIntent,operationId:createId});
  assert.equal(createRequest.body.operationId,createId);
  assert.deepEqual(Object.keys(createRequest.body).sort(),['action','authors','doi','modelRunId','operationId','publication','title','url','year'].sort());
  const created=await localCall(app,createRequest.method,createRequest.endpoint,createRequest.body,{'If-None-Match':'*'});
  assert.equal(created.status,201,JSON.stringify(created.body));
  ids.clear();

  const key=created.body.resource.itemKey;
  const editEndpoint=`/api/v1/papers/local/local/${key}`;
  const editPayload={title:'Dialog edited paper',authors:['Edited Author'],year:2025,doi:'',publication:'',url:'',modelRunId:run,action:'SET_PAPER_DETAILS'};
  const editIntent={endpoint:editEndpoint,method:'PATCH',payload:editPayload};
  const editId=ids.forIntent(editIntent);
  assert.notEqual(editId,createId,'a new edit operation receives a fresh ID');
  assert.equal(ids.forIntent(structuredClone(editIntent)),editId,'retrying the same edit reuses its operationId');
  const editRequest=buildLocalPaperRequest({...editIntent,operationId:editId});
  assert.deepEqual(Object.keys(editRequest.body).sort(),['action','authors','doi','modelRunId','operationId','publication','title','url','year'].sort());
  const edited=await localCall(app,editRequest.method,editRequest.endpoint,editRequest.body,{'If-Match':`"${created.body.resource.readingStatusRevision}"`});
  assert.equal(edited.status,200,JSON.stringify(edited.body));
 }finally{await app.close();}
});

test('R1-05 rejects invalid metadata and unsafe protocols without creating a paper',async(t)=>{
 const {validatePaper}=await import('../src/api.mjs');
 const good={title:'Synthetic',authors:[],year:null,doi:'',publication:'',url:'https://example.invalid'};
 assert.equal(validatePaper(good).url,good.url);
 for(const change of [{title:''},{authors:'invalid'},{year:1.5},{year:0},{url:'javascript:alert(1)'},{url:'file:///tmp/test'},{url:'data:text/html,test'}])assert.throws(()=>validatePaper({...good,...change}));
 const dir=temp(t);const app=await startLocal(dir);try{
  const state=await fetch(app.origin+'/api/v1/projects').then(r=>r.json());
  const result=await fetch(app.origin+'/api/v1/projects',{method:'POST',headers:{Origin:'https://other.invalid','Sec-Fetch-Site':'cross-site','Content-Type':'application/json'},body:JSON.stringify({modelRunId:state.runId})});assert.equal(result.status,403);
  assert.equal(app.store.all('projects').length,0);
 }finally{await app.close();}
});

test('R1-02 read-only banner/API and write failure never acknowledge saved data',async(t)=>{
 const dir=temp(t);let app=await startLocal(dir);await app.close();
 fs.writeFileSync(path.join(dir,'papers','broken.json'),'{torn');app=await startLocal(dir);
 try{
  const info=await fetch(app.origin+'/api/v1/local-info').then(r=>r.json());assert.equal(info.readOnly,true);assert.ok(info.reasons.includes('INVALID_PAPERS_FILE'));
  const response=await fetch(app.origin+'/api/v1/local-export',{method:'POST',headers:{Origin:app.origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json'},body:'{}'});assert.equal(response.status,503);
 }finally{await app.close();}
 const other=temp(t);let fail=false;const store=openStore(other,{step:(stage)=>{if(fail&&stage==='write')throw new Error('injected');}});fail=true;
 try{assert.throws(()=>store.commit('projects',project,null));assert.equal(store.get('projects',project.id),null);assert.equal(store.readOnly,true);}finally{store.close();}
});

test('R1-04 CLI check is non-mutating and CLI export contains every entity kind',async(t)=>{
 const dir=temp(t);const s=openStore(dir);s.commit('projects',project,null);s.close();
 const snapshot=()=>JSON.stringify(fs.readdirSync(dir).sort().map(name=>[name,fs.statSync(path.join(dir,name)).mtimeMs]));
 const before=snapshot();const cli=fileURLToPath(new URL('../bin/lms.mjs',import.meta.url));
 const checked=spawnSync(process.execPath,[cli,'check','--data',dir],{encoding:'utf8'});assert.equal(checked.status,0,checked.stderr);assert.equal(snapshot(),before);
 const exported=spawnSync(process.execPath,[cli,'export','--data',dir],{encoding:'utf8'});assert.equal(exported.status,0,exported.stderr);
 const bundle=JSON.parse(fs.readFileSync(path.join(dir,'export',JSON.parse(exported.stdout).file)));assert.deepEqual(Object.keys(bundle).sort(),['imports','manifest','notes','papers','projects','schemaVersion']);
});
