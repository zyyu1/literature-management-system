// UI-8 D7 scope and pins audit (A205/A219/A226). Run from the repository on branch exec/UI-8 with a clean tree.
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cwd=fileURLToPath(new URL('../../../',import.meta.url));
const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim();
const base='628a5a289982a89fac433224d6b3bfe026062e64'; // dispatchStart = Base (origin/main at bus seq 162, contains M25 / UI-7)
const ui='packages/ui-04-projects-home/';
const gateway=ui+'src/gateway.mjs';
const vendor=ui+'web/vendor/';
const isVendor=(p)=>p.startsWith(vendor);
// D7 allowed paths: ui-04 web/** (incl. vendor/), note-preview.mjs, the new note-blocks.mjs, gateway.mjs (serving the vendor folder), r1-local-store/** (tests/scripts)
const allowed=(p)=>p.startsWith(ui+'web/')||p===ui+'src/note-preview.mjs'||p===ui+'src/note-blocks.mjs'||p===gateway||p.startsWith('packages/r1-local-store/');
assert.equal(git('branch','--show-current'),'exec/UI-8');
assert.equal(git('status','--porcelain=v1','-uall'),'','clean tree');
git('merge-base','--is-ancestor',base,'HEAD');
const changed=git('diff','--name-only',base,'HEAD').split('\n').filter(Boolean);
const outside=changed.filter((p)=>!allowed(p));
assert.deepEqual(outside,[],'paths outside D7');
assert.equal(changed.filter((p)=>/^packages\/wp-/.test(p)||/^packages\/ui-01-/.test(p)||/^packages\/wp-sync/.test(p)).length,0,'WP-*, SYNC-*, UI-01 untouched');
assert.ok(!changed.includes(ui+'src/note-model.mjs'),'note-model.mjs untouched');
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
// gateway: additions only, apart from the two lines that gained an `extra` header parameter
const gatewayDiff=git('diff','-U0',base,'HEAD','--',gateway).split('\n');
const removed=gatewayDiff.filter((line)=>/^-[^-]/.test(line)).map((line)=>line.slice(1).trim());
assert.deepEqual(removed,["const send = (status, value, type = 'application/json; charset=utf-8') => {","response.writeHead(status, { ...headers, 'Content-Type': type, 'Content-Length': bytes.length }).end(bytes);"],'gateway: only the send() header parameter changed');
// fix round (A229): the candidate commit is the parent of the fix commit; vendor files must not change against it
const candidate='96f2cea66b1712bf6eedcae206851630a530c27e';
if(spawnSync('git',['merge-base','--is-ancestor',candidate,'HEAD'],{cwd}).status===0&&git('rev-parse','HEAD')!==candidate){
 assert.equal(git('diff','--name-only',candidate,'HEAD','--',vendor),'','vendor files unchanged against the candidate');
 const fixPaths=git('diff','--name-only',candidate,'HEAD').split('\n').filter(Boolean);
 assert.ok(fixPaths.every((p)=>allowed(p)&&!isVendor(p)),'fix round touches allowed non-vendor paths only');
 console.log('FIX_ROUND_PATHS '+fixPaths.length+' vs '+candidate.slice(0,7)+', vendor unchanged');
}
const sources=changed.filter((p)=>!isVendor(p));const vendored=changed.filter(isVendor);
assert.equal(vendored.length,24,'vendor: katex.min.js, katex.min.css, LICENSE, 20 woff2 files + VENDOR.md');
console.log('UI8_SCOPE=PASS paths_excluding_vendor='+sources.length+' vendor_files='+vendored.length+' total_changed='+changed.length+' added='+status.filter(([k])=>k==='A').length+' modified='+modified.length+' outsideD7=0 noteModelUntouched=1 basePinsFound=0');
for(const line of pins)console.log('PIN_SCAN none '+line);
for(const p of sources)console.log('PATH '+p);
for(const p of vendored)console.log('VENDOR '+p);
