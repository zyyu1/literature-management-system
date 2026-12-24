// P-IMP: read-only import of template notes (profiles v1 and v1-jcas) into the R1 local store.
// The source folder is opened read-only, top level only, without following symlinks.
// Nothing here logs titles, note text, quotes, file names or folder paths (D11).
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {isUtf8} from 'node:buffer';
import {checkProjectName,normalizeProjectDescription,MAX_DESCRIPTION_CHARS} from '../../wp-03-guarded-r1-writes/src/contract.mjs';

// UI-7 D4/D5: the note has five WP-04 fields plus keyQuotes (核心英文原文) and other (其他). MAPPING_VERSION 2 = UI-7 mapping.
export const NOTE_FIELDS=['researchQuestion','argumentsAndContent','theoriesAndMethods','contributionsAndInnovations','limitations','keyQuotes','other'];
export const MAPPING_VERSION=2;
const PLAIN_FIELDS=NOTE_FIELDS.slice(0,5);
const blankFields=()=>Object.fromEntries(NOTE_FIELDS.map((key)=>[key,'']));
export const MAX_FILES=500;
export const MAX_FILE_BYTES=1024*1024;
const MAX_FIELD_BYTES=16384;const MAX_NOTE_BYTES=49152;
const V1_HEADINGS=['研究问题','论点与内容','理论与方法','贡献与创新','局限','关键引文'];
const V1_STATUS={'未读':'To Read','在读':'Reading','已读':'Read'};
const JCAS_STATUS={'Not started':'To Read','Skimmed':'Reading','In progress':'Reading','Verified':'Read'};
const JCAS_FIELDS={2:'researchQuestion',3:'argumentsAndContent',6:'argumentsAndContent',4:'theoriesAndMethods',5:'theoriesAndMethods',
 7:'contributionsAndInnovations',10:'contributionsAndInnovations',8:'limitations',11:'limitations'};
const CONSUMED=new Set(['lms_template','title','authors','year','doi','zotero_key','projects','important_in','reading_status','publication','url']);
const META_FIELDS=['authors','year','doi','publication','url'];
const BOTH_SEPARATOR='\n\n---\n\n';

export class ImportError extends Error{constructor(code,status=422){super(code);this.code=code;this.status=status;}}
const fail=(code,status)=>{throw new ImportError(code,status);};
const sha256=(bytes)=>createHash('sha256').update(bytes).digest('hex');
const collapse=(text)=>String(text??'').replace(/\s+/g,' ').trim().toLowerCase();
export const normalizeDoi=(doi)=>String(doi??'').trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,'').toLowerCase();
const empty=(value)=>value===null||value===undefined||value===''||(Array.isArray(value)&&value.length===0);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

// ---------- D1 folder input ----------
export function mapWindowsPath(input){
 const match=/^([A-Za-z]):(?:[\\/](.*))?$/s.exec(input);
 if(!match)return null;
 return '/mnt/'+match[1].toLowerCase()+'/'+(match[2]??'').replaceAll('\\','/');
}
export function resolveSourceFolder(input,dataDirectory){
 if(typeof input!=='string'||!input.trim()||input.length>4096||/[\u0000-\u001f]/.test(input))fail('PATH_INVALID');
 const raw=input.trim();
 if(raw.split(/[\\/]+/).includes('..'))fail('PATH_DOTDOT');
 const mapped=mapWindowsPath(raw)??raw;
 if(!path.posix.isAbsolute(mapped))fail('PATH_RELATIVE');
 let real;
 try{real=fs.realpathSync(mapped);}catch{fail('PATH_NOT_FOUND');}
 if(!fs.statSync(real).isDirectory())fail('PATH_NOT_DIRECTORY');
 let data=path.resolve(dataDirectory);try{data=fs.realpathSync(data);}catch{}
 if(real===data||real.startsWith(data+path.sep))fail('PATH_IN_DATA');
 return real;
}
export function readSourceFolder(folder){
 const entries=fs.readdirSync(folder,{withFileTypes:true}).filter((entry)=>/\.md$/i.test(entry.name))
  .sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
 const files=[];
 for(const [index,entry]of entries.entries()){
  const full=path.join(folder,entry.name);
  const item={fileName:entry.name};
  if(index>=MAX_FILES){files.push({...item,skip:'TOO_MANY_FILES'});continue;}
  let fd;
  try{
   const stat=fs.lstatSync(full);
   if(stat.isSymbolicLink()){files.push({...item,skip:'SYMLINK'});continue;}
   if(!stat.isFile()){files.push({...item,skip:'NOT_A_FILE'});continue;}
   if(stat.size>MAX_FILE_BYTES){files.push({...item,skip:'TOO_LARGE'});continue;}
   fd=fs.openSync(full,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW??0));
   const bytes=fs.readFileSync(fd);
   if(bytes.length>MAX_FILE_BYTES){files.push({...item,skip:'TOO_LARGE'});continue;}
   files.push({...item,bytes});
  }catch{files.push({...item,skip:'UNREADABLE'});}
  finally{if(fd!==undefined)fs.closeSync(fd);}
 }
 return files;
}

