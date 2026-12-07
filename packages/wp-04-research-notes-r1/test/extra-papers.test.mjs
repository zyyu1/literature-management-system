import assert from 'node:assert/strict';
import test from 'node:test';
import {loadRawFixtures,startServer,RESEARCH_NOTE_PATH} from '../support/harness.mjs';
import {createResearchNoteModel} from '../src/model.mjs';
import {extraPaperCatalog} from '../src/extra-papers.mjs';
const paper={ownerId:'owner_synth_001',libraryType:'user',libraryId:'fakeLib01',itemKey:'XLIST001',synthetic:true,title:'Synthetic',creators:['Synthetic'],year:null,doi:null,readingStatus:'To Read',note:null};
test('extraPapers rejects invalid synthetic values and collisions',()=>{
 const fixture=loadRawFixtures().wp02;
 assert.throws(()=>extraPaperCatalog(fixture,[paper,paper]),/duplicate/);
 for(const patch of [{synthetic:false},{note:{}},{creators:[1]},{year:'2025'},{unexpected:true},{itemKey:'XFAKE001'}]){
   assert.throws(()=>extraPaperCatalog(fixture,[{...paper,...patch}]));
 }
});
test('extraPapers omitted preserves default counts and extra begins NO_NOTE',()=>{
 const fx=loadRawFixtures();
 const config={wp01Fixture:fx.wp01,wp02Fixture:fx.wp02};
 const original=createResearchNoteModel(config);
 const omitted=createResearchNoteModel({...config,extraPapers:undefined});
 assert.deepEqual(original.counts(),omitted.counts());
 assert.deepEqual(original.counts(),createResearchNoteModel({...config,extraPapers:[]}).counts());
 const extended=createResearchNoteModel({...config,extraPapers:[paper]});
 const found=extended.paperByTuple(paper.ownerId,paper.libraryType,paper.libraryId,paper.itemKey);
 assert.deepEqual(extended.noteView(found.key),{exists:false});
});
test('extraPapers accepts new synthetic paper on read route',async(t)=>{
 const ctx=await startServer(t,{server:{extraPapers:[paper]}});
 const result=await ctx.get(RESEARCH_NOTE_PATH(['user','fakeLib01','XLIST001']),ctx.owner);
 assert.equal(result.status,200);assert.equal(result.body.exists,false);
});
