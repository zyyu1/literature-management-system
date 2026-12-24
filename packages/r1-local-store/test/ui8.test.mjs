// UI-8 tests (D1 renderer, D2 KaTeX, D3 block model, D4 history, D7 gateway/vendor, Addendum CSS). Synthetic fixtures only.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import {createRequire} from 'node:module';
import {renderNote,safeNoteUrl,escapeHtml,splitTableRow,findInlineMath} from '../../ui-04-projects-home/src/note-preview.mjs';
import {splitBlocks,joinBlocks,fieldModel,setBlockText,mergeWithPrevious,startBlockBelow,normalize,createHistory,blockStart,locate,isOpenBlock} from '../../ui-04-projects-home/src/note-blocks.mjs';
import {createMath,KATEX_OPTIONS} from '../../ui-04-projects-home/web/note-math.mjs';
import {noteStrings} from '../../ui-04-projects-home/web/note-strings.mjs';
import {startProjectsHome} from '../../ui-04-projects-home/src/home.mjs';
import {assertPlatformEgressPrecondition} from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
assertPlatformEgressPrecondition();

const webDir=new URL('../../ui-04-projects-home/web/',import.meta.url);
const web=(name)=>fs.readFileSync(new URL(name,webDir),'utf8');
const vendorDir=new URL('vendor/katex-0.16.47/',webDir);
const katex=createRequire(import.meta.url)(new URL('katex.min.js',vendorDir).pathname);
const math=createMath(katex);
const html=(source)=>renderNote(source,{math});
const tags=(markup,tag)=>(markup.match(new RegExp('<'+tag+'[\\s>]','g'))??[]).length;

const P09=[
 '## 9. Key Original Quotations — 核心英文原文','',
 '| Exact short quotation (English) | 中文解释 | 原文位置 |','|---|:-:|--:|',
 '| “Sensing shares the **spectrum**” | 感知共享 $x_1$ | p. 3 |','| a \\| b | `code | pipe` | $a|b$ |','',
 'The rate is $R=\\log_2(1+\\mathrm{SNR})$ and costs $5 or $6.','',
 '$$','\\hat{x}=\\arg\\min_x \\|y-Hx\\|^2','','+\\lambda\\|x\\|_1','$$','',
 '- [ ] todo one','- [x] done two','  - nested **bold**','    1. deep','      - deeper','','> quote','> > inner','','```python','x = 1','','print(x)','```','','---','',
 '<!-- reviewer note -->','','Last paragraph with a [link](https://example.test/a?b=1).',
].join('\n');

