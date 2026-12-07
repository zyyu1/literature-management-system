import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=new URL('../../../',import.meta.url);
const cwd=fileURLToPath(root);
const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim();
const dispatch=git('rev-parse','3a8ac92');
const required='a9f74db5d5db6f4702053556e8219dd8474443e9';
const allowed=(file)=>file.startsWith('packages/ui-04-projects-home/') ||
 ['packages/wp-04-research-notes-r1/src/extra-papers.mjs','packages/wp-04-research-notes-r1/src/model.mjs',
 'packages/wp-04-research-notes-r1/src/server.mjs','packages/wp-04-research-notes-r1/test/extra-papers.test.mjs'].includes(file);
const tree=(ref)=>new Map(git('ls-tree','-rz',ref).split('\0').filter(Boolean).map((row)=>{
 const tab=row.indexOf('\t');return [row.slice(tab+1),row.slice(0,tab)];
}));
function audit(before,after){
 for(const [file,value]of before){
  if(!after.has(file))return 'MISSING';
  if(!allowed(file)&&after.get(file)!==value)return 'PROTECTED';
  if(value.split(' ')[0]!==after.get(file).split(' ')[0])return 'MODE';
 }
 for(const [file,value]of after)if(!before.has(file)&&(!allowed(file)||!value.startsWith('100644 blob ')))return 'ADDED';
 return null;
}
assert.equal(git('branch','--show-current'),'exec/UI-6-detail-notes');
assert.equal(git('status','--porcelain=v1','-uall'),'');
git('merge-base','--is-ancestor',required,'HEAD');
git('merge-base','--is-ancestor',dispatch,'HEAD');
const before=tree(dispatch);const after=tree('HEAD');
assert.equal(audit(before,after),null);
for(const [file,record]of after){
 const bytes=readFileSync(new URL(file,root));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),record.split(' ').at(-1),file);
}
const protectedFile='packages/wp-03-guarded-r1-writes/src/model.mjs';
const offset=new Map(after);offset.set(protectedFile,after.get('packages/ui-04-projects-home/web/note.html'));
assert.equal(offset.size,after.size);assert.equal(audit(before,offset),'PROTECTED');
const q4=new Map(after);const q4path='packages/wp-04-research-notes-r1/test/q4-12-upstream-regression.test.mjs';
q4.set(q4path,after.get(protectedFile));assert.equal(q4.size,after.size);assert.equal(audit(before,q4),'PROTECTED');
const moved=new Map(after);const target='packages/ui-04-projects-home/web/note.html';
moved.delete(target);moved.set('tools/offset.html',after.get(target));
assert.equal(moved.size,after.size);assert.equal(audit(before,moved),'ADDED');
const changed=[...after.keys()].filter((file)=>before.get(file)!==after.get(file));
assert.ok(changed.every(allowed));
console.log('AUDIT=PASS changedPaths='+changed.length+' byteMismatches=0 countNeutralNegatives=3 wp03=UNCHANGED q4=UNCHANGED');
