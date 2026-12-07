import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {localStrings,metadataSource} from '../../ui-04-projects-home/web/local-strings.mjs';
import {languages} from '../../ui-04-projects-home/web/page-strings.mjs';
import {noteStrings} from '../../ui-04-projects-home/web/note-strings.mjs';
import {assertPlatformEgressPrecondition} from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
assertPlatformEgressPrecondition();
test('R1-UX-001 local Home subtitle is bilingual and demo wording stays unchanged',()=>{
 assert.equal(localStrings['zh-CN'].subtitle,'整理你的研究项目');
 assert.equal(localStrings.en.subtitle,'Organize your research projects');
 assert.doesNotMatch(localStrings['zh-CN'].subtitle,/合成/);assert.doesNotMatch(localStrings.en.subtitle,/synthetic/i);
 assert.match(languages['zh-CN'].subtitle,/合成/);assert.match(languages.en.subtitle,/synthetic/i);
 assert.deepEqual(Object.keys(localStrings.en),Object.keys(localStrings['zh-CN']));
 const script=readFileSync(new URL('../../ui-04-projects-home/web/local-ui.mjs',import.meta.url),'utf8');
 assert.ok(script.indexOf("if(info?.local){")<script.indexOf("document.querySelector('#subtitle')"));
 assert.match(script,/const subtitle=document.querySelector\('#subtitle'\);if\(subtitle\)subtitle.textContent=strings\(\).subtitle;/);
});
test('R1-UX-002 metadata source follows libraryType and preserves Zotero labels',()=>{
 for(const [language,expected]of [['zh-CN','手动录入'],['en','Entered manually']]){
  assert.equal(metadataSource('local',language,noteStrings[language].source),expected);
  for(const type of ['user','group',undefined])assert.equal(metadataSource(type,language,noteStrings[language].source),noteStrings[language].source);
 }
 assert.equal(noteStrings['zh-CN'].source,'来自 Zotero');assert.equal(noteStrings.en.source,'From Zotero');
 const script=readFileSync(new URL('../../ui-04-projects-home/web/note-editor.mjs',import.meta.url),'utf8');
 assert.match(script,/metadataSource\(paper\?\.libraryType,language,s\(\).source\)/);
});