test('UI8-01 D1 renderer: every construct, nesting depth, tables, math placement',()=>{
 assert.equal(renderNote('# One\n\n## Two\n\n### Three\n\n###### Six'),'<h3>One</h3>\n<h3>Two</h3>\n<h3>Three</h3>\n<h6>Six</h6>','# and ## render as ###');
 assert.equal(renderNote('line one\nline two'),'<p>line one<br>line two</p>','line break');
 assert.equal(renderNote('**b** *i* `c` _u_ ~~s~~'),'<p><strong>b</strong> <em>i</em> <code>c</code> <em>u</em> <del>s</del></p>');
 assert.equal(renderNote('snake_case_word and 2*3*4'),'<p>snake_case_word and 2<em>3</em>4</p>','intraword underscore is not emphasis');
 assert.match(renderNote('[x](https://example.test) [m](mailto:a@b.test)'),/<a href="https:\/\/example\.test\/" rel="noopener noreferrer">x<\/a> <a href="mailto:a@b\.test" rel/);
 const list=renderNote('- a\n  - b\n    - c\n      - d\n        - e\n- f');
 assert.equal(tags(list,'ul'),4,'four levels nested, the fifth is flattened into the fourth');
 assert.match(renderNote('1. a\n    1. b\n2. c'),/<ol><li>a<ol><li>b<\/li><\/ol><\/li><li>c<\/li><\/ol>/,'4-space nesting');
 assert.match(renderNote('- [ ] open\n- [x] done'),/<input type="checkbox" disabled> open[\s\S]*<input type="checkbox" disabled checked> done/,'read-only task checkboxes');
 assert.match(renderNote('> a\n> > b\n> > > c'),/<blockquote><p>a<\/p>\n<blockquote><p>b<\/p>\n<blockquote><p>c<\/p><\/blockquote><\/blockquote><\/blockquote>/);
 assert.equal(renderNote('```js\n<b>x</b>\n\ny\n```'),'<pre><code>&lt;b&gt;x&lt;/b&gt;\n\ny</code></pre>');
 assert.equal(renderNote('---'),'<hr>');
 const table=renderNote('| a | b | c |\n|:--|:-:|--:|\n| **x** | `y` | $z$ |\n| 1 |');
 assert.match(table,/<th class="al-l">a<\/th><th class="al-c">b<\/th><th class="al-r">c<\/th>/);
 assert.match(table,/<td class="al-l"><strong>x<\/strong><\/td><td class="al-c"><code>y<\/code><\/td><td class="al-r"><code class="math-source">\$z\$<\/code><\/td>/);
 assert.match(table,/<tr><td class="al-l">1<\/td><td class="al-c"><\/td><td class="al-r"><\/td><\/tr>/,'short rows are padded');
 assert.deepEqual(splitTableRow('| a \\| b | `c | d` | $e|f$ |'),['a | b','`c | d`','$e|f$']);
 // math: inline and display, multi-line, not triggered by prices
 assert.equal(renderNote('costs $5 and $6 today'),'<p>costs $5 and $6 today</p>');
 assert.equal(renderNote('the $x$5 case'),'<p>the $x$5 case</p>','a closing $ followed by a digit does not close math');
 assert.equal(findInlineMath('$a$ b',0),2);
 assert.match(renderNote('$$\na\n\nb\n$$'),/^<div class="math-display">/,'multi-line display math incl. a blank line');
 const rendered=html('Inline $E=mc^2$ and\n\n$$\\int_0^1 x\\,dx$$');
 assert.equal(tags(rendered,'span class="katex"')+((rendered.match(/class="katex"/g)??[]).length)>=2,true);
 assert.match(rendered,/<div class="math-display"><span class="katex-display">/,'display math is KaTeX display mode');
 // the full P09-like document renders without leaking source markers
 const out=html(P09);
 assert.ok(out.includes('<table>')&&out.includes('katex-display')&&out.includes('<input type="checkbox"')&&out.includes('<pre><code>x = 1'));
 assert.ok(!out.includes('reviewer note'),'HTML comments are hidden in the rendering');
 assert.match(out,/<td class="al-c">感知共享 <span class="katex">/,'math inside a table cell is KaTeX');
});

