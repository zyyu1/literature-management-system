// UI-8 D6 mutants: each must be killed by its intended assertion.
//  - unit mutants: ERR_ASSERTION in the named test of test/ui8.test.mjs
//  - browser mutants: the e2e script (scripts/browser-smoke-ui8.mjs) must fail at the named check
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
const preview=ui+'src/note-preview.mjs';const blocks=ui+'src/note-blocks.mjs';const math=ui+'web/note-math.mjs';const editor=ui+'web/note-block-editor.mjs';
const gateway=ui+'src/gateway.mjs';const css=ui+'web/styles.css';const vendorCss=ui+'web/vendor/katex-0.16.47/katex.min.css';
const APPEND=Symbol('append');
// [name, file, [[before, after]...], intended test title or e2e check text]
const unit=[
 ['raw-html-passes-through',preview,[['/[&<>"\']/g','/[&"\']/g']],'UI8-02'],
 ['katex-trust-true',math,[['trust: false','trust: true']],'UI8-02'],
 ['split-join-lossy',blocks,[["export const joinBlocks = (model) => model.lead + model.blocks.map(","export const joinBlocks = (model) => model.blocks.map("]],'UI8-03'],
 ['table-splits-across-blocks',blocks,[["{ last = i + 1; while (last + 1 < lines.length && !blank(lines[last + 1]) && lines[last + 1].includes('|')) last++; }","{ last = i + 1; }"]],'UI8-04'],
 ['fenced-code-splits-at-blank-line',blocks,[["      last = fenceEnd(lines, i);\n","      last = i;\n"]],'UI8-04'],
 ['math-in-table-cells-not-rendered',preview,[["'>' + inline(text, options) + '</' + tag + '>'","'>' + escapeHtml(text) + '</' + tag + '>'"]],'UI8-01'],
 ['vendor-hash-not-checked (tampered vendored CSS)',vendorCss,[[APPEND,'\n/* tampered */']],'UI8-07'],
 ['javascript-link-allowed',preview,[["['http:', 'https:', 'mailto:']","['http:', 'https:', 'mailto:', 'javascript:']"]],'UI8-02'],
 ['html-comment-shown',preview,[["const open = text.indexOf('<!--', at);","const open = text.indexOf('<!--x', at);"]],'UI8-02'],
 ['multi-paragraph-comment-splits',blocks,[["if (open < 0 || run.indexOf('-->', open + 4) >= 0 || closeLine <= last) break;","if (true) break;"]],'UI8-10'],
 ['emphasis-scan-quadratic-again',preview,[["if (dead[j]) break;","if (false) break;"]],'UI8-12'],
 ['merge-inserts-newline',blocks,[["{ text: previous.text + current.text, after: current.after }","{ text: previous.text + '\\n' + current.text, after: current.after }"]],'UI8-05'],
 ['history-never-coalesces',blocks,[["if (!force && stamp && at - stamp < interval && index > 0)","if (false)"]],'UI8-05'],
 ['katex-error-fatal',math,[["return html.startsWith('<span class=\"katex-error\"') ? failed() : html;","return html;"]],'UI8-06'],
 ['price-is-math',preview,[["if (isSpace(text[j - 1]) || /\\d/.test(text[j + 1] ?? '')) return -1;","if (isSpace(text[j - 1])) return -1;"]],'UI8-01'],
 ['gateway-serves-any-vendor-file',gateway,[["LICENSE|fonts","LICENSE|VENDOR\\.md|fonts"]],'UI8-08'],
 ['vendor-not-cached',gateway,[["'Cache-Control': 'public, max-age=31536000, immutable'","'Cache-Control': 'no-store'"]],'UI8-08'],
 ['sideways-scroll-fix-reverted',css,[["  .note-outline { position: relative; flex-direction: row;","  .note-outline { position: static; flex-direction: row;"]],'UI8-09'],
 ['csp-loosened-for-katex',gateway,[["default-src 'self';","default-src 'self'; style-src 'self' 'unsafe-inline';"]],'UI8-08'],
];
const browser=[
 ['undo-per-block-only (Ctrl+Z left to the textarea)',editor,[["(key === 'z' && !event.shiftKey)","(false)"]],'Ctrl+Z again undoes the edit in the other block'],
 ['esc-does-not-re-render',editor,[["deactivate({focusRendered: true}); return; }","return; }"]],'esc renders'],
 ['leaving-a-block-does-not-seal-undo',editor,[["    if (activeIndex >= 0) history.seal();\n","    if (activeIndex >= 0) { /* no seal */ }\n"],["    const index = activeIndex;\n    history.seal();\n","    const index = activeIndex;\n"]],'one Ctrl+Z reverts only the second block edit'],
 ['all-blocks-re-render-on-leave',editor,[["    if (same) {\n      model = next;","    if (false) {\n      model = next;"]],'only the edited block was re-created'],
 ['backspace-does-not-merge',editor,[["const merged = mergeWithPrevious(model, activeIndex);","const merged = null;"]],'Backspace at the very start merges'],
 ['katex-inline-styles-dropped (CSP)',math,[["if (at > 0) element.style.setProperty(","if (false) element.style.setProperty("]],'inline math is KaTeX with working layout'],
 ['sideways-scroll-fix-reverted (browser)',css,[["  .note-outline { position: relative; flex-direction: row;","  .note-outline { position: static; flex-direction: row;"]],'no sideways page scroll at'],
];
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'ui8-mut-'));
const only=process.argv[2]; // optional: 'unit' | 'browser'
const name_filter=process.argv[3]; // optional substring of a mutant name
try{
 fs.cpSync(root,scratch,{recursive:true,filter:(source)=>!source.split(path.sep).includes('.git')});
 assert.equal(spawnSync('git',['init','-q',scratch]).status,0);
 const runUnit=(title)=>spawnSync(process.execPath,['--test','--test-concurrency=1','--test-name-pattern',title,'packages/r1-local-store/test/ui8.test.mjs'],{cwd:scratch,encoding:'utf8',timeout:120000});
 const runBrowser=()=>spawnSync(process.execPath,['packages/r1-local-store/scripts/browser-smoke-ui8.mjs',path.join(scratch,'ev')],{cwd:scratch,encoding:'utf8',timeout:240000});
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
   killed++;console.log('UI8_MUTANT=KILLED '+name+' by '+title);
  }
 }
 if(only!=='unit'){
  const baseline=runBrowser();assert.equal(baseline.status,0,'browser baseline\n'+baseline.stdout+baseline.stderr);
  for(const [name,file,changes,check]of browser){
   if(name_filter&&!name.includes(name_filter))continue;
   total++;
   const result=mutate(file,changes,name,runBrowser);
   assert.notEqual(result.status,0,name+' survived\n'+result.stdout);
   const failure=(result.stderr+result.stdout).split('\n').find((line)=>line.startsWith('UI8_BROWSER_E2E=FAIL'))??'';
   assert.ok(failure.includes(check),name+' must fail at "'+check+'" but: '+failure.slice(0,200));
   killed++;console.log('UI8_MUTANT=KILLED '+name+' by e2e check "'+check+'"');
  }
 }
 console.log('UI8_MUTATION_SUMMARY killed='+killed+'/'+total);
}finally{await removeTree(scratch);}