// ---------- D3 YAML subset ----------
class LineError extends Error{constructor(line){super('YAML_SUBSET');this.line=line;}}
// A quote only opens a quoted string when it STARTS a token: at the start of the line, after "key:" (with a space),
// or at the start of a flow-array item. A quote inside an unquoted token (O'Brien, Kant's) is a plain character.
function stripComment(text){
 let quote=null;let flow=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  // FIX-1 item 6: inside a single-quoted string a doubled quote is the YAML escape for one quote and does not close the string.
  if(quote){if(c==='\\'&&quote==='"'){i++;continue;}if(c===quote){if(quote==="'"&&text[i+1]==="'"){i++;continue;}quote=null;}continue;}
  let p=i-1;while(p>=0&&/\s/.test(text[p]))p--;
  const before=p<0?'':text[p];
  const tokenStart=p<0||before==='['||(before===','&&flow)||(before===':'&&p<i-1);
  if(tokenStart&&(c==='"'||c==="'"))quote=c;
  else if(tokenStart&&c==='[')flow=true;
  else if(c==='#'&&(i===0||/\s/.test(text[i-1])))return text.slice(0,i);
 }
 return text;
}
function parseQuoted(value,line){
 const q=value[0];let out='';let i=1;
 for(;i<value.length;i++){
  const c=value[i];
  if(q==="'"){if(c==="'"){if(value[i+1]==="'"){out+="'";i++;continue;}break;}out+=c;continue;}
  if(c==='"')break;
  if(c==='\\'){
   const n=value[++i];const simple={'"':'"','\\':'\\','/':'/',n:'\n',t:'\t',r:'\r'};
   if(n in simple){out+=simple[n];continue;}
   if(n==='u'&&/^[0-9a-fA-F]{4}$/.test(value.slice(i+1,i+5))){out+=String.fromCharCode(parseInt(value.slice(i+1,i+5),16));i+=4;continue;}
   throw new LineError(line);
  }
  out+=c;
 }
 if(i!==value.length-1)throw new LineError(line);
 return out;
}
function splitItems(inner,line){
 const items=[];let quote=null;let start=0;
 for(let i=0;i<inner.length;i++){
  const c=inner[i];
  if(quote){if(c==='\\'&&quote==='"'){i++;continue;}if(c===quote){if(quote==="'"&&inner[i+1]==="'"){i++;continue;}quote=null;}continue;}
  if((c==='"'||c==="'")&&!inner.slice(start,i).trim())quote=c;
  else if(c===','){items.push(inner.slice(start,i));start=i+1;}else if(c==='['||c===']')throw new LineError(line);
 }
 if(quote)throw new LineError(line);
 items.push(inner.slice(start));
 return items;
}
function parseScalar(raw,line,inArray=false){
 const value=raw.trim();
 if(value===''){if(inArray)throw new LineError(line);return {kind:'empty',value:null,raw:''};}
 if(value[0]==='"'||value[0]==="'")return {kind:'string',value:parseQuoted(value,line),raw:value};
 if(value[0]==='['){
  if(inArray||!value.endsWith(']'))throw new LineError(line);
  const inner=value.slice(1,-1);
  if(!inner.trim())return {kind:'array',value:[]};
  return {kind:'array',value:splitItems(inner,line).map((item)=>{const parsed=parseScalar(item,line,true);return parsed.kind==='int'?parsed.raw:String(parsed.value);})};
 }
 if(/^-?\d+$/.test(value))return {kind:'int',value:Number(value),raw:value};
 if(/^[{}&*!|>%@`\]-]/.test(value)||/:(\s|$)/.test(value)||value.includes('#')&&/\s#/.test(value))throw new LineError(line);
 return {kind:'string',value,raw:value};
}
export function parseFrontMatter(lines,firstLine=2){
 const data=new Map();
 lines.forEach((text,index)=>{
  const line=firstLine+index;
  const stripped=stripComment(text).replace(/\s+$/,'');
  if(!stripped.trim())return;
  const match=/^([A-Za-z_][A-Za-z0-9_]*):(?:\s(.*))?$|^([A-Za-z_][A-Za-z0-9_]*):$/.exec(stripped);
  if(!match)throw new LineError(line);
  const key=match[1]??match[3];
  if(data.has(key))throw new LineError(line);
  data.set(key,{...parseScalar(match[2]??'',line),line});
 });
 return data;
}

// ---------- D2/D3 file parsing ----------
const clean=(text)=>text.replace(/<!--[\s\S]*?-->/g,'').trim();
function splitSections(body){
 const preamble=[];const sections=[];let fence=null;
 for(const line of body.split('\n')){
  const marker=/^(`{3,}|~{3,})/.exec(line)?.[1];
  if(marker){if(!fence)fence=marker[0];else if(marker[0]===fence)fence=null;}
  if(!fence&&!marker&&/^## (?!#)/.test(line)){sections.push({heading:line.slice(3).trim(),lines:[]});continue;}
  (sections.at(-1)?.lines??preamble).push(line);
 }
 return {preamble,sections};
}
function blockquotes(text){
 const blocks=[];const other=[];let current=null;
 for(const line of text.split('\n')){
  if(/^>/.test(line)){(current??=(blocks.push([]),blocks.at(-1))).push(line);continue;}
  current=null;if(line.trim())other.push(line);
 }
 return {blocks,other:other.join('\n').trim()};
}
function tableRows(text){
 const rows=[];const other=[];
 for(const line of text.split('\n')){
  if(/^\s*\|/.test(line)){
   const cells=line.trim().replace(/^\||\|$/g,'').split(/(?<!\\)\|/).map((cell)=>cell.trim());
   if(cells.every((cell)=>/^:?-{3,}:?$/.test(cell)))continue;
   rows.push(cells);
  }else if(line.trim())other.push(line);
 }
 return {rows,other:other.join('\n').trim()};
}
const part=(heading,body)=>'### '+heading+'\n\n'+body;
function stringValue(entry,code){
 if(!entry||entry.kind==='empty')return '';
 if(entry.kind==='array')throw new ImportError(code);
 return entry.kind==='int'?entry.raw:entry.value;
}
function arrayValue(entry,code){
 if(!entry||entry.kind==='empty')return [];
 if(entry.kind!=='array')throw new ImportError(code);
 return entry.value.map((item)=>item.trim()).filter(Boolean);
}

export function parseFile(fileName,bytes){
 const base={fileName,sha256:sha256(bytes),warnings:[],unmapped:[]};
 if(!isUtf8(bytes))return {...base,outcome:'skip',reason:'INVALID_UTF8'};
 let text=bytes.toString('utf8');
 if(text.charCodeAt(0)===0xfeff)text=text.slice(1);
 text=text.replace(/\r\n/g,'\n');
 const lines=text.split('\n');
 const close=lines[0]==='---'?lines.indexOf('---',1):-1;
 if(close<0)return {...base,outcome:'skip',reason:'NOT_TEMPLATE'};
 const fmLines=lines.slice(1,close);
 if(!fmLines.some((line)=>/^lms_template\s*:/.test(line)))return {...base,outcome:'skip',reason:'NOT_TEMPLATE'};
 let fm;
 try{fm=parseFrontMatter(fmLines);}catch(error){if(error instanceof LineError)return {...base,outcome:'error',reason:'YAML_SUBSET',line:error.line};throw error;}
 const profile=stringValue(fm.get('lms_template'));
 if(!['v1','v1-jcas'].includes(profile))return {...base,outcome:'skip',reason:'NOT_TEMPLATE'};
 const body=lines.slice(close+1).join('\n');
 const parsed={...base,profile};
 try{
  if(profile==='v1'&&!fm.has('title'))return {...parsed,outcome:'ok',kind:'projects',projectList:parseProjectList(body,parsed)};
  const title=stringValue(fm.get('title'),'INVALID_TITLE').trim();
  if(!title||profile==='v1-jcas'&&stringValue(fm.get('note_id'))==='PXX')return {...parsed,outcome:'skip',reason:'TEMPLATE_UNFILLED'};
  const yearEntry=fm.get('year');let year=null;
  if(yearEntry&&yearEntry.kind!=='empty'){
   const raw=yearEntry.kind==='int'?yearEntry.raw:yearEntry.kind==='string'?yearEntry.value.trim():'x';
   if(!/^\d{1,4}$/.test(raw)||Number(raw)<1)throw new ImportError('INVALID_YEAR');year=Number(raw);
  }
  const statusText=stringValue(fm.get('reading_status'),'INVALID_STATUS').trim();
  const table=profile==='v1'?V1_STATUS:JCAS_STATUS;
  if(statusText&&!table[statusText])throw new ImportError('INVALID_STATUS');
  const record={};
  for(const [key,entry]of fm)if(!CONSUMED.has(key)&&entry.kind!=='empty'){
   const value=entry.kind==='array'?entry.value:entry.kind==='int'?entry.raw:entry.value;
   if(!empty(value))record[key]=value;
  }
  const note={...parsed,outcome:'ok',kind:'note',
   meta:{title,authors:arrayValue(fm.get('authors'),'INVALID_AUTHORS'),year,doi:stringValue(fm.get('doi'),'INVALID_DOI').trim(),
    publication:stringValue(fm.get('publication'),'INVALID_PUBLICATION').trim(),url:stringValue(fm.get('url'),'INVALID_URL').trim()},
   zoteroKey:stringValue(fm.get('zotero_key'),'INVALID_ZOTERO_KEY').trim(),
   projects:[...new Set(arrayValue(fm.get('projects'),'INVALID_PROJECTS'))],
   importantIn:[...new Set(arrayValue(fm.get('important_in'),'INVALID_IMPORTANT'))],
   readingStatus:statusText?table[statusText]:null,record,
   fields:Object.fromEntries(NOTE_FIELDS.map((key)=>[key,''])),sources:Object.fromEntries(NOTE_FIELDS.map((key)=>[key,[]])),quotes:[]};
  (profile==='v1'?mapV1:mapJcas)(body,note);
  return note;
 }catch(error){if(error instanceof ImportError)return {...parsed,outcome:'error',reason:error.code};throw error;}
}
function parseProjectList(body,parsed){
 const {preamble,sections}=splitSections(body);
 if(clean(preamble.join('\n')))parsed.unmapped.push({section:'',text:clean(preamble.join('\n'))});
 return sections.map((section)=>{
  let description=clean(section.lines.join('\n'));
  if([...description].length>MAX_DESCRIPTION_CHARS){parsed.warnings.push({code:'DESCRIPTION_TRUNCATED',detail:section.heading});description=[...description].slice(0,MAX_DESCRIPTION_CHARS).join('').trim();}
  return {name:section.heading,description};
 });
}
function addPart(note,key,label,text){
 note.fields[key]=note.fields[key]?note.fields[key]+'\n\n'+text:text;note.sources[key].push(label);
}
// UI-7 D5: content that maps to no field is kept in `other`, each part under its original heading demoted to ###;
// text outside any heading goes under ### 未归类. Missing JCAS sections are only listed (nothing to store).
const UNFILED='未归类';
const keepOther=(note,heading,text)=>addPart(note,'other',heading,part(heading,text));
function mapV1(body,note){
 const {preamble,sections}=splitSections(body);
 if(clean(preamble.join('\n')))keepOther(note,UNFILED,clean(preamble.join('\n')));
 let last=-1;const seen=new Set();
 for(const section of sections){
  const index=V1_HEADINGS.indexOf(section.heading);
  const text=clean(section.lines.join('\n'));
  if(index<0||index<=last||seen.has(index)){
   note.warnings.push({code:index<0?'HEADING_UNKNOWN':'HEADING_ORDER',detail:section.heading});
   if(text)keepOther(note,section.heading,text);
   continue;
  }
  last=index;seen.add(index);
  if(index<5){if(text)addPart(note,NOTE_FIELDS[index],section.heading,text);continue;}
  const {blocks,other}=blockquotes(text);
  const before=note.quotes.length;
  for(const block of blocks){
   const rows=block.map((line)=>line.replace(/^> ?/,''));
   while(rows.length&&!rows.at(-1).trim())rows.pop();
   let location;
   const tail=/^(?:—|--|-)\s*(p\.\s*.+)$/.exec(rows.at(-1)?.trim()??'');
   if(tail){location=tail[1].trim();rows.pop();}
   const quote=rows.join('\n').trim();
   if(!quote||quote==='在这里粘贴原文句子')continue;
   note.quotes.push({text:quote,...(location&&{location}),source:'v1',matched:false});
  }
  // keyQuotes keeps the whole body verbatim (comments stripped); a body that only holds the template placeholder stays empty.
  if(text&&(note.quotes.length>before||other))addPart(note,'keyQuotes',section.heading,text);
 }
}
function mapJcas(body,note){
 const {preamble,sections}=splitSections(body);
 const lead=preamble.filter((line,index,all)=>!(/^# /.test(line)&&all.findIndex((l)=>/^# /.test(l))===index));
 const {blocks,other}=blockquotes(clean(lead.join('\n')));
 const positioning=blocks.find((block)=>block.join('\n').includes('一句话定位'));
 const otherBlocks=blocks.filter((block)=>block!==positioning).map((block)=>block.join('\n'));
 const leftover=[other,...otherBlocks].filter(Boolean).join('\n\n');
 if(leftover)keepOther(note,UNFILED,leftover);
 const parts=Object.fromEntries(PLAIN_FIELDS.map((key)=>[key,[]]));
 if(positioning)parts.researchQuestion.push({order:0,label:'一句话定位',text:positioning.join('\n')});
 const found=new Set();let last=0;
 for(const section of sections){
  const number=Number(/^(\d{1,2})\.\s/.exec(section.heading)?.[1]);
  const text=clean(section.lines.join('\n'));
  if(!(number>=1&&number<=11)||found.has(number)){
   note.warnings.push({code:number>=1&&number<=11?'HEADING_ORDER':'HEADING_UNKNOWN',detail:section.heading});
   if(text)keepOther(note,section.heading,text);continue;
  }
  if(number<last)note.warnings.push({code:'HEADING_ORDER',detail:section.heading});
  found.add(number);last=Math.max(last,number);
  if(number===1){
   const linesOf=text.split('\n');const at=linesOf.findIndex((line)=>line.includes('简要摘要'));
   const {rows}=tableRows(at<0?text:linesOf.slice(0,at).join('\n'));
   const titleCell=rows.find((cells)=>cells[0]==='Title')?.[1]??'';
   if(titleCell&&collapse(titleCell)!==collapse(note.meta.title))note.warnings.push({code:'IDENTITY_MISMATCH'});
   const summary=at<0?'':linesOf.slice(at+1).join('\n').trim();
   if(summary)parts.argumentsAndContent.push({order:0,label:'简要摘要',text:part('简要摘要',summary)});
   continue;
  }
  if(number===9){
   const {rows}=tableRows(text);
   if(text)addPart(note,'keyQuotes',section.heading,part(section.heading,text));
   for(const cells of rows.slice(1)){
    const [quote='',explanation='',argument='',location='']=cells;
    if(!quote||/^[“"]\s*\.\.\.\s*[”"]$/.test(quote))continue;
    note.quotes.push({text:quote,...(explanation&&{explanation}),...(argument&&{argument}),...(location&&{location}),source:'v1-jcas',matched:false});
   }
   continue;
  }
  if(text)parts[JCAS_FIELDS[number]].push({order:number,label:section.heading,text:part(section.heading,text)});
 }
 for(let number=1;number<=11;number++)if(!found.has(number))note.unmapped.push({section:'§'+number,text:'',missing:true});
 for(const key of PLAIN_FIELDS)for(const entry of parts[key].sort((a,b)=>a.order-b.order))addPart(note,key,entry.label,entry.text);
}

// ---------- D4–D7 planning ----------
function identityKey(meta){return meta.doi?'doi:'+normalizeDoi(meta.doi):'ty:'+collapse(meta.title)+'|'+(meta.year??'');}
export function candidatesFor(store,note){
 const papers=store.all('papers');
 const steps=[
  note.zoteroKey&&((paper)=>paper.zoteroKey===note.zoteroKey),
  note.meta.doi&&((paper)=>normalizeDoi(paper.doi)===normalizeDoi(note.meta.doi)),
  (paper)=>collapse(paper.title)===collapse(note.meta.title)&&paper.year===note.meta.year,
 ].filter(Boolean);
 for(const step of steps){const found=papers.filter(step);if(found.length)return found;}
 return [];
}
const statusOrder=['To Read','Reading','Read'];
function noteBytes(fields){return NOTE_FIELDS.some((key)=>Buffer.byteLength(fields[key])>MAX_FIELD_BYTES)||Buffer.byteLength(NOTE_FIELDS.map((key)=>fields[key]).join(''))>MAX_NOTE_BYTES;}
function decide(field,systemValue,fileValue,choices,conflicts,{allowBoth=false,equal=same}={}){
 if(empty(fileValue))return systemValue;
 if(empty(systemValue))return fileValue;
 if(equal(systemValue,fileValue))return systemValue;
 conflicts.push({field,system:systemValue,file:fileValue,options:allowBoth?['system','file','both']:['system','file']});
 const choice=choices?.[field]??'system';
 if(choice==='file')return fileValue;
 if(choice==='both'&&allowBoth)return systemValue+BOTH_SEPARATOR+fileValue;
 return systemValue;
}
function validateMeta(meta,validatePaper){
 try{return validatePaper({title:meta.title,authors:meta.authors,year:meta.year,doi:meta.doi,publication:meta.publication,url:meta.url});}
 catch(error){throw new ImportError(error.code??'INVALID_METADATA');}
}
export function planNote(store,note,{choice,choices,validatePaper,listed=new Map()}){
 const plan={fileName:note.fileName,sha256:note.sha256,kind:'note',profile:note.profile,warnings:[...note.warnings],unmapped:note.unmapped,
  sources:note.sources,quoteCount:note.quotes.length,conflicts:[],candidates:[],projects:[],title:note.meta.title};
 try{
  validateMeta(note.meta,validatePaper);
  const candidates=candidatesFor(store,note);
  plan.candidates=candidates.map((paper)=>({paperId:paper.id,title:paper.title,year:paper.year,doi:paper.doi}));
  let paper=null;
  if(candidates.length===1&&choice===undefined)paper=candidates[0];
  else if(candidates.length>1||choice!==undefined&&candidates.length){
   if(choice===undefined){plan.needsChoice=true;}
   else if(choice!=='new'){paper=candidates.find((item)=>item.id===choice);if(!paper)throw new ImportError('INVALID_CHOICE');}
  }
  plan.paperId=paper?.id??null;
  const importedBefore=paper&&store.get('imports',paper.id);
  // UI-7 D5: a file imported under an older mapping is re-planned (normal D6 rules), so the new fields can fill.
  if(importedBefore?.sources.some((source)=>source.sha256===note.sha256&&(source.mappingVersion??1)>=MAPPING_VERSION)){plan.status='unchanged';return plan;}
  // Projects (D5)
  const projects=store.all('projects');
  for(const name of note.projects){
   if(!checkProjectName(name).ok)throw new ImportError('PROJECT_NAME_INVALID');
   const matches=projects.filter((project)=>project.name===name);
   if(matches.length>1)throw new ImportError('PROJECT_AMBIGUOUS');
   const project=matches[0];
   if(project?.archived)plan.warnings.push({code:'ARCHIVED_PROJECT',detail:name});
   plan.projects.push({name,isNew:!project,projectId:project?.id??null,archived:Boolean(project?.archived),important:false,description:listed.get(name)??''});
  }
  for(const name of note.importantIn){
   const entry=plan.projects.find((item)=>item.name===name);
   if(!entry){plan.warnings.push({code:'IMPORTANT_NOT_IN_PROJECTS',detail:name});continue;}
   entry.important=true;
  }
  if(!paper&&!plan.projects.length&&!plan.needsChoice)throw new ImportError('NO_PROJECT');
  // Fields and metadata (D6)
  const changes={paper:null,note:null,associations:[],record:{},quotes:[]};
  const priorNote=paper&&store.get('notes',paper.id);
  const systemFields={...blankFields(),...(priorNote?.fields??{})};
  const fields={};
  for(const key of NOTE_FIELDS)fields[key]=decide(key,systemFields[key],note.fields[key],choices,plan.conflicts,{allowBoth:true});
  if(noteBytes(fields))throw new ImportError('NOTE_TOO_LARGE');
  if(!same(fields,systemFields))changes.note=fields;
  if(paper){
   const next={...paper};
   next.readingStatus=decide('readingStatus',paper.readingStatus,note.readingStatus,choices,plan.conflicts);
   for(const key of META_FIELDS)next[key]=decide(key,paper[key],note.meta[key],choices,plan.conflicts,key==='doi'?{equal:(a,b)=>normalizeDoi(a)===normalizeDoi(b)}:{});
   if(!paper.zoteroKey&&note.zoteroKey)next.zoteroKey=note.zoteroKey;
   if(!same(next,paper))changes.paper=next;
  }else{
   const values=validateMeta(note.meta,validatePaper);
   changes.paper={...values,readingStatus:note.readingStatus??'To Read',zoteroKey:note.zoteroKey||null};
  }
  for(const entry of plan.projects){
   const association=entry.projectId&&store.get('projects',entry.projectId).associations[paper?.id];
   if(!association||entry.important&&!association.important)changes.associations.push(entry);
  }
  const record=importedBefore?.record??{};
  for(const [key,value]of Object.entries(note.record)){
   const merged=decide('record.'+key,record[key],value,choices,plan.conflicts);
   if(!same(merged,record[key]))changes.record[key]=merged;
  }
  const known=new Set((importedBefore?.quotes??[]).map((quote)=>quote.text));
  for(const quote of note.quotes)if(!known.has(quote.text)){known.add(quote.text);changes.quotes.push(quote);}
  plan.changes=changes;
  const dirty=changes.paper||changes.note||changes.associations.length||Object.keys(changes.record).length||changes.quotes.length;
  plan.status=paper?(dirty||plan.conflicts.length?'update':'unchanged'):'new';
  if(plan.needsChoice)plan.status=candidates.length?'update':'new';
  return plan;
 }catch(error){if(error instanceof ImportError){plan.status='error';plan.reason=error.code;return plan;}throw error;}
}
// Amendment 2 item 6: a project list creates only the projects that a selected, valid note of the same run references.
// `referenced` is the set of those names; every other new listed project is `unused` and is not created.
export function planProjects(store,parsed,{referenced=new Set()}={}){
 const projects=store.all('projects');
 const rows=parsed.projectList.map((entry)=>{
  const valid=checkProjectName(entry.name).ok;const matches=projects.filter((project)=>project.name===entry.name);
  const isNew=matches.length===0;
  return {...entry,valid,isNew,ambiguous:matches.length>1,unused:isNew&&!referenced.has(entry.name)};
 });
 const plan={fileName:parsed.fileName,sha256:parsed.sha256,kind:'projects',profile:parsed.profile,warnings:[...parsed.warnings],unmapped:parsed.unmapped,
  projects:rows.map(({name,isNew,unused})=>({name,isNew,unused}))};
 if(rows.some((row)=>!row.valid))return {...plan,status:'error',reason:'PROJECT_NAME_INVALID'};
 if(rows.some((row)=>row.ambiguous))return {...plan,status:'error',reason:'PROJECT_AMBIGUOUS'};
 if(new Set(rows.map((row)=>row.name)).size!==rows.length)return {...plan,status:'error',reason:'PROJECT_DUPLICATE'};
 const create=rows.filter((row)=>row.isNew&&!row.unused);
 return {...plan,status:create.length?'new':'unchanged',create};
}
const WRITES=['new','update'];
function referencedProjects(plans,selections){
 const names=new Set();
 for(const plan of plans)if(plan.kind==='note'&&WRITES.includes(plan.status)&&(!selections||selections.has(plan.fileName)))for(const project of plan.projects)names.add(project.name);
 return names;
}
function planAll(store,files,selections,validatePaper){
 const parsed=files.map((file)=>file.skip?{fileName:file.fileName,outcome:'skip',reason:file.skip,warnings:[],unmapped:[]}:parseFile(file.fileName,file.bytes));
 const listed=new Map();
 for(const item of parsed)if(item.outcome==='ok'&&item.kind==='projects')for(const entry of item.projectList)if(!listed.has(entry.name))listed.set(entry.name,entry.description);
 const seen=new Map();
 const plans=parsed.map((item)=>{
  if(item.outcome!=='ok')return {fileName:item.fileName,sha256:item.sha256??null,status:item.outcome==='skip'?'skip':'error',reason:item.reason,
   ...(item.line&&{line:item.line}),warnings:item.warnings,unmapped:item.unmapped,profile:item.profile??null};
  if(item.kind==='projects')return {fileName:item.fileName,kind:'projects',pending:true,parsed:item};
  const selection=selections?.get(item.fileName);
  const plan=planNote(store,item,{choice:selection?.paper,choices:selection?.conflicts,validatePaper,listed});
  plan.parsed=item;
  if(plan.status!=='error'&&(!selections||selections.has(item.fileName))){
   const key=plan.paperId??(plan.needsChoice?null:'new:'+identityKey(item.meta));
   if(key&&seen.has(key))return {...plan,status:'error',reason:'DUPLICATE_PAPER',duplicateOf:seen.get(key)};
   if(key)seen.set(key,item.fileName);
  }
  return plan;
 });
 const referenced=referencedProjects(plans,selections);
 return plans.map((plan)=>plan.pending?{...planProjects(store,plan.parsed,{referenced}),parsed:plan.parsed}:plan);
}
const publicPlan=({parsed,changes,...plan})=>plan;
export function summarize(plans){
 const counts={new:0,update:0,unchanged:0,skip:0,error:0};
 for(const plan of plans)counts[plan.status]++;
 return counts;
}
export function previewImport(store,folderInput,{validatePaper}){
 const folder=resolveSourceFolder(folderInput,store.directory);
 const plans=planAll(store,readSourceFolder(folder),null,validatePaper);
 return {files:plans.map(publicPlan),counts:summarize(plans),readOnly:store.readOnly};
}

// ---------- D7/D8 apply ----------
const ident=()=>randomUUID().replaceAll('-','');
// Amendment 2 item 3: "both" exists for note fields only; any other choice value is invalid. Checked before anything is read or written.
export function validateConflictChoices(requested){
 for(const entry of requested)for(const [field,choice]of Object.entries(entry.conflicts??{})){
  if(!['system','file','both'].includes(choice)||choice==='both'&&!NOTE_FIELDS.includes(field))fail('INVALID_CONFLICT_CHOICE',400);
 }
}
export function applyImport(store,folderInput,requested,{validatePaper,now=()=>new Date().toISOString()}){
 if(store.readOnly)fail('READ_ONLY',503);
 validateConflictChoices(requested);
 const folder=resolveSourceFolder(folderInput,store.directory);
 const selections=new Map(requested.map((entry)=>[entry.fileName,entry]));
 if(selections.size!==requested.length)fail('DUPLICATE_SELECTION',400);
 const files=readSourceFolder(folder);
 const plans=planAll(store,files,selections,validatePaper);
 const byName=new Map(plans.map((plan)=>[plan.fileName,plan]));
 const changed=[];const work=[];
 const referenced=referencedProjects(plans,selections);
 for(const entry of requested){
  const plan=byName.get(entry.fileName);
  if(!plan||plan.sha256!==entry.sha256){changed.push(entry.fileName);continue;}
  if(plan.status==='skip')continue;
  if(plan.status==='error')fail('SELECTED_ERRORS');
  if(plan.needsChoice)fail('CHOICE_REQUIRED');
  work.push(entry);
 }
 const result={done:[],failed:null,notDone:[],changed,counts:{new:0,update:0,unchanged:0}};
 let backedUp=false;
 // Project lists first so that notes in the same run see their descriptions and created projects.
 work.sort((a,b)=>(byName.get(a.fileName).kind==='projects'?0:1)-(byName.get(b.fileName).kind==='projects'?0:1));
 const listed=new Map();
 for(const plan of plans)if(plan.kind==='projects')for(const entry of plan.parsed.projectList)if(!listed.has(entry.name))listed.set(entry.name,entry.description);
 const touched=new Set();
 for(const [index,entry]of work.entries()){
  const fileName=entry.fileName;
  let current=byName.get(fileName);
  try{
   if(current.kind==='note'){
    current=planNote(store,current.parsed,{choice:entry.paper,choices:entry.conflicts,validatePaper,listed});
    if(current.status==='error')throw new ImportError(current.reason);
    if(current.paperId&&touched.has(current.paperId))throw new ImportError('DUPLICATE_PAPER');
   }else current=planProjects(store,current.parsed,{referenced});
   if(current.status==='error')throw new ImportError(current.reason);
  }catch(error){
   if(!(error instanceof ImportError))throw error;
   result.failed={fileName,code:error.code,write:false};result.notDone=work.slice(index+1).map((item)=>item.fileName);break;
  }
  if(current.status==='unchanged'){const paperId=current.paperId??null;result.done.push({fileName,status:'unchanged',paperId,projectId:paperId&&store.all('projects').find((project)=>project.associations[paperId])?.id||null});result.counts.unchanged++;continue;}
  try{
   if(!backedUp){store.backup();backedUp=true;}
   if(current.kind==='projects'){
    for(const row of current.create)createProject(store,row.name,listed.get(row.name)??'',now);
    result.done.push({fileName,status:'new',paperId:null});result.counts.new++;continue;
   }
   const paperId=writeNote(store,current,{now,listed});
   touched.add(paperId);
   result.done.push({fileName,status:current.status,paperId,projectId:store.all('projects').find((project)=>project.associations[paperId])?.id??null});result.counts[current.status]++;
  }catch(error){
   result.failed={fileName,code:error.code??'WRITE_FAILED',write:true};result.notDone=work.slice(index+1).map((item)=>item.fileName);break;
  }
 }
 return result;
}
function createProject(store,name,description,now){
 const normalized=normalizeProjectDescription(description);
 const at=now();
 return store.commit('projects',{id:'project_imp_'+ident(),name,description:normalized.ok?normalized.value:'',archived:false,createdAt:at,updatedAt:at,associations:{}},null);
}
function writeNote(store,plan,{now,listed}){
 const {changes}=plan;
 const projectIds=new Map();
 for(const entry of plan.projects){
  if(entry.isNew){const existing=store.all('projects').find((project)=>project.name===entry.name);
   projectIds.set(entry.name,(existing??createProject(store,entry.name,listed.get(entry.name)??entry.description,now)).id);}
  else projectIds.set(entry.name,entry.projectId);
 }
 let paperId=plan.paperId;
 if(!paperId){
  paperId=localKeyFor(store);
  store.commit('papers',{id:paperId,...changes.paper},null);
 }else if(changes.paper){const prior=store.get('papers',paperId);store.commit('papers',{...changes.paper,id:paperId},prior.revision);}
 if(changes.note){const prior=store.get('notes',paperId);store.commit('notes',{id:paperId,fields:changes.note},prior?.revision??null);}
 for(const entry of changes.associations){
  const project=store.get('projects',projectIds.get(entry.name));const at=now();
  const association=project.associations[paperId];
  if(!association)project.associations[paperId]={important:entry.important,addedAt:at,importantMarkedAt:entry.important?at:null,revision:'rev_'+ident()};
  else if(entry.important&&!association.important)Object.assign(association,{important:true,importantMarkedAt:at,revision:'rev_'+ident()});
  project.updatedAt=at;
  store.commit('projects',project,project.revision);
 }
 const prior=store.get('imports',paperId);
 // UI-7 D5: re-importing the same file under a newer mapping replaces its source entry (quotes are already de-duplicated by text in planNote).
 const entry={fileName:plan.fileName,sha256:plan.sha256,profile:plan.profile,importedAt:now(),mappingVersion:MAPPING_VERSION};
 const next={id:paperId,paperId,sources:[...(prior?.sources??[]).filter((source)=>source.sha256!==plan.sha256),entry],
  record:{...(prior?.record??{}),...changes.record},quotes:[...(prior?.quotes??[]),...changes.quotes]};
 store.commit('imports',next,prior?.revision??null);
 return paperId;
}
function localKeyFor(store){
 const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
 for(;;){
  const key='L'+[...createHash('sha256').update(randomUUID()).digest()].slice(0,7).map((byte)=>chars[byte%32]).join('');
  if(!store.get('papers',key))return key;
 }
}
export function importInfo(store,paperId){
 const entry=store.get('imports',paperId);
 if(!entry)return {exists:false};
 return {exists:true,record:entry.record,quotes:entry.quotes,sources:entry.sources.map(({fileName,importedAt,profile})=>({fileName,importedAt,profile}))};
}
