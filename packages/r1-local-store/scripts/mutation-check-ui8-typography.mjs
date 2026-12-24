// UI-8 Amendment 2 (typography) mutants: each must be killed by its intended assertion.
//  - unit mutants: ERR_ASSERTION in the named test of test/ui8-typography.test.mjs
//  - browser mutants: scripts/browser-smoke-ui8-typography.mjs must fail at the named check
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
const schema=ui+'web/note-typography.mjs';const panelFile=ui+'web/note-typography-panel.mjs';const gateway=ui+'src/gateway.mjs';
const store='packages/r1-local-store/src/store.mjs';const api='packages/r1-local-store/src/api.mjs';const css=ui+'web/styles.css';
const APPEND=Symbol('append');
// [name, file, [[before, after]...], intended test title or e2e check text]
const unit=[
 ['range-not-enforced',schema,[["item < min || item > max || ",""]],'TYPO-01'],
 ['unknown-key-accepted',schema,[["for (const key of Object.keys(value)) if (!SETTING_KEYS.includes(key)) return 'UNKNOWN_FIELD';",""]],'TYPO-01'],
 ['setting-not-persisted',store,[["atomicWrite(path.join(directory,TYPOGRAPHY_FILE),{schemaVersion:1,settings:structuredClone(settings)},step,{cleanup:true});","void step;"]],'TYPO-02'],
 ['store-writes-invalid-input',store,[["if(typographyProblem(settings)!==null)throw new StoreError('INVALID_SETTINGS');",""]],'TYPO-02'],
 ['invalid-file-is-fatal-not-a-note',store,[["}catch{softNotes.push('INVALID_TYPOGRAPHY_SETTINGS');}","}catch{softNotes.push('INVALID_TYPOGRAPHY_SETTINGS');issues.push('INVALID_TYPOGRAPHY_FILE');}"]],'TYPO-03'],
 ['export-omits-settings',store,[["...(report.settings.typography?{settings:{typography:structuredClone(report.settings.typography)}}:{})",""]],'TYPO-04'],
 ['api-accepts-unknown-top-level-key',api,[["closedIntent(body,schemas.typography);",""]],'TYPO-05'],
 ['api-ignores-range-problems',api,[["if(problem)fail(problem,400);",""]],'TYPO-05'],
 ['gateway-does-not-route-settings',gateway,[["if((method==='GET'||method==='PUT')&&TYPOGRAPHY.test(url.pathname))return url.pathname;",""]],'TYPO-05'],
 ['spacing-variable-ignored-in-css',css,[[".note-block th, .note-block td { border: 1px solid #ded3c4; padding: var(--note-cell-y) var(--note-cell-x); }",".note-block th, .note-block td { border: 1px solid #ded3c4; padding: .25rem .6rem; }"]],'TYPO-07'],
];
const browser=[
 ['preset-not-applied',panelFile,[["input.addEventListener('change', () => { if (input.checked) commit(withPreset(name), true); });","input.addEventListener('change', () => { if (input.checked) commit(value, true); });"]],'preset 紧凑: line height 1.55'],
 ['slider-not-persisted',panelFile,[["else timer = setTimeout(run, delay);","else void 0;"]],'the custom settings are persisted exactly'],
 ['reset-does-nothing',panelFile,[["reset.addEventListener('click', () => commit({...DEFAULT_TYPOGRAPHY}, true));","reset.addEventListener('click', () => {});"]],'timeout: reset saved'],
 ['demo-mode-persists-through-api',ui+'web/note-editor.mjs',[["save:localInfo?.local?saveTypography:null","save:saveTypography"]],'demo mode: the drawer opens and states that settings last for this page session only'],
 ['esc-does-not-close-drawer',panelFile,[["if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); shut(); }","if (event.key === 'Escape') { event.preventDefault(); }"]],'Esc closes the drawer and returns focus to the button'],
];
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'ui8typo-mut-'));
const only=process.argv[2]; // optional: 'unit' | 'browser'
const name_filter=process.argv[3]; // optional substring of a mutant name
try{
 fs.cpSync(root,scratch,{recursive:true,filter:(source)=>!source.split(path.sep).includes('.git')});
 assert.equal(spawnSync('git',['init','-q',scratch]).status,0);
 const runUnit=(title)=>spawnSync(process.execPath,['--test','--test-concurrency=1','--test-name-pattern',title,'packages/r1-local-store/test/ui8-typography.test.mjs'],{cwd:scratch,encoding:'utf8',timeout:120000});
 const runBrowser=()=>spawnSync(process.execPath,['packages/r1-local-store/scripts/browser-smoke-ui8-typography.mjs',path.join(scratch,'ev')],{cwd:scratch,encoding:'utf8',timeout:240000});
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
   killed++;console.log('UI8_TYPO_MUTANT=KILLED '+name+' by '+title);
  }
 }
 if(only!=='unit'){
  const baseline=runBrowser();assert.equal(baseline.status,0,'browser baseline\n'+baseline.stdout+baseline.stderr);
  for(const [name,file,changes,check]of browser){
   if(name_filter&&!name.includes(name_filter))continue;
   total++;
   const result=mutate(file,changes,name,runBrowser);
   assert.notEqual(result.status,0,name+' survived\n'+result.stdout);
   const failure=(result.stderr+result.stdout).split('\n').find((line)=>line.startsWith('UI8_TYPO_E2E=FAIL'))??'';
   assert.ok(failure.includes(check),name+' must fail at "'+check+'" but: '+failure.slice(0,200));
   killed++;console.log('UI8_TYPO_MUTANT=KILLED '+name+' by e2e check "'+check+'"');
  }
 }
 console.log('UI8_TYPO_MUTATION_SUMMARY killed='+killed+'/'+total);
}finally{await removeTree(scratch);}
