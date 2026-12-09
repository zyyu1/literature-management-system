// P-IMP D12 mutants: each must be killed by its intended assertion (ERR_ASSERTION in the named test).
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {assertPlatformEgressPrecondition} from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
assertPlatformEgressPrecondition();
const root=fileURLToPath(new URL('../../../',import.meta.url));
const imp='packages/r1-local-store/src/import.mjs';const api='packages/r1-local-store/src/api.mjs';const store='packages/r1-local-store/src/store.mjs';
const click='packages/ui-04-projects-home/web/click-open.mjs';const model='packages/ui-04-projects-home/web/import-model.mjs';
const cases=[
 ['source-is-written',imp,[["const bytes=fs.readFileSync(fd);","const bytes=fs.readFileSync(fd);fs.appendFileSync(full,' ');"]],'PIMP-10'],
 ['unmapped-content-dropped',imp,[["warnings:[...note.warnings],unmapped:note.unmapped,","warnings:[...note.warnings],unmapped:[],"]],'PIMP-03'],
 ['conflict-defaults-to-file',imp,[["const choice=choices?.[field]??'system';","const choice=choices?.[field]??'file';"]],'PIMP-06'],
 ['important-removed-on-import',imp,[
  ["if(!association||entry.important&&!association.important)changes.associations.push(entry);","if(!association||entry.important!==association.important)changes.associations.push(entry);"],
  ["else if(entry.important&&!association.important)Object.assign(association,{important:true,importantMarkedAt:at,revision:'rev_'+ident()});","else Object.assign(association,{important:entry.important,importantMarkedAt:entry.important?at:null,revision:'rev_'+ident()});"]],'PIMP-07'],
 ['log-leaks-file-name',api,[["log({event:'import-preview',files:result.files.length,","log({event:'import-preview',files:result.files.map((file)=>file.fileName),"]],'PIMP-10'],
 ['inner-edit-button-navigates',click,[["export const INNER_CONTROLS=['A','BUTTON',","export const INNER_CONTROLS=['A',"]],'PIMP-13'],
 ['sha-binding-ignored',imp,[["if(!plan||plan.sha256!==entry.sha256){changed.push(entry.fileName);continue;}","if(!plan){changed.push(entry.fileName);continue;}"]],'PIMP-08'],
 ['backup-per-file',imp,[["if(!backedUp){store.backup();backedUp=true;}","store.backup();backedUp=true;"]],'PIMP-08'],
 ['data-folder-accepted',imp,[["if(real===data||real.startsWith(data+path.sep))fail('PATH_IN_DATA');",""]],'PIMP-01'],
 ['orphan-import-accepted',store,[["for(const key of Object.keys(data.imports))if(!data.papers[key])issues.push('MISSING_IMPORT_PAPER');",""]],'PIMP-09'],
 ['import-schema-open',api,[["closedIntent(body,parts[1]==='apply'?schemas.importApply:schemas.importPreview);",""]],'PIMP-11'],
 ['symlink-followed',imp,[["if(stat.isSymbolicLink()){files.push({...item,skip:'SYMLINK'});continue;}",""]],'PIMP-02'],
 // Amendment 2 (A213) fix round
 ['apostrophe-opens-quote',imp,[["const tokenStart=p<0||before==='['||(before===','&&flow)||(before===':'&&p<i-1);","const tokenStart=true;"],["if((c==='\"'||c===\"'\")&&!inner.slice(start,i).trim())quote=c;","if(c==='\"'||c===\"'\")quote=c;"]],'PIMP-15'],
 ['array-int-stringified',imp,[["return parsed.kind==='int'?parsed.raw:String(parsed.value);","return String(parsed.value);"]],'PIMP-16'],
 ['both-accepted-for-any-field',imp,[["||choice==='both'&&!NOTE_FIELDS.includes(field)",""]],'PIMP-17'],
 ['conflict-choice-unchecked',imp,[[" validateConflictChoices(requested);\n","\n"]],'PIMP-17'],
 ['reading-status-not-localized',model,[["if(field==='readingStatus'&&strings.readingStatusNames?.[value])return strings.readingStatusNames[value];",""]],'PIMP-18'],
 ['error-rows-start-selected',model,[["selected:file.status!=='error',paper","selected:true,paper"]],'PIMP-19'],
 ['unused-projects-created',imp,[["const create=rows.filter((row)=>row.isNew&&!row.unused);","const create=rows.filter((row)=>row.isNew);"]],'PIMP-20'],
 ['unselected-notes-counted',imp,[["WRITES.includes(plan.status)&&(!selections||selections.has(plan.fileName)))for(const project of plan.projects)","WRITES.includes(plan.status))for(const project of plan.projects)"]],'PIMP-20'],
];
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'pimp-mut-'));
try{
 fs.cpSync(root,scratch,{recursive:true,filter:(source)=>!source.split(path.sep).includes('.git')});
 assert.equal(spawnSync('git',['init','-q',scratch]).status,0);
 const run=(title)=>spawnSync(process.execPath,['--test','--test-concurrency=1','--test-name-pattern',title,'packages/r1-local-store/test/import.test.mjs'],{cwd:scratch,encoding:'utf8',timeout:120000});
 for(const [name,file,changes,title]of cases){
  const baseline=run(title);assert.equal(baseline.status,0,name+' baseline\n'+baseline.stdout+baseline.stderr);
  const target=path.join(scratch,file);const original=fs.readFileSync(target,'utf8');let mutated=original;
  for(const [before,after]of changes){assert.equal(mutated.split(before).length,2,name+' anchor');mutated=mutated.replace(before,after);}
  fs.writeFileSync(target,mutated);const result=run(title);fs.writeFileSync(target,original);
  assert.equal(result.status,1,name+' survived\n'+result.stdout+result.stderr);
  assert.match(result.stdout,/ERR_ASSERTION/,name+' must fail a semantic assertion, not a crash');
  assert.ok(result.stdout.split('\n').some((line)=>/^not ok \d+/.test(line)&&line.includes(title)),name+' killed by '+title);
  console.log('PIMP_MUTANT=KILLED '+name+' by '+title);
 }
 console.log('PIMP_MUTATION_SUMMARY killed='+cases.length+'/'+cases.length);
}finally{fs.rmSync(scratch,{recursive:true,force:true});}
