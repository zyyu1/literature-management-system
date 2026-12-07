import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {applyTool,createToolbarFocus} from '../src/note-model.mjs';

test('UI6-UX-001 undoable insertion and false-only fallback',()=>{
 const field={value:'alpha beta',selectionStart:6,selectionEnd:10,
   focus(){this.focused=true;},
   setSelectionRange(start,end){this.selectionStart=start;this.selectionEnd=end;},
   setRangeText(){assert.fail('native command must take priority');}};
 const undo=[];
 field.ownerDocument={execCommand(command,ui,text){
   assert.equal(command,'insertText');assert.equal(ui,false);assert.equal(field.focused,true);
   undo.push({value:field.value,start:field.selectionStart,end:field.selectionEnd});
   field.value=field.value.slice(0,field.selectionStart)+text+field.value.slice(field.selectionEnd);
   return true;
 }};
 applyTool(field,'bold');assert.equal(field.value,'alpha **beta**');
 const original=undo.pop();field.value=original.value;field.setSelectionRange(original.start,original.end);
 assert.equal(field.value,'alpha beta');assert.equal(field.selectionStart,6);assert.equal(field.selectionEnd,10);
 field.ownerDocument.execCommand=()=>false;
 let fallback=0;field.setRangeText=(text,start,end)=>{fallback++;assert.equal(text,'*beta*');assert.equal(start,6);assert.equal(end,10);};
 applyTool(field,'italic');assert.equal(fallback,1);
});
test('UI6-UX-002 single toolbar follows focused field and hides on preview or blur',async()=>{
 const focus=createToolbarFocus();const first={};const second={};
 assert.equal(focus.target(),null);
 focus.focus(first);assert.equal(focus.target(),first);
 focus.focus(second);assert.equal(focus.target(),second);
 focus.preview(first);assert.equal(focus.target(),second);
 focus.preview(second);assert.equal(focus.target(),null);
 focus.focus(first);focus.blur();assert.equal(focus.target(),null);
 const source=await readFile(new URL('../web/note-editor.mjs',import.meta.url),'utf8');
 assert.equal(source.match(/const toolbar=node\('div'\)/g).length,1);
 assert.match(source,/setAttribute\('role','toolbar'\)/);
 assert.match(source,/entry.text.after\(toolbar\)/);
 assert.match(source,/addEventListener\('mousedown'/);
 assert.match(source,/event.preventDefault\(\)/);
 assert.match(source,/editor.edit\(readFields\(\)\)/);
});
