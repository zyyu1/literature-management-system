import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {assertPlatformEgressPrecondition} from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
assertPlatformEgressPrecondition();
const root=fileURLToPath(new URL('../../../',import.meta.url));
const pkg='packages/ui-04-projects-home';
const model=pkg+'/src/note-model.mjs';
const preview=pkg+'/src/note-preview.mjs';
const cases=[
 ['no-native-undo',model,"command('insertText', false, inserted) === false","true",'UI6-UX-001','packages/ui-04-projects-home/test/note-ux.test.mjs'],
 ['toolbar-stuck',model,'focus(field) { current = field; }','focus(field) { current ??= field; }','UI6-UX-002','packages/ui-04-projects-home/test/note-ux.test.mjs'],
 ['raw-html',preview,'return String(text).replace','return String(text); return String(text).replace','U6-02 escapes'],
 ['script-links',preview,"['http:', 'https:', 'mailto:']","['http:', 'https:', 'mailto:', 'javascript:']",'U6-02 rejects'],
 ['early-saved',model,"state.phase = 'saving';","state.phase = 'saved';",'U6-04 Saved'],
 ['lost-queued-input',model,'state.saved = sent;','state.saved = structuredClone(state.fields);','U6-04 Saved'],
 ['blind-timeout',model,'} catch { await reconcile(sent, false); }',"} catch { state.phase = 'failed'; }",'U6-04 timeout'],
 ['stale-overwrite',model,'if (result.code === 412) await reconcile(sent, true);',"if (result.code === 412) state.phase = 'saved';",'U6-05 stale'],
 ['cross-field-shortcut',model,' || event.target !== activeField','', 'U6-03 toolbar'],
 ['missing-saved-suffix',model,"'_SAVED.md'","'.md'",'U6-06 export'],
 ['invalid-extra', 'packages/wp-04-research-notes-r1/src/extra-papers.mjs','paper.synthetic !== true','false','extraPapers rejects','packages/wp-04-research-notes-r1/test/extra-papers.test.mjs'],
];
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'ui6-mut-'));
try{
 fs.cpSync(root,scratch,{recursive:true,filter:(source)=>!source.split(path.sep).includes('.git')});
 for(const [name,file,before,after,title,testFile=pkg+'/test/notes.test.mjs'] of cases){
  const run=()=>spawnSync(process.execPath,['--test','--test-concurrency=1','--test-name-pattern',title,testFile],{cwd:scratch,encoding:'utf8',timeout:15000});
  const baseline=run();assert.equal(baseline.status,0,baseline.stdout+baseline.stderr);
  const target=path.join(scratch,file);const original=fs.readFileSync(target,'utf8');
  assert.equal(original.split(before).length,2,name);
  fs.writeFileSync(target,original.replace(before,after));
  const result=run();fs.writeFileSync(target,original);
  assert.equal(result.status,1,name+' survived\n'+result.stdout);
  assert.match(result.stdout,/ERR_ASSERTION/,name);
  assert.ok(result.stdout.split('\n').some((line)=>/^not ok \d+/.test(line)&&line.includes(title)),name);
  console.log('U6_MUTANT=KILLED '+name);
 }
 console.log('U6_MUTATION_SUMMARY killed='+cases.length+'/'+cases.length);
}finally{fs.rmSync(scratch,{recursive:true,force:true});}
