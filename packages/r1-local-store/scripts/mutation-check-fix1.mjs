// FIX-1 mutants: each must be killed by its intended assertion.
//  - unit mutants: ERR_ASSERTION in the named test of test/fix1.test.mjs
//  - browser mutants: scripts/browser-smoke-fix1.mjs must fail at the named check
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {assertPlatformEgressPrecondition} from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
import {removeTree} from './cleanup.mjs';
assertPlatformEgressPrecondition();
const root=fileURLToPath(new URL('../../../',import.meta.url));
const ui='packages/ui-04-projects-home/';
const store='packages/r1-local-store/src/store.mjs';const api='packages/r1-local-store/src/api.mjs';const css=ui+'web/styles.css';
const cli='packages/r1-local-store/bin/lms.mjs';const imp='packages/r1-local-store/src/import.mjs';const preview=ui+'src/note-preview.mjs';
const editor=ui+'web/note-editor.mjs';const strings=ui+'web/note-strings.mjs';const cleanup='packages/r1-local-store/scripts/cleanup.mjs';
const smokeTypography='packages/r1-local-store/scripts/browser-smoke-ui8-typography.mjs';
const APPEND=Symbol('append');
// [name, file, [[before, after]...], intended test title or e2e check text]
const unit=[
 ['item1-fill-does-not-mark-rendered-content',editor,[["target.classList.add('note-rendered');",""]],'FIX1-01'],
 ['item1-css-cell-padding-not-extended',css,[[".note-rendered th, .note-rendered td { border: 1px solid #ded3c4; padding: var(--note-cell-y) var(--note-cell-x); }",".note-rendered th, .note-rendered td { border: 1px solid #ded3c4; padding: .25rem .6rem; }"]],'FIX1-01'],
 ['item1-css-heading-gaps-not-extended',css,[[".note-rendered h5, .note-rendered h6 {",".note-rendered h5 {"]],'FIX1-01'],
 ['item2-typography-failure-makes-store-read-only',store,[["}catch{throw new StoreError('SETTINGS_WRITE_FAILED');}","}catch(error){readOnly=true;report.issues.push('WRITE_FAILED');throw error;}"]],'FIX1-02 item 2'],
 ['item2-temp-file-left-behind',store,[["step,{cleanup:true});","step);"]],'FIX1-02 item 2'],
 ['item2-api-does-not-answer-500',api,[["if(error.code==='SETTINGS_WRITE_FAILED')fail('SETTINGS_WRITE_FAILED',500);",""]],'FIX1-02 item 2'],
 ['item2-blocking-settings-file-makes-store-read-only',store,[["}catch{throw new StoreError('SETTINGS_WRITE_FAILED');}","}catch(error){readOnly=true;throw error;}"]],'FIX1-02b'],
 ['item3-check-prints-no-soft-notes',cli,[["for(const note of report.softNotes)console.log('SOFT_NOTE '+note);",""]],'FIX1-03'],
 ['item3-soft-note-changes-the-exit-code',cli,[["process.exitCode=report.issues.length?1:0;","process.exitCode=report.issues.length||report.softNotes.length?1:0;"]],'FIX1-03'],
 ['item4-emphasis-failure-assumed-start-independent',preview,[["for (const at of path) dead[at] = 1;","for (let at = i + run + 1; at < n; at++) dead[at] = 1;"]],'FIX1-04'],
 ['item4-emphasis-dead-ends-not-used',preview,[["if (dead[j]) break;",""]],'FIX1-04c'],
 ['item5-create-does-not-clean',api,[["const values=validatePaper(cleanPaperInput(body));","const values=validatePaper(body);"]],'FIX1-05'],
 ['item5-edit-does-not-clean',api,[["Object.assign(paper,validatePaper(cleanPaperInput(body)))","Object.assign(paper,validatePaper(body))"]],'FIX1-05'],
 ['item5-authors-not-cleaned',api,[["input.authors.map(text).filter((name)=>name!=='')","input.authors"]],'FIX1-05'],
 ['item6-yaml-escape-lost-in-arrays',imp,[["if(c===quote){if(quote===\"'\"&&inner[i+1]===\"'\"){i++;continue;}quote=null;}continue;}","if(c===quote)quote=null;continue;}"]],'FIX1-06'],
 ['item6-yaml-escape-lost-before-comment-strip',imp,[["if(c===quote){if(quote===\"'\"&&text[i+1]===\"'\"){i++;continue;}quote=null;}continue;}","if(c===quote)quote=null;continue;}"]],'FIX1-06'],
 ['item7a-eof-blank-line-back',smokeTypography,[[APPEND,'\n']],'FIX1-07a'],
 ['item7b-cleanup-never-retries',cleanup,[["if (!RETRY.has(error.code)) throw error;","throw error;"]],'FIX1-07b'],
 ['item7c-drawer-width-100vw',css,[["box-sizing: border-box; width: min(24rem, 100%);","width: min(24rem, 100vw);"]],'FIX1-07c'],
 ['item2-ui-string-reverted',strings,[["saveFailed:'排版设置保存失败'","saveFailed:'排版保存失败'"]],'FIX1-07c'],
];
const browser=[
 ['item1-fill-does-not-mark-rendered-content',editor,[["target.classList.add('note-rendered');",""]],'item 1: preset 紧凑 - 引文 section applies every typography setting'],
 ['item1-display-math-margin-not-extended',css,[[".note-rendered .math-display .katex-display { margin-block: var(--note-math-margin); }",".note-rendered .math-display .katex-display { margin-block: 1em; }"]],'item 1: preset 宽松 - 引文 section applies every typography setting'],
 ['item1-cell-padding-not-extended',css,[[".note-rendered th, .note-rendered td { border: 1px solid #ded3c4; padding: var(--note-cell-y) var(--note-cell-x); }",".note-rendered th, .note-rendered td { border: 1px solid #ded3c4; padding: .25rem .6rem; }"]],'item 1: preset 紧凑 - 引文 section applies every typography setting'],
 ['item2-typography-failure-makes-store-read-only',store,[["}catch{throw new StoreError('SETTINGS_WRITE_FAILED');}","}catch(error){readOnly=true;report.issues.push('WRITE_FAILED');throw error;}"]],'item 2: the store did not turn read-only'],
 ['item2-ui-string-reverted',strings,[["saveFailed:'排版设置保存失败'","saveFailed:'排版保存失败'"]],'timeout: save failed message'],
 ['item4-emphasis-failure-assumed-start-independent',preview,[["for (const at of path) dead[at] = 1;","for (let at = i + run + 1; at < n; at++) dead[at] = 1;"]],'item 4: the QA71 repro'],
 ['item7c-drawer-width-100vw',css,[["box-sizing: border-box; width: min(24rem, 100%);","width: min(24rem, 100vw);"]],'item 7(c): at 320 px the typography drawer fits on screen'],
];
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'fix1-mut-'));
const only=process.argv[2]; // optional: 'unit' | 'browser'
const name_filter=process.argv[3]; // optional substring of a mutant name
try{
 fs.cpSync(root,scratch,{recursive:true,filter:(source)=>!source.split(path.sep).includes('.git')});
 assert.equal(spawnSync('git',['init','-q',scratch]).status,0);
 const runUnit=(title)=>spawnSync(process.execPath,['--test','--test-concurrency=1','--test-name-pattern',title,'packages/r1-local-store/test/fix1.test.mjs'],{cwd:scratch,encoding:'utf8',timeout:240000});
 const runBrowser=()=>spawnSync(process.execPath,['packages/r1-local-store/scripts/browser-smoke-fix1.mjs',path.join(scratch,'ev')],{cwd:scratch,encoding:'utf8',timeout:240000});
 const mutate=(file,changes,name,fn)=>{
  const target=path.join(scratch,file);const original=fs.readFileSync(target,'utf8');let mutated=original;
  for(const [before,after]of changes){
   if(before===APPEND)mutated+=after;
   else{assert.equal(mutated.split(before).length,2,name+' anchor: '+before.slice(0,60));mutated=mutated.replace(before,()=>after);}
  }
  fs.writeFileSync(target,mutated);
  try{return fn();}finally{fs.writeFileSync(target,original);}
 };
 let killed=0;let total=0;
 if(only!=='browser'){
  const baseline={};
  for(const [name,file,changes,title]of unit){
   total++;
   baseline[title]??=runUnit(title);assert.equal(baseline[title].status,0,name+' baseline\n'+baseline[title].stdout+baseline[title].stderr);
   const result=mutate(file,changes,name,()=>runUnit(title));
   assert.equal(result.status,1,name+' survived\n'+result.stdout+result.stderr);
   assert.match(result.stdout,/ERR_ASSERTION/,name+' must fail a semantic assertion, not a crash');
   assert.ok(result.stdout.split('\n').some((line)=>/^not ok \d+/.test(line)&&line.includes(title)),name+' killed by '+title);
   killed++;console.log('FIX1_MUTANT=KILLED '+name+' by '+title);
  }
 }
 if(only!=='unit'){
  const baseline=runBrowser();assert.equal(baseline.status,0,'browser baseline\n'+baseline.stdout+baseline.stderr);
  for(const [name,file,changes,check]of browser){
   if(name_filter&&!name.includes(name_filter))continue;
   total++;
   const result=mutate(file,changes,name,runBrowser);
   assert.notEqual(result.status,0,name+' survived\n'+result.stdout);
   const failure=(result.stderr+result.stdout).split('\n').find((line)=>line.startsWith('FIX1_E2E=FAIL'))??'';
   assert.ok(failure.includes(check),name+' must fail at "'+check+'" but: '+failure.slice(0,200));
   killed++;console.log('FIX1_MUTANT=KILLED '+name+' by e2e check "'+check+'"');
  }
 }
 console.log('FIX1_MUTATION_SUMMARY killed='+killed+'/'+total);
}finally{await removeTree(scratch);}
