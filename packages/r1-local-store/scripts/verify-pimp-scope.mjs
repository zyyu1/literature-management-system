// P-IMP D13 scope and pins audit. Run from the repository on branch exec/P-IMP with a clean tree.
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cwd=fileURLToPath(new URL('../../../',import.meta.url));
const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim();
const base='44581ee3bed5dece95e76ac1a845b1284d734f83'; // dispatchStart = Base (origin/main at bus seq 152, contains M23)
const gateway='packages/ui-04-projects-home/src/gateway.mjs'; // user-approved D13 exception (2026-12-09)
const allowed=(p)=>p.startsWith('packages/r1-local-store/')||p.startsWith('packages/ui-04-projects-home/web/')||p===gateway;
assert.equal(git('branch','--show-current'),'exec/P-IMP');
assert.equal(git('status','--porcelain=v1','-uall'),'','clean tree');
git('merge-base','--is-ancestor','1745e8d6db64e5dbcff403c456f7405838bf24b1','HEAD'); // M23 R1-LOCAL
git('merge-base','--is-ancestor',base,'HEAD');
const changed=git('diff','--name-only',base,'HEAD').split('\n').filter(Boolean);
const outside=changed.filter((p)=>!allowed(p));
assert.deepEqual(outside,[],'paths outside D13 + approved exception');
assert.equal(changed.filter((p)=>/^packages\/wp-0[34]-/.test(p)).length,0,'WP-03/WP-04 untouched');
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
const removed=git('diff','-U0',base,'HEAD','--',gateway).split('\n').filter((line)=>/^-[^-]/.test(line));
assert.deepEqual(removed.map((line)=>line.slice(1).trim()),[
 "body: body?.length ? body : undefined, redirect: 'error', signal: AbortSignal.timeout(10_000) });",
 "const body = request.method === 'GET' ? undefined : await readBytes(request, LIMITS.maxRequestBodyBytes);",
],'gateway: only the timeout and body-limit lines are replaced (both stay as defaults for non-import routes)');
console.log('PIMP_SCOPE=PASS paths='+changed.length+' added='+status.filter(([k])=>k==='A').length+' modified='+modified.length+' outsideD13=0 gatewayException=1 basePinsFound=0');
for(const line of pins)console.log('PIN_SCAN none '+line);
for(const p of changed)console.log('PATH '+p);
