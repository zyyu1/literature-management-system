import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {createNoteEditor,blankNote,noteKeys,tools,applyTool,shortcut,savedFilename} from '../src/note-model.mjs';
import {renderNote,safeNoteUrl} from '../src/note-preview.mjs';
import {noteStrings} from '../web/note-strings.mjs';
import {startProjectsHome} from '../src/home.mjs';
import {assertPlatformEgressPrecondition} from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
assertPlatformEgressPrecondition();
const fields=(text)=>({...blankNote(),researchQuestion:text});
const seed={runId:'run_test',exists:true,fields:fields('before'),revision:'rev_1'};
const editor=(options={})=>createNoteEditor({read:async()=>structuredClone(seed),
 put:async()=>({code:200,body:{outcome:'CONFIRMED',revision:'rev_2'}}),schedule:()=>0,cancel(){},...options});

test('U6-02 escapes raw HTML',()=>{
 assert.equal(renderNote('<script>alert(1)</script>'),'<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
 assert.match(renderNote('<img onerror="x">&lt;'), /&lt;img onerror=&quot;x&quot;&gt;&amp;lt;/);
});
test('U6-02 rejects executable URLs and retains math',()=>{
 for(const value of ['javascript:alert','data:text/plain,x','file:///x']) assert.equal(safeNoteUrl(value),null);
 assert.match(renderNote('[x](javascript:alert)'),/\\?\[x\]/);
 assert.match(renderNote('[x](https://example.test)'),/rel="noopener noreferrer"/);
 assert.match(renderNote('$E=mc^2$'),/\$E=mc\^2\$/);
});
test('U6-03 toolbar and shortcut stay field scoped',()=>{
 for(const action of Object.keys(tools)){
   const field={value:'text',selectionStart:1,selectionEnd:3,setRangeText(value,start,end){this.value=this.value.slice(0,start)+value+this.value.slice(end);}};
   applyTool(field,action); assert.ok(field.value.includes('ex')); assert.notEqual(field.value,'text');
 }
 const target={}; const other={};
 assert.equal(shortcut({ctrlKey:true,key:'b',target:other},target),null);
 assert.equal(shortcut({ctrlKey:true,key:'b',target},target),'bold');
 assert.equal(shortcut({ctrlKey:true,altKey:true,key:'b',target},target),null);
});
test('U6-04 Saved requires ACK and queued edit remains dirty',async()=>{
 const deferred=Promise.withResolvers();const phases=[];
 const instance=editor({put:()=>deferred.promise,changed:(state)=>phases.push(state.phase)});
 await instance.load();instance.edit(fields('first'));
 const saving=instance.save();assert.equal(instance.state.phase,'saving');
 instance.edit(fields('second'));await instance.save();
 deferred.resolve({code:200,body:{outcome:'CONFIRMED',revision:'rev_2'}});await saving;
 assert.equal(instance.state.saved.researchQuestion,'first');assert.equal(instance.state.fields.researchQuestion,'second');
 assert.equal(instance.state.dirty,true);assert.ok(phases.includes('saved'));
});
test('U6-04 timeout reads before another write',async()=>{
 const calls=[];let reads=0;
 const instance=editor({read:async()=>{calls.push('GET');reads++;return {...seed,fields:fields(reads===1?'before':'remote')};},
 put:async()=>{calls.push('PUT');throw new Error('timeout');}});
 await instance.load();instance.edit(fields('mine'));await instance.save();await instance.save();
 assert.deepEqual(calls,['GET','PUT','GET']);assert.equal(instance.state.phase,'conflict');
});
test('U6-05 stale never overwrites; keep mine uses new revision',async()=>{
 let reads=0;const writes=[];
 const instance=editor({read:async()=>({...seed,revision:++reads===1?'rev_1':'rev_other',fields:fields('remote')}),
 put:async(values,revision)=>{writes.push(revision);return writes.length===1?{code:412}:{code:200,body:{outcome:'CONFIRMED',revision:'rev_3'}};}});
 await instance.load();instance.edit(fields('mine'));await instance.save();
 assert.equal(instance.state.fields.researchQuestion,'mine');assert.ok(instance.state.conflict);assert.equal(instance.state.conflict.revision,'rev_other');
 assert.equal(instance.useTheirs(()=>false),false);await instance.keepMine();
 assert.deepEqual(writes,['rev_1','rev_other']);assert.equal(instance.state.phase,'saved');
});
test('U6-06 export uses SAVED suffix',()=>{
 assert.equal(savedFilename('a/b','XLIST001'),'a_b_XLIST001_SAVED.md');
});
test('U6-07 strings navigation and disclosure',async()=>{
 assert.deepEqual(Object.keys(noteStrings.en),Object.keys(noteStrings['zh-CN']));
 const css=await readFile(new URL('../web/styles.css',import.meta.url),'utf8');
 assert.match(css,/summary\s*\{\s*list-style:\s*none/);
 assert.match(css,/::-webkit-details-marker\s*\{\s*display:\s*none/);
 const source=await readFile(new URL('../web/note-editor.mjs',import.meta.url),'utf8');
 assert.match(source,/beforeunload/);assert.match(source,/setRangeText|applyTool/);
});
test('U6-01 extra paper composition CAS and saved export',async(t)=>{
 const app=await startProjectsHome();t.after(app.close);
 const endpoint=app.origin+'/api/v1/papers/user/fakeLib01/XLIST001/research-note';
 const initial=await fetch(endpoint).then(r=>r.json());assert.equal(initial.exists,false);
 const put=async(revision,text)=>fetch(endpoint,{method:'PUT',headers:{Origin:app.origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json',...(revision?{'If-Match':'"'+revision+'"'}:{'If-None-Match':'*'})},
 body:JSON.stringify({operationId:'op_test_'+crypto.randomUUID().replaceAll('-',''),modelRunId:initial.runId,scope:'GLOBAL_PAPER',fields:fields(text)})});
 const created=await put(null,'saved');assert.equal(created.status,201);
 const saved=await created.json();assert.equal(typeof saved.revision,'string');
 assert.equal((await put(null,'overwrite')).status,412);
 const current=await fetch(endpoint).then(r=>r.json());assert.equal(current.fields.researchQuestion,'saved');
 const exported=await fetch(endpoint+'/export');assert.equal(exported.status,200);assert.match(await exported.text(),/saved/);
 assert.equal((await fetch(endpoint,{method:'PUT'})).status,403);
 assert.equal((await fetch(app.origin+'/papers/user/fakeLib01/XLIST001?from=project_synth_alpha')).status,200);
});
