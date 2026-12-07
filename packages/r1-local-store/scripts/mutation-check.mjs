import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {assertPlatformEgressPrecondition} from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
assertPlatformEgressPrecondition();
const root=fileURLToPath(new URL('../../../',import.meta.url));
const store='packages/r1-local-store/src/store.mjs';const api='packages/r1-local-store/src/api.mjs';
const localUi='packages/ui-04-projects-home/web/local-ui.mjs';
const cases=[
 ['non-atomic-write',store,[["const fd=fs.openSync(temp,'wx',0o600);","const fd=fs.openSync(file,'w',0o600);"]],'R1-02 atomic'],
 ['skip-fsync',store,[["fs.fsyncSync(fd);step('fsync');","step('fsync');"]],'R1-02 atomic'],
 ['ignore-live-lock',store,[["if(live)throw new StoreError('已有一个实例在运行');","if(live)return;"]],'R1-03 exclusive'],
 ['backup-after-write',store,[["    backup();\n    if(fresh)","    if(fresh)"],["report.data[kind][next.id]=next;","report.data[kind][next.id]=next;backup();"]],'R1-04 startup'],
 ['log-title',store,[["log({id:next.id,count:","log({title:next.name,id:next.id,count:"]],'R1-06 repository'],
 ['allow-git-data',store,[["throw new StoreError('DATA_DIR_IN_REPOSITORY');","return resolved;"]],'R1-06 repository'],
 ['block-duplicates',api,[["const paper=store.commit('papers'","if(duplicate)fail('DUPLICATE'); const paper=store.commit('papers'"]],'R1-05 local paper'],
 ['reset-revisions',store,[["data[kind][record.id]=record;","data[kind][record.id]={...record,revision:'rev_reset'};"]],'R1-01 revisions'],
 ['tuple-library-not-checked',api,[["if(parts[3]!=='local'||parts[4]!=='local'||!LOCAL_KEY_RE.test(parts[5]||'')||!project.associations[parts[5]])fail('NOT_AVAILABLE',403);","if(!LOCAL_KEY_RE.test(parts[5]||'')||!project.associations[parts[5]])fail('NOT_AVAILABLE',403);"]],'R1-QA-001 complete local tuple mismatch'],
 ['unknown-intent-fields-accepted',api,[["if(Object.keys(body).some((key)=>!allowed.includes(key)))fail('UNKNOWN_FIELD',400);","if(false&&Object.keys(body).some((key)=>!allowed.includes(key)))fail('UNKNOWN_FIELD',400);"]],'R1-QA-002 missing operationId'],
 ['dialog-request-drops-operation-id',localUi,[["return {endpoint, method, body: {...payload, operationId}};","return {endpoint, method, body: {...payload}};"]],'R1-AM4 dialog paper request bodies'],
 ['ignore-local-source','packages/ui-04-projects-home/web/local-strings.mjs',[["return libraryType==='local'?","return false?"]],'R1-UX-002'],
];
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'r1-mut-'));
try{
 fs.cpSync(root,scratch,{recursive:true,filter:(source)=>!source.split(path.sep).includes('.git')});
 assert.equal(spawnSync('git',['init','-q',scratch]).status,0);
 for(const [name,file,changes,title]of cases){
  const testFile=title.startsWith('R1-UX-')?'wording.test.mjs':'store.test.mjs';
  const run=()=>spawnSync(process.execPath,['--test','--test-concurrency=1','--test-name-pattern',title,'packages/r1-local-store/test/'+testFile],{cwd:scratch,encoding:'utf8',timeout:20000});
  const baseline=run();assert.equal(baseline.status,0,baseline.stdout+baseline.stderr);
  const target=path.join(scratch,file);const original=fs.readFileSync(target,'utf8');let mutated=original;
  for(const [before,after]of changes){assert.equal(mutated.split(before).length,2,name);mutated=mutated.replace(before,after);}
  fs.writeFileSync(target,mutated);const result=run();fs.writeFileSync(target,original);
  assert.equal(result.status,1,name+' survived\n'+result.stdout+result.stderr);
  assert.match(result.stdout,/ERR_ASSERTION/,name+' must fail a semantic assertion, not a crash');
  assert.ok(result.stdout.split('\n').some((line)=>/^not ok \d+/.test(line)&&line.includes(title)),name);
  console.log('R1_MUTANT=KILLED '+name);
 }
 console.log('R1_MUTATION_SUMMARY killed='+cases.length+'/'+cases.length);
}finally{fs.rmSync(scratch,{recursive:true,force:true});}
