import {randomBytes,randomUUID} from 'node:crypto';
import {listenLoopback,readBytes} from '../../ui-02-sandbox/support/http-server.mjs';
import {COOKIE_NAME,OP_ID_RE} from '../../wp-01-synthetic-auth-api/src/policy.mjs';
import {buildResearchNoteMarkdown} from '../../wp-04-research-notes-r1/src/export.mjs';
import {NOTE_KEYS} from '../../wp-04-research-notes-r1/src/fixtures.mjs';
import {parseStrictJson} from '../../wp-03-guarded-r1-writes/src/strict-json.mjs';
import {isUtf8} from 'node:buffer';
import {checkProjectName,normalizeProjectDescription,parseIfMatch,ROUTE_FIELDS} from '../../wp-03-guarded-r1-writes/src/contract.mjs';
import {applyImport,importInfo,previewImport,NOTE_FIELDS as IMPORT_NOTE_FIELDS} from './import.mjs';
import {typographyProblem} from '../../ui-04-projects-home/web/note-typography.mjs';
import {cleanInputValue} from '../../ui-04-projects-home/web/local-ui.mjs';

const id=()=>randomUUID().replaceAll('-','');
const fail=(code,status=422)=>{throw Object.assign(new Error(code),{status,code});};
const states=['To Read','Reading','Read'];
const LOCAL_KEY_RE=/^L[A-Z2-7]{7}$/;
// UI-7 D4: the local note has two optional keys beyond the five WP-04 fields (absent = empty).
const NOTE_OPTIONAL=['keyQuotes','other'];
const NOTE_EXTRA_HEADINGS={keyQuotes:'Key Original Quotations',other:'Other'};
// WP-04 builds the five-field Markdown byte-for-byte; the optional fields are appended as further sections only when they hold text.
function localNoteMarkdown(paper,fields){
 let out=buildResearchNoteMarkdown({title:paper.title,creators:paper.authors,year:paper.year,doi:paper.doi,fields});
 for(const key of NOTE_OPTIONAL)if(typeof fields[key]==='string'&&fields[key])out+='\n## '+NOTE_EXTRA_HEADINGS[key]+'\n\n'+fields[key]+'\n';
 return out;
}
const schemas={
 projectCreate:ROUTE_FIELDS.create,
 projectPatch:ROUTE_FIELDS.project,
 paperCreate:['operationId','modelRunId','scope','action','title','authors','year','doi','publication','url'],
 paperPatch:['operationId','modelRunId','scope','action','title','authors','year','doi','publication','url'],
 note:['operationId','modelRunId','scope','fields'],
 reading:ROUTE_FIELDS.readingStatus,
 important:ROUTE_FIELDS.important,
 importPreview:['operationId','modelRunId','folder'],
 importApply:['operationId','modelRunId','folder','files'],
 typography:['operationId','modelRunId','settings'],
};
const IMPORT_BODY_LIMIT=1024*1024;
const CONFLICT_FIELD_RE=new RegExp('^(?:'+[...IMPORT_NOTE_FIELDS,'readingStatus','authors','year','doi','publication','url'].join('|')+'|record\\.[A-Za-z_][A-Za-z0-9_]*)$');
function importSelections(files){
 if(!Array.isArray(files)||files.length>500)fail('INVALID_FILES',400);
 for(const entry of files){
  if(!entry||typeof entry!=='object'||Array.isArray(entry)||Object.keys(entry).some((key)=>!['fileName','sha256','paper','conflicts'].includes(key)))fail('UNKNOWN_FIELD',400);
  if(typeof entry.fileName!=='string'||!entry.fileName||entry.fileName.length>1024||typeof entry.sha256!=='string'||!/^[0-9a-f]{64}$/.test(entry.sha256))fail('INVALID_FILES',400);
  if(entry.paper!==undefined&&entry.paper!=='new'&&!LOCAL_KEY_RE.test(entry.paper))fail('INVALID_FILES',400);
  if(entry.conflicts!==undefined){
   if(!entry.conflicts||typeof entry.conflicts!=='object'||Array.isArray(entry.conflicts))fail('INVALID_FILES',400);
   for(const field of Object.keys(entry.conflicts))if(!CONFLICT_FIELD_RE.test(field))fail('INVALID_FILES',400);
  }
 }
 return files;
}
function closedIntent(body,allowed){
 if(typeof body.operationId!=='string'||!OP_ID_RE.test(body.operationId))fail('INVALID_OPERATION_ID',400);
 if(Object.keys(body).some((key)=>!allowed.includes(key)))fail('UNKNOWN_FIELD',400);
}
function requireLocalTuple(parts){
 if(parts[1]!=='local'||parts[2]!=='local'||!LOCAL_KEY_RE.test(parts[3]||''))fail('NOT_AVAILABLE',403);
}
export function validatePaper(input){
 if(typeof input.title!=='string'||!input.title.trim()||input.title.length>2000)fail('TITLE_REQUIRED');
 if(!Array.isArray(input.authors)||!input.authors.every((name)=>typeof name==='string'&&name.length<500))fail('INVALID_AUTHORS');
 if(!(input.year===null||Number.isInteger(input.year)&&input.year>0&&input.year<10000))fail('INVALID_YEAR');
 for(const key of ['doi','publication','url'])if(typeof input[key]!=='string'||input[key].length>4000)fail('INVALID_'+key.toUpperCase());
 if(input.url){let url;try{url=new URL(input.url);}catch{fail('INVALID_URL');}if(!['http:','https:'].includes(url.protocol))fail('INVALID_URL');}
 return {title:input.title.trim(),authors:input.authors,year:input.year,doi:input.doi,publication:input.publication,url:input.url};
}
// FIX-1 item 5: the UI-7 Amendment 1 item 2 clean-up (trim; strip one wrapping pair that encloses the whole value) also runs on the server for
// title, DOI, publication, url and each author, so a caller that is not the page gets the same result. Only strings are cleaned; any other
// type is left for validatePaper to refuse. Authors that are empty after the clean-up are dropped, as the page does.
export function cleanPaperInput(input){
 const text=(value)=>typeof value==='string'?cleanInputValue(value):value;
 const authors=Array.isArray(input.authors)?input.authors.map(text).filter((name)=>name!==''):input.authors;
 return {...input,title:text(input.title),doi:text(input.doi),publication:text(input.publication),url:text(input.url),authors};
}
export function localKey(){
 const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
 return 'L'+[...randomBytes(7)].map((byte)=>chars[byte%32]).join('');
}
export async function createLocalApi(store,{log=()=>{}}={}){
 const runId='run_'+id();const credentials={cookieValue:id(),csrfToken:id()};
 const tuple=(paper)=>({libraryType:'local',libraryId:'local',itemKey:paper.id});
 const projectView=(project)=>{
  const linked=Object.keys(project.associations).map((key)=>store.get('papers',key)).filter(Boolean);
  return {...project,paperCount:linked.length,importantCount:Object.values(project.associations).filter((a)=>a.important).length,
    statusCounts:{toRead:linked.filter((p)=>p.readingStatus==='To Read').length,reading:linked.filter((p)=>p.readingStatus==='Reading').length,read:linked.filter((p)=>p.readingStatus==='Read').length}};
 };
 const paperRow=(paper,association)=>({...paper,...tuple(paper),creators:paper.authors,noteState:store.get('notes',paper.id)?'PRESENT':'EMPTY',
  important:association.important,importantRevision:association.revision,readingStatusRevision:paper.revision,addedAt:association.addedAt,importantMarkedAt:association.importantMarkedAt});
 const revision=(request,current)=>{
  const parsed=parseIfMatch(request.headers['if-match']);
  if(parsed.kind==='missing')fail('PRECONDITION_REQUIRED',428);
  if(parsed.kind!=='tag')fail('INVALID_PRECONDITION',400);
  if(parsed.tag!=='"'+current.revision+'"')fail('STALE_REVISION',412);
 };
 let origin;
 const listener=await listenLoopback('127.0.0.1',0,async(request,response)=>{
  const send=(status,body,type='application/json; charset=utf-8')=>{
   const bytes=typeof body==='string'?body:JSON.stringify(body);
   response.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'});response.end(bytes);
  };
  try{
   if(request.headers.host!==new URL(origin).host)fail('HOST_REQUIRED',421);
   if(request.headers.cookie!==COOKIE_NAME+'='+credentials.cookieValue)fail('NOT_AVAILABLE',403);
   const url=new URL(request.url,origin);
   const parts=url.pathname.split('/').filter(Boolean).slice(2);
   const write=request.method!=='GET';
   if(write&&(request.headers['x-csrf-token']!==credentials.csrfToken||request.headers['sec-fetch-site']!=='same-origin'))fail('NOT_AVAILABLE',403);
   let body;
   const importRoute=parts[0]==='local-import'&&parts.length===2;
   if(write){
    if(store.readOnly&&!(importRoute&&parts[1]==='preview'))fail('READ_ONLY',503);
    const raw=await readBytes(request,importRoute?IMPORT_BODY_LIMIT:65536);if(raw===null)fail('BODY_TOO_LARGE',413);
    try{if(!isUtf8(raw))throw new Error();body=parseStrictJson(raw.toString('utf8'));if(!body||Array.isArray(body)||typeof body!=='object')throw new Error();}catch{fail('INVALID_JSON',400);}
    if(body.modelRunId!==runId)fail('STALE_MODEL_RUN',409);
   }
   const ack=(resource,status=200)=>send(status,{outcome:'CONFIRMED',durable:true,saved:true,runId,resource,revision:resource.revision,note:resource});
   if(parts[0]==='local-info'&&request.method==='GET')return send(200,{local:true,path:store.directory,readOnly:store.readOnly,reasons:store.issues,ignoredTemporaryCount:store.ignored.length});
   // UI-8 Amendment 2 T3: typography settings. Closed schema; an unknown key or an out-of-range value is a 400 and nothing is written.
   if(parts[0]==='local-settings'&&parts[1]==='typography'&&parts.length===2){
    if(request.method==='GET')return send(200,{runId,settings:store.typography(),stored:store.typographyStored});
    if(request.method==='PUT'){
     closedIntent(body,schemas.typography);
     const problem=typographyProblem(body.settings);
     if(problem)fail(problem,400);
     // FIX-1 item 2: a failed write is this request's 500; the store stays writable.
     let settings;
     try{settings=store.setTypography(body.settings);}catch(error){if(error.code==='SETTINGS_WRITE_FAILED')fail('SETTINGS_WRITE_FAILED',500);throw error;}
     return send(200,{outcome:'CONFIRMED',durable:true,saved:true,runId,settings,stored:true});
    }
   }
   if(parts[0]==='local-export'&&request.method==='POST')return send(200,{file:store.export()});
   if(importRoute&&request.method==='POST'&&['preview','apply'].includes(parts[1])){
    closedIntent(body,parts[1]==='apply'?schemas.importApply:schemas.importPreview);
    if(typeof body.folder!=='string')fail('PATH_INVALID');
    if(parts[1]==='preview'){
     const result=previewImport(store,body.folder,{validatePaper});
     log({event:'import-preview',files:result.files.length,...result.counts});
     return send(200,{runId,...result});
    }
    const result=applyImport(store,body.folder,importSelections(body.files),{validatePaper});
    log({event:'import-apply',done:result.done.length,changed:result.changed.length,failed:result.failed?1:0,notDone:result.notDone.length});
    return send(result.failed?.write?503:200,{runId,outcome:result.failed?'STOPPED':'CONFIRMED',readOnly:store.readOnly,...result});
   }
   if(parts[0]==='projects'&&parts.length===1){
    if(request.method==='GET'){
     const state=url.searchParams.get('state')??'active';
     const projects=store.all('projects').filter((p)=>state==='all'||p.archived===(state==='archived')).map(projectView);
     return send(200,{runId,projects,storage:'LOCAL_JSON'});
    }
    if(request.method==='POST'){
     closedIntent(body,schemas.projectCreate);
     if(request.headers['if-none-match']!=='*'||store.get('projects',body.projectId))fail('EXISTS',412);
     if(body.scope!=='PROJECT'||body.action!=='CREATE')fail('INVALID_INTENT');
     const description=normalizeProjectDescription(body.description??'');
     if(typeof body.projectId!=='string'||!/^project_[A-Za-z0-9_-]{1,120}$/.test(body.projectId)||!checkProjectName(body.name).ok||!description.ok)fail('INVALID_PROJECT');
     const now=new Date().toISOString();
     return ack({kind:'project',...store.commit('projects',{id:body.projectId,name:body.name,description:description.value,archived:false,createdAt:now,updatedAt:now,associations:{}},null)},201);
    }
   }
   if(parts[0]==='projects'){
    const project=store.get('projects',parts[1]);if(!project)fail('NOT_AVAILABLE',403);
    if(parts.length===2&&request.method==='PATCH'){
     closedIntent(body,schemas.projectPatch);
     revision(request,project);
     if(body.scope!=='PROJECT')fail('INVALID_SCOPE');
     if(body.action==='SET_DETAILS'||body.action==='RENAME'){
      if(body.name!==undefined){if(!checkProjectName(body.name).ok)fail('INVALID_NAME');project.name=body.name;}
      if(body.action==='RENAME'&&body.name===undefined)fail('INVALID_NAME');
      if(body.description!==undefined){const normalized=normalizeProjectDescription(body.description);if(!normalized.ok)fail('INVALID_DESCRIPTION');project.description=normalized.value;}
     }
     else if(body.action==='ARCHIVE')project.archived=true;else if(body.action==='RESTORE')project.archived=false;else fail('INVALID_ACTION');
     project.updatedAt=new Date().toISOString();
     return ack({kind:'project',...store.commit('projects',project,project.revision)});
    }
    if(parts[2]==='papers'&&parts.length===3&&request.method==='GET'){
     return send(200,{runId,project:projectView(project),archived:project.archived,papers:Object.entries(project.associations).map(([key,a])=>{const p=store.get('papers',key);return p&&paperRow(p,a);}).filter(Boolean)});
    }
    if(parts[2]==='papers'&&parts.length===3&&request.method==='POST'){
     closedIntent(body,schemas.paperCreate);
     if(project.archived)fail('PROJECT_ARCHIVED',409);
     if(body.action!=='CREATE_PAPER')fail('INVALID_ACTION');
     const values=validatePaper(cleanPaperInput(body));const duplicate=store.all('papers').some((p)=>(values.doi&&p.doi.toLowerCase()===values.doi.toLowerCase())||(p.title===values.title&&p.year===values.year));
     const paper=store.commit('papers',{id:localKey(),...values,readingStatus:'To Read',zoteroKey:null},null);
     const now=new Date().toISOString();project.associations[paper.id]={important:false,addedAt:now,importantMarkedAt:null,revision:'rev_'+id()};project.updatedAt=now;
     try{store.commit('projects',project,project.revision);}catch{fail('ASSOCIATION_WRITE_FAILED',503);}
     return send(201,{outcome:'CONFIRMED',runId,resource:paperRow(paper,project.associations[paper.id]),duplicateWarning:duplicate});
    }
    if(parts[2]==='papers'&&parts.length===7&&parts[6]==='important'&&request.method==='PATCH'){
     if(parts[3]!=='local'||parts[4]!=='local'||!LOCAL_KEY_RE.test(parts[5]||'')||!project.associations[parts[5]])fail('NOT_AVAILABLE',403);
     closedIntent(body,schemas.important);
     if(body.scope!=='PROJECT_ASSOCIATION'||body.action!=='SET_IMPORTANT')fail('INVALID_INTENT');
     const key=parts[5];const association=project.associations[key];if(!association)fail('NOT_AVAILABLE',403);
     revision(request,association);if(typeof body.value!=='boolean')fail('INVALID_VALUE');
     if(project.archived)fail('PROJECT_ARCHIVED',409);
     const now=new Date().toISOString();Object.assign(association,{important:body.value,importantMarkedAt:body.value?now:null,revision:'rev_'+id()});project.updatedAt=now;
     store.commit('projects',project,project.revision);
     return ack({kind:'association',projectId:project.id,paper:{libraryType:'local',libraryId:'local',itemKey:key},...association});
    }
   }
   if(parts[0]==='papers'&&parts.length>=4){
    requireLocalTuple(parts);
    const paper=store.get('papers',parts[3]);if(!paper)fail('NOT_AVAILABLE',403);
    if(parts[4]==='import-info'&&parts.length===5&&request.method==='GET')return send(200,{runId,...importInfo(store,paper.id)});
    if(parts[4]==='research-note'){
     const note=store.get('notes',paper.id);
     if(parts[5]==='export'&&request.method==='GET'){if(!note)fail('NO_SAVED_NOTE',409);return send(200,localNoteMarkdown(paper,note.fields),'text/markdown; charset=utf-8');}
     if(request.method==='GET')return send(200,{runId,exists:!!note,...(note&&{fields:note.fields,revision:note.revision})});
     if(request.method==='PUT'){
      closedIntent(body,schemas.note);
      if(body.scope!=='GLOBAL_PAPER')fail('INVALID_SCOPE');
      if(note)revision(request,note);else if(request.headers['if-none-match']!=='*')fail('PRECONDITION_REQUIRED',428);
      if(!body.fields||typeof body.fields!=='object'||Array.isArray(body.fields))fail('INVALID_FIELDS');
      if(Object.keys(body.fields).some((key)=>!NOTE_KEYS.includes(key)&&!NOTE_OPTIONAL.includes(key)))fail('UNKNOWN_FIELD',400);
      if(!NOTE_KEYS.every((key)=>typeof body.fields[key]==='string')||NOTE_OPTIONAL.some((key)=>body.fields[key]!==undefined&&typeof body.fields[key]!=='string'))fail('INVALID_FIELDS');
      // UI-7 A223 item 3: an omitted optional key keeps its stored value; only an explicit "" clears it. Limits apply to the merged result.
      const fields={...body.fields};
      for(const key of NOTE_OPTIONAL)if(fields[key]===undefined&&typeof note?.fields?.[key]==='string')fields[key]=note.fields[key];
      const noteKeys=[...NOTE_KEYS,...NOTE_OPTIONAL.filter((key)=>fields[key]!==undefined)];
      if(noteKeys.some((key)=>Buffer.byteLength(fields[key])>16384)||Buffer.byteLength(noteKeys.map((key)=>fields[key]).join(''))>49152)fail('NOTE_TOO_LARGE');
      const saved=store.commit('notes',{id:paper.id,fields},note?.revision??null);
      return ack(saved,note?200:201);
     }
    }
    if(request.method==='PATCH'){
     closedIntent(body,parts[4]==='reading-status'?schemas.reading:schemas.paperPatch);
     revision(request,paper);
     if(parts[4]==='reading-status'){if(body.scope!=='GLOBAL_PAPER'||body.action!=='SET_READING_STATUS')fail('INVALID_INTENT');if(!states.includes(body.value))fail('INVALID_STATUS');paper.readingStatus=body.value;}
     else if(parts.length===4&&body.action==='SET_PAPER_DETAILS')Object.assign(paper,validatePaper(cleanPaperInput(body)));
     else fail('NO_ROUTE',404);
     const updated=store.commit('papers',paper,paper.revision);
     if(parts[4]==='reading-status')for(const project of store.all('projects')){
       if(project.associations[paper.id]){
         project.updatedAt=new Date(Math.max(Date.now(),Date.parse(project.updatedAt)+1)).toISOString();
         store.commit('projects',project,project.revision);
       }
     }
     return ack({kind:'paper',...updated,...tuple(updated),creators:updated.authors});
    }
   }
   fail('NO_ROUTE',404);
  }catch(error){send(error.status??(error.code==='STALE_REVISION'?412:503),{error:{code:error.code??'PERSISTENCE_FAILED'}});}
 });
 origin='http://127.0.0.1:'+listener.address.port;
 return {address:()=>listener.address,close:listener.close,control:{tokenFor:()=>credentials},origin};
}