test('UI8-02 D1 safety: nothing raw, scripts and URLs inert, comments kept in the source, deterministic',()=>{
 const probes=[
  '<script>alert(1)</script>','<img src=x onerror=alert(1)>','| a |\n|---|\n| <script>alert(1)</script> |','[x](javascript:alert(1))','[x](data:text/html,<b>)',
  '[x](vbscript:y)','**<b onclick=1>**','`<svg onload=1>`','> <iframe src=x>','- <a href="javascript:1">y</a>','$<script>$','$$<img onerror=1>$$',
  '[a](https://e.test" onmouseover="x)','![i](https://e.test/i.png)',
 ];
 for(const probe of probes){
  const out=html(probe);
  assert.ok(!/<(script|img|iframe|svg|b|a)[\s>][^]*?(onerror|onload|onclick|onmouseover|src=x)/i.test(out.replace(/<annotation[^]*?<\/annotation>/g,'')),'no live handler in: '+probe);
  assert.ok(!/<script|<iframe|<img /i.test(out),'no raw element in: '+probe);
  assert.ok(!/href="(javascript|data|vbscript):/i.test(out),'no script URL in: '+probe);
 }
 assert.equal(renderNote('<script>alert(1)</script>'),'<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
 assert.match(renderNote('| a |\n|---|\n| <script>alert(1)</script> |'),/<td>&lt;script&gt;alert\(1\)&lt;\/script&gt;<\/td>/,'table cell <script> is text');
 assert.match(renderNote('[x](javascript:alert(1))'),/\[x\]\(javascript:alert\(1\)\)/,'javascript: link stays text');
 assert.equal(safeNoteUrl('javascript:alert(1)'),null);assert.equal(safeNoteUrl('data:text/plain,x'),null);assert.equal(safeNoteUrl('file:///x'),null);
 assert.equal(escapeHtml('<&>"\''),'&lt;&amp;&gt;&quot;&#39;');
 // KaTeX: \href \url \htmlClass \includegraphics are inert (trust:false) — they render as red command text, never a link/class/image
 for(const tex of ['\\href{javascript:alert(1)}{x}','\\url{http://example.test}','\\htmlClass{evil}{x}','\\htmlId{evil}{x}','\\htmlStyle{color:red}{x}','\\includegraphics{x.png}']){
  const out=html('$'+tex+'$').replace(/<annotation[^]*?<\/annotation>/g,'');
  assert.ok(!/<a[\s>]/.test(out)&&!/href=/.test(out)&&!/class="[^"]*evil/.test(out)&&!/id="evil"/.test(out)&&!/<img/.test(out),'inert: '+tex);
 }
 assert.equal(KATEX_OPTIONS.trust,false);assert.equal(KATEX_OPTIONS.throwOnError,false);assert.equal(KATEX_OPTIONS.strict,'ignore');
 assert.equal(KATEX_OPTIONS.output,'htmlAndMathml');assert.equal(KATEX_OPTIONS.maxSize,50);assert.equal(KATEX_OPTIONS.maxExpand,1000);
 // limits: huge sizes / macro bombs stay bounded and non-fatal
 assert.ok(html('$\\rule{9999em}{9999em}$').length<20000);
 assert.doesNotThrow(()=>html('$\\def\\a{\\a\\a}\\a$'));
 // comments hidden in the render, kept in the source
 assert.equal(renderNote('<!-- hidden -->\n\nshown'),'<p>shown</p>');
 assert.equal(renderNote('<!-- only a comment -->'),'');
 assert.equal(renderNote('```\n<!-- not a comment here -->\n```'),'<pre><code>&lt;!-- not a comment here --&gt;</code></pre>','fenced code keeps comments visible');
 const source='a <!-- keep me --> b';assert.equal(joinBlocks(splitBlocks(source)),source);
 // determinism and old U6-02 contract
 assert.equal(html(P09),html(P09));assert.equal(renderNote(P09),renderNote(P09));
 assert.match(renderNote('$E=mc^2$'),/\$E=mc\^2\$/);
});

test('UI8-03 D3 block model: join(split(s)) === s byte for byte (2400 generated strings + templates)',()=>{
 let seed=0x9e3779b9;const rnd=()=>{seed^=seed<<13;seed>>>=0;seed^=seed>>>17;seed^=seed<<5;seed>>>=0;return seed/4294967296;};
 const pick=(list)=>list[Math.floor(rnd()*list.length)];
 const pieces=['para','two words','line a\nline b','# H','### Head','- a\n  - b','1. x\n2. y','> q\n> > r','```\nc\n\nd\n```','```\nunclosed','$$\nx\n\ny\n$$','$$ z $$','$$ open',
  '| a | b |\n|---|---|\n| 1 | 2 |','| a |\n|---|','|bad|','---','<!-- c -->','$x$ and $y$','  indented','\ttab','trail   ','中文 段落','$5 or $6','- [ ] t','**b**','<!-- a\n\nb -->','x <!-- one\n\n\ntwo --> y','<!-- open\n\nnever closed'];
 const seps=['\n','\n\n','\n\n\n','\r\n','\r\n\r\n',' \n','\n \n','\t\n\n','','  ','\n\n\n\n'];
 let checked=0;
 for(let n=0;n<2400;n++){
  let text=rnd()<.3?pick(seps):'';
  for(let k=Math.floor(rnd()*7);k>=0;k--)text+=pick(pieces)+pick(seps);
  if(rnd()<.2)text=text.replace(/\n$/,'');
  const model=splitBlocks(text);
  assert.equal(joinBlocks(model),text,'round trip #'+n+' '+JSON.stringify(text));
  assert.equal(joinBlocks(fieldModel(text)),text,'fieldModel round trip #'+n);
  assert.equal(joinBlocks(normalize(fieldModel(text))),text);
  for(const block of model.blocks)assert.ok(block.text.trim()!==''&&!/^\n|\n$/.test(block.text),'block has content and no edge newline #'+n);
  checked++;
 }
 assert.ok(checked>=2000);
 for(const fixture of [P09,'','\n','\n\n  \n',' ','x','x\n','\n\nx\n\n',P09+'\n\n\n',P09.replace(/\n/g,'\r\n')])assert.equal(joinBlocks(splitBlocks(fixture)),fixture);
 assert.deepEqual(fieldModel(''),{lead:'',blocks:[{text:'',after:''}]},'empty field = one empty block');
 assert.equal(fieldModel('\n\n').blocks.length,1);
});

test('UI8-04 D3 blocks stay whole: fences (with blank lines), $$, tables, lists, quotes each one block',()=>{
 const whole=['text a\nstill a','```js\none\n\n\ntwo\n```','$$\nx\n\ny\n$$','| h1 | h2 |\n|---|---|\n| a | b |\n| c | d |','- a\n  - b\n    - c\n- d','1. one\n2. two','> q1\n> > q2\n> q3','~~~\ntilde\n\nfence\n~~~','$$ x $$','### heading'];
 for(const fragment of whole)assert.deepEqual(splitBlocks(fragment).blocks.map((b)=>b.text),[fragment],'one block: '+JSON.stringify(fragment));
 assert.deepEqual(splitBlocks(whole.join('\n\n')).blocks.map((b)=>b.text),whole,'ten fragments → ten blocks, in order');
 // a table directly after a paragraph (no blank line) is still its own block and never split across blocks
 const model=splitBlocks('intro\n| a | b |\n|---|---|\n| 1 | 2 |\n| 3 | 4 |\n\nafter');
 assert.deepEqual(model.blocks.map((b)=>b.text),['intro','| a | b |\n|---|---|\n| 1 | 2 |\n| 3 | 4 |','after']);
 assert.equal(isOpenBlock('```js\nx'),true);assert.equal(isOpenBlock('```js\nx\n```'),false);assert.equal(isOpenBlock('$$\nx'),true);assert.equal(isOpenBlock('plain'),false);
});

test('UI8-05 D4 structural operations keep the joined text consistent; history is field-level',()=>{
 let model=fieldModel('one\n\ntwo\n\nthree\n');
 const merged=mergeWithPrevious(model,1);
 assert.equal(joinBlocks(merged.model),'onetwo\n\nthree\n');assert.deepEqual([merged.index,merged.caret],[0,3]);
 assert.equal(mergeWithPrevious(model,0),null);
 const below=startBlockBelow(setBlockText(fieldModel('one'),0,'one\n'),0);
 assert.equal(joinBlocks(below.model),'one\n\n','Enter twice at the end: a new empty block below');assert.equal(below.index,1);
 const between=startBlockBelow(setBlockText(fieldModel('one\n\ntwo'),0,'one\n'),0);
 assert.equal(joinBlocks(between.model),'one\n\n\n\ntwo','the new block sits between, separated on both sides');assert.equal(joinBlocks(normalize(between.model)),'one\n\n\n\ntwo');
 const typed=setBlockText(startBlockBelow(fieldModel('one'),0).model,1,'new');
 assert.equal(joinBlocks(typed),'one\n\nnew');
 assert.deepEqual(locate(model,blockStart(model,2)+2),{index:2,caret:2});assert.equal(locate(model,0).index,0);
 // history: typing is coalesced to one snapshot per 500 ms, structural changes always snapshot, undo/redo walk the whole field
 let clock=0;const history=createHistory({now:()=>clock});
 history.reset('a',{offset:0});
 clock=100;history.record('ab',{offset:2});clock=200;history.record('abc',{offset:3});clock=300;history.record('abcd',{offset:4});
 assert.equal(history.size(),2,'three keystrokes inside 500 ms are one snapshot');
 clock=900;history.record('abcde',{offset:5});assert.equal(history.size(),3);
 history.record('abcde\n\nx',{offset:8},{force:true});assert.equal(history.size(),4,'structural change');
 assert.deepEqual(history.undo(),{value:'abcde',meta:{offset:5},leaving:{offset:8}},'undo restores the field text and reports where the undone change was');
 assert.equal(history.undo().value,'abcd');assert.equal(history.undo().value,'a');assert.equal(history.undo(),null);
 assert.equal(history.redo().value,'abcd');assert.equal(history.canRedo(),true);
 clock=2000;history.record('new',{offset:3});assert.equal(history.canRedo(),false,'a new edit drops the redo branch');
});

test('UI8-06 D2 KaTeX: parse errors are non-fatal and shown as red source with a tooltip',()=>{
 const good=math('x^2',false);assert.match(good,/^<span class="katex">/);
 const bad=math('\\frac{a',false);
 assert.equal(bad,'<span class="math-error" title="公式有误">$\\frac{a$</span>');
 assert.equal(createMath(katex,()=>noteStrings.en.mathError)('\\frac{a',true),'<span class="math-error" title="Invalid formula">$$\\frac{a$$</span>');
 assert.match(html('before $\\frac{a$ after $y$'),/before <span class="math-error"[^>]*>[^<]*<\/span> after <span class="katex">/,'one bad formula does not stop the rest');
 assert.equal(createMath(undefined),undefined,'without KaTeX the renderer falls back to source text');
 assert.match(renderNote('$x$'),/<code class="math-source">\$x\$<\/code>/);
 assert.ok(noteStrings['zh-CN'].mathError&&noteStrings.en.mathError&&noteStrings['zh-CN'].sourceMode&&noteStrings.en.sourceMode&&noteStrings['zh-CN'].blockPlaceholder&&noteStrings.en.blockPlaceholder);
 assert.deepEqual(Object.keys(noteStrings['zh-CN']).sort(),Object.keys(noteStrings.en).sort(),'zh/en string parity');
});

test('UI8-07 D2 vendored KaTeX: every file matches VENDOR.md, nothing else is in the folder, only woff2 fonts, no remote URLs',()=>{
 const root=vendorDir.pathname;
 const listed=new Map([...fs.readFileSync(root+'VENDOR.md','utf8').matchAll(/^\| `([^`]+)` \| ([0-9a-f]{64}) \|$/gm)].map((m)=>[m[1],m[2]]));
 const files=[];const walk=(dir)=>{for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const full=path.join(dir,entry.name);if(entry.isDirectory())walk(full);else files.push(path.relative(root,full).split(path.sep).join('/'));}};walk(root);
 assert.deepEqual(files.filter((file)=>file!=='VENDOR.md').sort(),[...listed.keys()].sort(),'folder content equals the VENDOR.md list');
 for(const [file,hash] of listed)assert.equal(crypto.createHash('sha256').update(fs.readFileSync(root+file)).digest('hex'),hash,'SHA-256 of '+file);
 assert.equal(listed.size,23);assert.ok(listed.has('LICENSE')&&listed.has('katex.min.js')&&listed.has('katex.min.css'));
 assert.equal([...listed.keys()].filter((file)=>file.startsWith('fonts/')&&file.endsWith('.woff2')).length,20);
 assert.match(fs.readFileSync(root+'VENDOR.md','utf8'),/\*\*Version:\*\* 0\.16\.47[\s\S]*MIT/);
 assert.equal(katex.version,'0.16.47');
 const css=fs.readFileSync(root+'katex.min.css','utf8');
 assert.ok(!/https?:\/\//.test(css),'no remote URL in the CSS');
 for(const [,url] of css.matchAll(/url\(([^)]+\.woff2)\)/g))assert.ok(fs.existsSync(root+url.replace(/['"]/g,'')),'CSS font resolves to a vendored file: '+url);
 assert.ok(!/@import|https?:\/\/(?!katex\.org|www\.w3\.org|github\.com|khan)/.test(fs.readFileSync(root+'katex.min.js','utf8').slice(0,3000)),'script header has no loader');
 const page=web('note.html');
 assert.match(page,/<link rel="stylesheet" href="\/vendor\/katex-0\.16\.47\/katex\.min\.css">/);assert.match(page,/<script src="\/vendor\/katex-0\.16\.47\/katex\.min\.js"><\/script>/);
 assert.ok(!/(?:src|href)="https?:/.test(page),'note.html loads nothing from the network');
 for(const name of ['note-editor.mjs','note-block-editor.mjs','note-math.mjs','import-panel.mjs'])assert.ok(!/https?:\/\/[a-z]/i.test(web(name)),'no remote URL in '+name);
});

test('UI8-08 D2 gateway serves the vendor folder read-only with long cache; nothing else under /vendor',async(t)=>{
 const demo=await startProjectsHome();t.after(()=>demo.close());
 const get=(route,init)=>fetch(demo.origin+route,init);
 const js=await get('/vendor/katex-0.16.47/katex.min.js');assert.equal(js.status,200);assert.match(js.headers.get('content-type'),/text\/javascript/);
 assert.match(js.headers.get('cache-control'),/max-age=31536000.*immutable/);
 assert.equal(Buffer.from(await js.arrayBuffer()).equals(fs.readFileSync(new URL('katex.min.js',vendorDir))),true,'served bytes are the vendored bytes');
 const css=await get('/vendor/katex-0.16.47/katex.min.css');assert.equal(css.status,200);assert.match(css.headers.get('content-type'),/text\/css/);
 const font=await get('/vendor/katex-0.16.47/fonts/KaTeX_Main-Regular.woff2');assert.equal(font.status,200);assert.equal(font.headers.get('content-type'),'font/woff2');assert.match(font.headers.get('cache-control'),/immutable/);
 assert.equal((await get('/vendor/katex-0.16.47/LICENSE')).status,200);
 const raw=(route)=>new Promise((resolve,reject)=>{const url=new URL(demo.origin);http.get({host:url.hostname,port:url.port,path:route},(response)=>{response.resume();resolve(response.statusCode);}).on('error',reject);});
 for(const bad of ['/vendor/katex-0.16.47/fonts/../katex.min.js','/vendor/katex-0.16.47/../note.html','/vendor/katex-0.16.47/fonts/%2e%2e/katex.min.js','//vendor/katex-0.16.47/katex.min.js'])assert.notEqual(await raw(bad),200,'raw path not served: '+bad);
 for(const bad of ['/vendor/katex-0.16.47/VENDOR.md','/vendor/katex-0.16.47/','/vendor/katex-0.16.47/fonts/','/vendor/katex-0.16.47/fonts/nope.woff2','/vendor/katex-0.16.46/katex.min.js','/vendor/katex-0.16.47/katex.min.js?x=1','/vendor/katex-0.16.47/%2e%2e/styles.css','/vendor/x'])
  assert.notEqual((await get(bad)).status,200,'not served: '+bad);
 for(const method of ['POST','PUT','DELETE','PATCH'])assert.notEqual((await get('/vendor/katex-0.16.47/katex.min.js',{method,headers:{Origin:demo.origin,'Content-Type':'application/json'},body:'{}'})).status,200,method+' is not allowed');
 for(const name of ['/note-blocks.mjs','/note-block-editor.mjs','/note-math.mjs'])assert.equal((await get(name)).status,200,name);
 assert.match(js.headers.get('content-security-policy'),/default-src 'self'/,'CSP is unchanged');
 assert.ok(!/unsafe-inline|unsafe-eval/.test(js.headers.get('content-security-policy')),'CSP is not loosened');
});

test('UI8-09 D4/D5 editor wiring pins: toolbar literal, no per-field preview toggle, blocks for fields and read-only sections, Addendum CSS',()=>{
 const editor=web('note-editor.mjs');
 assert.match(editor,/entry\.text\.after\(toolbar\)/);assert.match(editor,/entry\.active\.after\(toolbar\)/);
 assert.ok(!/s\(\)\.preview/.test(editor)&&!/\.note-preview/.test(editor)&&!/innerHTML/.test(editor),'old 预览 toggle and innerHTML are gone');
 assert.match(editor,/s\(\)\.sourceMode/);assert.match(editor,/createBlockField\(/);assert.match(editor,/renderQuotes\([^;]*,fill\)/);assert.match(editor,/renderRecord\([^;]*,fill\)/);
 assert.ok(!/innerHTML/.test(web('import-panel.mjs')),'import panel stays free of innerHTML');
 const css=web('styles.css');
 assert.match(css,/@media \(width < 1000px\)[\s\S]*\.note-outline \{ position: relative; flex-direction: row; overflow-x: auto;/,'Addendum: strip is a containing block that scrolls its own overflow');
 assert.match(css,/\.note-block-source \{/);assert.match(css,/\.math-error \{ color: #b42318/);
});

test('UI8-10 P2-1 a multi-paragraph HTML comment is one block, hidden in the rendering, kept in the source',()=>{
 const comment='<!-- first\n\nsecond\n\n\nthird -->';
 for(const source of ['a\n\n'+comment+'\n\nz',comment,'a\n'+comment,'text '+comment+' tail\n\nnext','- a\n- b <!-- c\n\nd -->\n- e']){
  const model=splitBlocks(source);assert.equal(joinBlocks(model),source,'round trip '+JSON.stringify(source));
 }
 let model=splitBlocks('a\n\n'+comment+'\n\nz');
 assert.deepEqual(model.blocks.map((b)=>b.text),['a',comment,'z'],'the comment is one block');
 assert.equal(renderNote(model.blocks[1].text),'','rendering the whole block shows nothing');
 assert.equal(renderNote(comment),'');assert.doesNotMatch(html('a\n\n'+comment+'\n\nz'),/first|second|third/);
 // every block rendered on its own equals the whole rendering of the field: no text of the comment leaks
 const separately=model.blocks.map((b)=>renderNote(b.text)).filter(Boolean).join('\n');
 assert.equal(separately,renderNote('a\n\n'+comment+'\n\nz'));
 assert.ok(('a\n\n'+comment).includes('second'),'source keeps the comment');
 // an unclosed comment is not an open block: it ends at the blank line like a paragraph and is shown as text
 assert.deepEqual(splitBlocks('<!-- open\n\nnever').blocks.map((b)=>b.text),['<!-- open','never']);
 // closed on the same line stays an ordinary paragraph
 assert.deepEqual(splitBlocks('<!-- a -->\n\nb').blocks.map((b)=>b.text),['<!-- a -->','b']);
});

test('UI8-11 P2-2 leaving a block seals the undo snapshot: edits in two blocks inside 500 ms are separate steps',()=>{
 let clock=0;const history=createHistory({now:()=>clock});
 history.reset('A\n\nB',{offset:0});
 clock=100;history.record('AX\n\nB',{offset:1});
 history.seal();
 clock=200;history.record('AX\n\nBY',{offset:7});
 assert.equal(history.size(),3,'the edit after leaving the block is its own snapshot');
 assert.equal(history.undo().value,'AX\n\nB');assert.equal(history.undo().value,'A\n\nB');
 // without leaving, the same two edits stay coalesced
 clock=1000;const joined=createHistory({now:()=>clock});joined.reset('A\n\nB',{offset:0});
 clock=1100;joined.record('AX\n\nB',{offset:1});clock=1200;joined.record('AX\n\nBY',{offset:7});assert.equal(joined.size(),2);
 // wiring: every way out of a block goes through the seal
 const editor=web('note-block-editor.mjs');
 assert.ok((editor.match(/history\.seal\(\)/g)??[]).length>=2,'activate (switching) and deactivate (blur, Esc, click away) seal the history');
});

test('UI8-12 P2-3 inline scanning is linear: 16 KiB pathological blocks render fast, normal output unchanged',()=>{
 const N=16384;const cut=(text)=>text.slice(0,N);
 const hostile={emphasis:cut('*a '.repeat(N)),underscore:cut('_a '.repeat(N)),strike:cut('~~a '.repeat(N)),brackets:'['.repeat(N),bracketPairs:cut('[a]'.repeat(N)),
  linkHeads:cut('[a](b'.repeat(N)),comments:cut('<!--'.repeat(N)),ticks:cut('`a '.repeat(N)),dollars:cut('$a '.repeat(N)),heading:'# a'+' '.repeat(N)+'b',
  mixed:cut('*a _b [c `d ~~e $f '.repeat(N)),nested:'*a '.repeat(2000)+'a* '.repeat(2000)};
 for(const [name,text] of Object.entries(hostile)){
  let best=Infinity;let output='';
  for(let k=0;k<3;k++){const start=performance.now();output=renderNote(text);best=Math.min(best,performance.now()-start);}
  assert.ok(best<=150,name+' took '+best.toFixed(0)+' ms (limit 150)');
  assert.equal(renderNote(text),output,name+' deterministic');
  assert.doesNotMatch(output,/<script|<img|<iframe|onerror/i);
 }
 // same output as before for ordinary text: nested emphasis, links, escapes, strike, code, math fallbacks, comments, headings
 // expected strings are the output of the previous (quadratic) renderer, which a 60000-string differential run also matched
 assert.equal(renderNote('*a **b** c* and _d_ ~~e~~ `f` [g *h*](https://e.test "t") \\* $x$ <!-- c --> z'),
  '<p><em>a *</em>b** c* and <em>d</em> <del>e</del> <code>f</code> <a href="https://e.test/" rel="noopener noreferrer">g <em>h</em></a> * <code class="math-source">$x$</code>  z</p>');
 assert.equal(renderNote('**a *b* c**'),'<p><strong>a <em>b</em> c</strong></p>');
 assert.equal(renderNote('[a [b] c](https://e.test)'),'<p><a href="https://e.test/" rel="noopener noreferrer">a [b] c</a></p>');
 assert.equal(renderNote('[bad](javascript:alert(1)) [x]'),'<p>[bad](javascript:alert(1)) [x]</p>');
 assert.equal(renderNote('### Title ###'),'<h3>Title</h3>');assert.equal(renderNote('#### A # b  '),'<h4>A # b</h4>');
 assert.equal(renderNote('*a b'),'<p>*a b</p>');assert.equal(renderNote('x*a b* *c d*'),'<p>x<em>a b</em> <em>c d</em></p>');
});
