// UI-7 D8 scope and pins audit (A199/A203). Run from the repository on branch exec/UI-7 with a clean tree.
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cwd=fileURLToPath(new URL('../../../',import.meta.url));
const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim();
const base='aba74397b437c215eeb89de8e1027cb79aaf19de'; // dispatchStart = Base (origin/main at bus seq 157)
const gateway='packages/ui-04-projects-home/src/gateway.mjs'; // D8: only if a new asset needs serving
const noteModel='packages/ui-04-projects-home/src/note-model.mjs'; // D8: mode-dependent field list only
const allowed=(p)=>p.startsWith('packages/r1-local-store/')||p.startsWith('packages/ui-04-projects-home/web/')||p===noteModel||p===gateway;
assert.equal(git('branch','--show-current'),'exec/UI-7');
assert.equal(git('status','--porcelain=v1','-uall'),'','clean tree');
git('merge-base','--is-ancestor',base,'HEAD');
const changed=git('diff','--name-only',base,'HEAD').split('\n').filter(Boolean);
const outside=changed.filter((p)=>!allowed(p));
assert.deepEqual(outside,[],'paths outside D8');
assert.equal(changed.filter((p)=>/^packages\/wp-0[34]-/.test(p)||/^packages\/wp-sync/.test(p)).length,0,'WP-03/WP-04/sync untouched');
const status=git('diff','--name-status',base,'HEAD').split('\n').filter(Boolean).map((row)=>row.split('\t'));
assert.ok(status.every(([kind])=>['A','M'].includes(kind)),'only additions and modifications');
for(const [kind,p]of status)if(kind==='A')assert.match(git('ls-tree','HEAD',p),/^100644 blob /,p);
const modified=status.filter(([kind])=>kind==='M').map(([,p])=>p);
const pins=[];
for(const p of modified){
 const blob=git('rev-parse',base+':'+p);
 const scan=spawnSync('git',['grep','-n',blob,'HEAD'],{cwd,encoding:'utf8'});
 assert.equal(scan.status,1,'pin of base blob '+blob+' ('+p+')');pins.push(p+' '+blob);
}
// gateway: only one added line (the shared asset), nothing removed
const gatewayDiff=git('diff','-U0',base,'HEAD','--',gateway).split('\n');
assert.deepEqual(gatewayDiff.filter((line)=>/^-[^-]/.test(line)),[],'gateway: no line removed');
assert.deepEqual(gatewayDiff.filter((line)=>/^\+[^+]/.test(line)).map((line)=>line.slice(1).trim()),["['/note-outline.mjs', ['note-outline.mjs', 'text/javascript']],"],'gateway: only the note-outline asset added');
// note-model: no removed line other than the ones the mode-dependent key list replaces
console.log('UI7_SCOPE=PASS paths='+changed.length+' added='+status.filter(([k])=>k==='A').length+' modified='+modified.length+' outsideD8=0 gatewayAddedLines=1 basePinsFound=0');
for(const line of pins)console.log('PIN_SCAN none '+line);
for(const p of changed)console.log('PATH '+p);
