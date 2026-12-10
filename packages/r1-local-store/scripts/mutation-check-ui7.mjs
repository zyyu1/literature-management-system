// UI-7 D7 mutants: each must be killed by its intended assertion (ERR_ASSERTION in the named test of test/ui7.test.mjs).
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
const outline='packages/ui-04-projects-home/web/note-outline.mjs';const local='packages/ui-04-projects-home/web/local-ui.mjs';const css='packages/ui-04-projects-home/web/styles.css';
const cases=[
 ['outline-shows-all-sections',outline,[["new Map(items.map((item) => [item.id, item.id === selectedId]))","new Map(items.map((item) => [item.id, true]))"]],'UI7-05'],
 ['hash-not-restored',outline,[["return items.find((item) => item.id === match[1] + ':' + match[2]) ?? items[0];","return items[0];"]],'UI7-05'],
 ['unknown-note-key-accepted-by-api',api,[["if(Object.keys(body.fields).some((key)=>!NOTE_KEYS.includes(key)&&!NOTE_OPTIONAL.includes(key)))fail('UNKNOWN_FIELD',400);",""]],'UI7-01'],
 ['unknown-note-key-accepted-by-store',store,[["Object.keys(record.fields).every((key)=>keys.includes(key)||optional.includes(key))&&",""]],'UI7-01'],
 ['other-dropped-on-import',imp,[["const keepOther=(note,heading,text)=>addPart(note,'other',heading,part(heading,text));","const keepOther=()=>{};"]],'UI7-02'],
 ['mapping-version-ignored',imp,[["source.sha256===note.sha256&&(source.mappingVersion??1)>=MAPPING_VERSION","source.sha256===note.sha256"]],'UI7-03'],
 ['wrapping-quotes-not-stripped',local,[["if (!inner.includes(open) && !inner.includes(close)) return inner.trim();",""]],'UI7-04'],
 ['link-underlined',css,[["a, a:link, a:visited, a:hover, a:active { color: inherit; text-decoration: none; }","a, a:link, a:visited, a:hover, a:active { color: inherit; text-decoration: underline; }"]],'UI7-07'],
 ['a223-page-overflow-hidden-trap',css,[[".note-page { height: 100dvh; display: flex; flex-direction: column; overflow-x: hidden; overflow-y: auto; }",".note-page { height: 100dvh; display: flex; flex-direction: column; overflow: hidden; }"]],'UI7-08'],
 ['a223-quote-strip-positional',local,[["if (!inner.includes(open) && !inner.includes(close)) return inner.trim();","return inner.trim();"]],'UI7-09'],
 ['a223-omitted-optional-key-clears',api,[["for(const key of NOTE_OPTIONAL)if(fields[key]===undefined&&typeof note?.fields?.[key]==='string')fields[key]=note.fields[key];",""]],'UI7-10'],
 ['reimport-appends-second-source-entry',imp,[["(prior?.sources??[]).filter((source)=>source.sha256!==plan.sha256)","(prior?.sources??[])"]],'UI7-03'],
];
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'ui7-mut-'));
try{
 fs.cpSync(root,scratch,{recursive:true,filter:(source)=>!source.split(path.sep).includes('.git')});
 assert.equal(spawnSync('git',['init','-q',scratch]).status,0);
 const run=(title)=>spawnSync(process.execPath,['--test','--test-concurrency=1','--test-name-pattern',title,'packages/r1-local-store/test/ui7.test.mjs'],{cwd:scratch,encoding:'utf8',timeout:120000});
 for(const [name,file,changes,title]of cases){
  const baseline=run(title);assert.equal(baseline.status,0,name+' baseline\n'+baseline.stdout+baseline.stderr);
  const target=path.join(scratch,file);const original=fs.readFileSync(target,'utf8');let mutated=original;
  for(const [before,after]of changes){assert.equal(mutated.split(before).length,2,name+' anchor');mutated=mutated.replace(before,after);}
  fs.writeFileSync(target,mutated);const result=run(title);fs.writeFileSync(target,original);
  assert.equal(result.status,1,name+' survived\n'+result.stdout+result.stderr);
  assert.match(result.stdout,/ERR_ASSERTION/,name+' must fail a semantic assertion, not a crash');
  assert.ok(result.stdout.split('\n').some((line)=>/^not ok \d+/.test(line)&&line.includes(title)),name+' killed by '+title);
  console.log('UI7_MUTANT=KILLED '+name+' by '+title);
 }
 console.log('UI7_MUTATION_SUMMARY killed='+cases.length+'/'+cases.length);
}finally{fs.rmSync(scratch,{recursive:true,force:true});}
