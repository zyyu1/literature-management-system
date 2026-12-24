// FIX-1 scope and pins audit (A205/A235). Run from the repository on branch exec/FIX-1 with a clean tree.
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cwd=fileURLToPath(new URL('../../../',import.meta.url));
const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim();
const base='cb392988d595d0ca0557c028acc56ad7775169ed'; // dispatchStart = Base (origin/main at bus seq 167, contains M26 / UI-8)
const ui='packages/ui-04-projects-home/';
// FIX-1 allowed paths: r1-local-store/** (bin/lms.mjs for item 3 only), ui-04 web/**, note-preview.mjs and note-blocks.mjs
const allowed=(p)=>p.startsWith('packages/r1-local-store/')||p.startsWith(ui+'web/')||p===ui+'src/note-preview.mjs'||p===ui+'src/note-blocks.mjs';
assert.equal(git('branch','--show-current'),'exec/FIX-1');
assert.equal(git('status','--porcelain=v1','-uall'),'','clean tree');
git('merge-base','--is-ancestor',base,'HEAD');
const changed=git('diff','--name-only',base,'HEAD').split('\n').filter(Boolean);
const outside=changed.filter((p)=>!allowed(p));
assert.deepEqual(outside,[],'paths outside the FIX-1 scope');
assert.equal(changed.filter((p)=>/^packages\/wp-/.test(p)||/^packages\/ui-01-/.test(p)||/^packages\/wp-sync/.test(p)).length,0,'WP-*, SYNC-*, UI-01 untouched');
assert.deepEqual(changed.filter((p)=>p.startsWith(ui+'web/vendor/')),[],'vendor files untouched');
assert.ok(!changed.includes(ui+'src/gateway.mjs')&&!changed.includes(ui+'src/note-model.mjs'),'gateway.mjs and note-model.mjs untouched');
// bin/lms.mjs is allowed for item 3 only: its diff is the soft-note print plus its comment, nothing else
const cliDiff=git('diff','-U0',base,'HEAD','--','packages/r1-local-store/bin/lms.mjs').split('\n').filter((line)=>/^[+-][^+-]/.test(line));
assert.equal(cliDiff.filter((line)=>line.startsWith('-')).length,0,'lms.mjs: additions only');
assert.ok(cliDiff.every((line)=>/softNotes|FIX-1 item 3/.test(line)),'lms.mjs: only the soft-note lines');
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
const sources=changed;
console.log('FIX1_SCOPE=PASS paths='+changed.length+' added='+status.filter(([k])=>k==='A').length+' modified='+modified.length+' outsideScope=0 vendorUntouched=1 gatewayUntouched=1 lmsOnlyItem3=1 basePinsFound=0');
for(const line of pins)console.log('PIN_SCAN none '+line);
for(const p of sources)console.log('PATH '+p);
