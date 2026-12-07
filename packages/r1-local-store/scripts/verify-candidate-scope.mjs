import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {assertPlatformEgressPrecondition} from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
assertPlatformEgressPrecondition();
const root=new URL('../../../',import.meta.url);const cwd=fileURLToPath(root);
const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim();
const base='2007dfa7639936dcb32229b89ffdebf8202334e1';
const q4='packages/wp-04-research-notes-r1/test/q4-12-upstream-regression.test.mjs';
const seams=['packages/wp-03-guarded-r1-writes/src/server.mjs','packages/wp-04-research-notes-r1/src/server.mjs'];
const ui=['src/gateway.mjs','web/index.html','web/literature.html','web/note.html','web/styles.css','web/local-ui.mjs','web/local-strings.mjs','web/note-editor.mjs'].map(p=>'packages/ui-04-projects-home/'+p);
const allowed=(p)=>p.startsWith('packages/r1-local-store/')||seams.includes(p)||p===q4||ui.includes(p);
const tree=(ref)=>new Map(git('ls-tree','-rz',ref).split('\0').filter(Boolean).map(row=>{const tab=row.indexOf('\t');return [row.slice(tab+1),row.slice(0,tab)];}));
function audit(before,after){
 for(const [p,record]of before){if(!after.has(p))return 'MISSING';if(!allowed(p)&&record!==after.get(p))return 'PROTECTED';if(record.split(' ')[0]!==after.get(p).split(' ')[0])return 'MODE';}
 for(const [p,record]of after)if(!before.has(p)&&(!allowed(p)||!record.startsWith((p.endsWith('/bin/lms')?'100755':'100644')+' blob ')))return 'ADDED';
 return null;
}
function q4Audit(before,after,head){
 let expected=before;
 for(const p of seams.filter(p=>p.includes('wp-03'))){
  const previous=git('rev-parse',base+':'+p);const next=head.get(p).split(' ').at(-1);
  const line="  '"+p+"': '"+previous+"',";
  assert.equal(expected.split(line).length,2);
  expected=expected.replace(line,"  '"+p+"': '"+next+"',");
 }
 return after===expected;
}
assert.equal(git('branch','--show-current'),'exec/R1-local');assert.equal(git('status','--porcelain=v1','-uall'),'');
git('merge-base','--is-ancestor','8ce67aa720bd1b9723c5e82b436f00231c8bf6d3','HEAD');git('merge-base','--is-ancestor',base,'HEAD');
const before=tree(base);const after=tree('HEAD');assert.equal(audit(before,after),null);
const wordingBase='197c685576829dc47b5ad2340797a801126c1464';
const amendment2Head='45d649bf7079cdcf1588cfb828e952da69a7750d';
const amendment3Head='555af22508a0c55392ba2153f58f44c684fb6289';
const wordingPaths=['packages/r1-local-store/scripts/mutation-check.mjs','packages/r1-local-store/scripts/verify-candidate-scope.mjs',
 'packages/r1-local-store/test/wording.test.mjs','packages/ui-04-projects-home/web/local-strings.mjs',
 'packages/ui-04-projects-home/web/local-ui.mjs','packages/ui-04-projects-home/web/note-editor.mjs'].sort();
assert.deepEqual(git('diff','--name-only',wordingBase,amendment2Head).split('\n').sort(),wordingPaths,'Amendment 2 only wording and required tests/audit');
const amendment3Paths=['packages/r1-local-store/scripts/mutation-check.mjs','packages/r1-local-store/scripts/verify-candidate-scope.mjs','packages/r1-local-store/src/api.mjs','packages/r1-local-store/test/store.test.mjs'].sort();
assert.deepEqual(git('diff','--name-only',amendment2Head,amendment3Head).split('\n').sort(),amendment3Paths,'Amendment 3 limited to the authorized package');
const amendment4Paths=['packages/r1-local-store/scripts/mutation-check.mjs','packages/r1-local-store/scripts/verify-candidate-scope.mjs','packages/r1-local-store/test/store.test.mjs','packages/ui-04-projects-home/web/local-ui.mjs'].sort();
assert.deepEqual(git('diff','--name-only',amendment3Head,'HEAD').split('\n').sort(),amendment4Paths,'Amendment 4 limited to the authorized package and one UI caller');
for(const p of ['store.mjs','start.mjs'])assert.equal(git('rev-parse','HEAD:packages/r1-local-store/src/'+p),git('rev-parse',wordingBase+':packages/r1-local-store/src/'+p),'storage semantics unchanged');
const previousUiBlob=git('rev-parse',amendment3Head+':packages/ui-04-projects-home/web/local-ui.mjs');
const pinScan=spawnSync('git',['grep','-n',previousUiBlob,'HEAD','--','*test*'],{cwd,encoding:'utf8'});
assert.equal(pinScan.status,1,'no tests/catalogs pin the previous local-ui.mjs blob');
for(const commit of git('rev-list','--reverse',base+'..HEAD').split('\n').filter(Boolean))assert.equal(audit(tree(commit+'^'),tree(commit)),null);
for(const [p,record]of after){const bytes=readFileSync(new URL(p,root));assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),record.split(' ').at(-1),p);}
for(const p of seams){
 const name=p.includes('wp-03')?'createGuardedR1Server':'createResearchNoteServer';
 const addition='  if (options.localAdapter !== undefined) return options.localAdapter();\n';
 const source=git('show','HEAD:'+p)+'\n';const original=git('show',base+':'+p)+'\n';
 assert.ok(source.includes('function '+name));assert.equal(source.split(addition).length,2);assert.equal(source.replace(addition,''),original,p+' default byte reconstruction');
}
const originalQ4=git('show',base+':'+q4);const headQ4=git('show','HEAD:'+q4);
assert.equal(q4Audit(originalQ4,headQ4,after),true);
assert.equal(q4Audit(originalQ4,headQ4.replace('const EXPECTED_WP01_TESTS = 67;','const EXPECTED_WP01_TESTS = 66;'),after),false,'count-neutral non-pin negative');
assert.equal(q4Audit(originalQ4,headQ4.replace('// Q4-12:', '// Q4-13:'),after),false,'comment-only non-pin negative');
const negative=new Map(after);const protectedPath='packages/wp-03-guarded-r1-writes/src/model.mjs';negative.set(protectedPath,after.get(seams[0]));assert.equal(negative.size,after.size);assert.equal(audit(before,negative),'PROTECTED');
console.log('R1_SCOPE=PASS q4Pins=1 actualHeadBlobs=1 defaultSeams=2 reconstructed=EXACT countNeutralNegatives=3 wordingPaths=6 storageBytes=UNCHANGED');
