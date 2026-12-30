import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {typographyProblem,DEFAULT_TYPOGRAPHY} from '../../ui-04-projects-home/web/note-typography.mjs';

export class StoreError extends Error {
  constructor(code) { super(code); this.code=code; }
}
export function stableJson(value) {
  const sort=(item)=>Array.isArray(item)?item.map(sort):item&&typeof item==='object'?
    Object.fromEntries(Object.keys(item).sort().map((key)=>[key,sort(item[key])])):item;
  return JSON.stringify(sort(value),null,2)+'\n';
}
// FIX-1 item 2: with {cleanup:true} a failure before the rename removes the temp file, so a failed write leaves nothing behind.
export function atomicWrite(file,value,step=()=>{},{cleanup=false}={}) {
  const temp=path.join(path.dirname(file),'.'+path.basename(file)+'.'+randomUUID()+'.tmp');
  const fd=fs.openSync(temp,'wx',0o600);
  try {
    try { fs.writeFileSync(fd,stableJson(value));step('write');fs.fsyncSync(fd);step('fsync'); }
    finally { fs.closeSync(fd); }
    fs.renameSync(temp,file);
  } catch(error) {
    if(cleanup){try{fs.unlinkSync(temp);}catch{/* already gone */}}
    throw error;
  }
  step('rename');
  let directory;
  try { directory=fs.openSync(path.dirname(file),'r');fs.fsyncSync(directory); }
  catch(error) { if(!['EINVAL','ENOTSUP','EISDIR','EPERM'].includes(error.code))throw error; }
  finally { if(directory!==undefined)fs.closeSync(directory); }
  step('directory-fsync');
}
const kinds=['projects','papers','notes'];
// P-IMP D8: additive kind; a missing imports/ directory is valid.
const optionalKinds=['imports'];
const allKinds=[...kinds,...optionalKinds];
const text=(value)=>typeof value==='string';
const closedKeys=(value,required,optional=[])=>value&&typeof value==='object'&&!Array.isArray(value)&&
  required.every((key)=>key in value)&&Object.keys(value).every((key)=>required.includes(key)||optional.includes(key));
function validImport(record){
  // UI-7 D5: a source may record the mapping version it was imported with (absent = 1).
  return closedKeys(record,['id','paperId','sources','record','quotes'],['revision'])&&record.paperId===record.id&&
    Array.isArray(record.sources)&&record.sources.length>0&&record.sources.every((source)=>closedKeys(source,['fileName','sha256','profile','importedAt'],['mappingVersion'])&&
      text(source.fileName)&&/^[0-9a-f]{64}$/.test(source.sha256)&&['v1','v1-jcas'].includes(source.profile)&&text(source.importedAt)&&
      (source.mappingVersion===undefined||Number.isInteger(source.mappingVersion)&&source.mappingVersion>=1&&source.mappingVersion<=1000))&&
    record.record&&typeof record.record==='object'&&!Array.isArray(record.record)&&
    Object.entries(record.record).every(([key,value])=>/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)&&(text(value)||Array.isArray(value)&&value.every(text)))&&
    Array.isArray(record.quotes)&&record.quotes.every((quote)=>closedKeys(quote,['text','source','matched'],['explanation','argument','location'])&&
      text(quote.text)&&['v1','v1-jcas'].includes(quote.source)&&quote.matched===false&&
      ['explanation','argument','location'].every((key)=>quote[key]===undefined||text(quote[key])));
}
const identifier=/^[A-Za-z0-9_-]{1,128}$/;
// UI-8 Amendment 2 T3: settings/typography.json = {schemaVersion:1, settings:{closed typography schema}}. Invalid or missing -> defaults, a note in `check`.
export const TYPOGRAPHY_FILE='settings/typography.json';
const validTypographyFile=(file)=>closedKeys(file,['schemaVersion','settings'])&&file.schemaVersion===1&&typographyProblem(file.settings)===null;
function validRecord(kind,record){
  if(kind==='imports')return validImport(record);
  if(kind==='projects')return typeof record.name==='string'&&record.name.trim()&&typeof record.description==='string'&&
    typeof record.archived==='boolean'&&typeof record.createdAt==='string'&&typeof record.updatedAt==='string'&&
    record.associations&&typeof record.associations==='object'&&!Array.isArray(record.associations)&&
    Object.entries(record.associations).every(([key,a])=>identifier.test(key)&&a&&typeof a.important==='boolean'&&
      typeof a.revision==='string'&&typeof a.addedAt==='string'&&(a.importantMarkedAt===null||typeof a.importantMarkedAt==='string'));
  if(kind==='papers')return /^L[A-Z2-7]{7}$/.test(record.id)&&typeof record.title==='string'&&record.title.trim()&&
    Array.isArray(record.authors)&&record.authors.every((name)=>typeof name==='string')&&
    ['To Read','Reading','Read'].includes(record.readingStatus)&&['doi','url','publication'].every((key)=>typeof record[key]==='string')&&
    (record.year===null||Number.isInteger(record.year)&&record.year>0&&record.year<10000);
  // UI-7 D4: five required keys plus the optional keyQuotes and other; an absent optional key means empty; nothing else is valid.
  const keys=['researchQuestion','argumentsAndContent','theoriesAndMethods','contributionsAndInnovations','limitations'];
  const optional=['keyQuotes','other'];
  return record.fields&&typeof record.fields==='object'&&!Array.isArray(record.fields)&&keys.every((key)=>typeof record.fields[key]==='string')&&
    Object.keys(record.fields).every((key)=>keys.includes(key)||optional.includes(key))&&optional.every((key)=>record.fields[key]===undefined||typeof record.fields[key]==='string');
}
export function checkDataDir(input) {
  const absolute=path.resolve(input);
  let ancestor=absolute;
  while(!fs.existsSync(ancestor))ancestor=path.dirname(ancestor);
  const real=fs.realpathSync(ancestor);
  const resolved=path.join(real,path.relative(ancestor,absolute));
  try { execFileSync('git',['-C',real,'rev-parse','--show-toplevel'],{stdio:'ignore'});throw new StoreError('DATA_DIR_IN_REPOSITORY'); }
  catch(error){if(error instanceof StoreError)throw error;if(error.status!==128)throw new StoreError('GIT_LOCATION_UNVERIFIED');}
  return resolved;
}
function readObject(file) {
  const stat=fs.lstatSync(file);
  if(!stat.isFile()||stat.isSymbolicLink()||stat.size>10*1024*1024)throw new StoreError('INVALID_FILE');
  return JSON.parse(fs.readFileSync(file,'utf8'));
}
export function inspectData(input) {
  const directory=checkDataDir(input);
  const issues=[];const ignored=[];
  const data={projects:{},papers:{},notes:{},imports:{}};
  const settings={typography:null};const softNotes=[];
  if(!fs.existsSync(directory))return {directory,data,issues:['MISSING_DATA_DIRECTORY'],ignored,manifest:null,settings,softNotes};
  let manifest=null;
  try { manifest=readObject(path.join(directory,'manifest.json'));if(manifest.schemaVersion!==1||
    typeof manifest.createdAt!=='string'||!Number.isFinite(Date.parse(manifest.createdAt))||typeof manifest.appVersion!=='string')throw new Error(); }
  catch {issues.push('INVALID_MANIFEST');}
  for(const name of fs.readdirSync(directory))if(name.endsWith('.tmp'))ignored.push(name);
  // T3: the typography file is optional; anything wrong with it is a non-fatal note (defaults are used), never an issue
  const settingsFolder=path.join(directory,'settings');
  if(fs.existsSync(settingsFolder)){
    try{
      const folderStat=fs.lstatSync(settingsFolder);
      if(!folderStat.isDirectory()||folderStat.isSymbolicLink())throw new Error();
      for(const name of fs.readdirSync(settingsFolder).sort())if(name.endsWith('.tmp'))ignored.push('settings/'+name);
      const file=path.join(settingsFolder,'typography.json');
      if(fs.existsSync(file)){
        const parsed=readObject(file);
        if(!validTypographyFile(parsed))throw new Error();
        settings.typography=parsed.settings;
      }
    }catch{softNotes.push('INVALID_TYPOGRAPHY_SETTINGS');}
  }
  for(const kind of allKinds) {
    const folder=path.join(directory,kind);
    if(!fs.existsSync(folder)){if(kinds.includes(kind))issues.push('MISSING_'+kind.toUpperCase());continue;}
    if(!fs.lstatSync(folder).isDirectory()||fs.lstatSync(folder).isSymbolicLink()){issues.push('INVALID_'+kind.toUpperCase());continue;}
    for(const name of fs.readdirSync(folder).sort()){
      if(name.endsWith('.tmp')){ignored.push(kind+'/'+name);continue;}
      try{
        if(!name.endsWith('.json'))throw new Error();
        const record=readObject(path.join(folder,name));
        if(!identifier.test(record.id)||name!==record.id+'.json'||typeof record.revision!=='string'||!validRecord(kind,record))throw new Error();
        data[kind][record.id]=record;
      }catch{issues.push('INVALID_'+kind.toUpperCase()+'_FILE');}
    }
  }
  for(const project of Object.values(data.projects))for(const key of Object.keys(project.associations)){
    if(!data.papers[key])issues.push('MISSING_LINKED_PAPER');
  }
  for(const key of Object.keys(data.notes))if(!data.papers[key])issues.push('MISSING_NOTE_PAPER');
  for(const key of Object.keys(data.imports))if(!data.papers[key])issues.push('MISSING_IMPORT_PAPER');
  for(const key of Object.keys(data.papers))if(!Object.values(data.projects).some((project)=>project.associations[key]))issues.push('UNLINKED_PAPER_RECOVERY_REQUIRED');
  return {directory,data,manifest,issues,ignored,settings,softNotes};
}
export function openStore(input,{takeover=()=>false,step=()=>{},log=()=>{}}={}) {
  const directory=checkDataDir(input);
  fs.mkdirSync(directory,{recursive:true});
  const lock=path.join(directory,'instance.lock');
  const token=randomUUID();
  function acquire(){
    try {const fd=fs.openSync(lock,'wx',0o600);try{fs.writeFileSync(fd,stableJson({pid:process.pid,startedAt:new Date().toISOString(),token}));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
    catch(error){
      if(error.code!=='EEXIST')throw error;
      let prior;
      try{prior=readObject(lock);}catch{throw new StoreError('INVALID_LOCK');}
      let live=true;
      try{process.kill(prior.pid,0);}catch(error){if(error.code==='ESRCH')live=false;else throw new StoreError('LOCK_UNVERIFIED');}
      if(live)throw new StoreError('已有一个实例在运行');
      if(!takeover({pid:prior.pid,startedAt:prior.startedAt}))throw new StoreError('STALE_LOCK_CONSENT_REQUIRED');
      fs.unlinkSync(lock);acquire();
    }
  }
  acquire();
  let owned=true;
  const release=()=>{if(owned){if(readObject(lock).token!==token)throw new StoreError('LOCK_OWNERSHIP_CHANGED');fs.unlinkSync(lock);owned=false;}};
  try{
    const fresh=!fs.existsSync(path.join(directory,'manifest.json'))&&
      fs.readdirSync(directory).every((name)=>name==='instance.lock');
    let report=fresh?{directory,data:{projects:{},papers:{},notes:{},imports:{}},manifest:null,issues:[],ignored:[],settings:{typography:null},softNotes:[]}:inspectData(directory);
    for(const name of ['backups','export']){
      const location=path.join(directory,name);
      if(fs.existsSync(location)&&(!fs.lstatSync(location).isDirectory()||fs.lstatSync(location).isSymbolicLink()))throw new StoreError('INVALID_SUPPORT_DIRECTORY');
      fs.mkdirSync(location,{recursive:true});
    }
    function backup(){
      const stamp=new Date().toISOString().replaceAll(':','-')+'_'+randomUUID();
      const target=path.join(directory,'backups',stamp);
      fs.mkdirSync(target);
      for(const name of fs.readdirSync(directory)){
        if(['backups','instance.lock'].includes(name))continue;
        fs.cpSync(path.join(directory,name),path.join(target,name),{recursive:true,dereference:false});
      }
      const copies=fs.readdirSync(path.join(directory,'backups')).sort();
      for(const name of copies.slice(0,-10)){
        const candidate=path.join(directory,'backups',name);
        if(!/^\d{4}-\d{2}-\d{2}T/.test(name)||fs.lstatSync(candidate).isSymbolicLink())throw new StoreError('UNRECOGNIZED_BACKUP');
        fs.rmSync(candidate,{recursive:true});
      }
      return stamp;
    }
    backup();
    if(fresh){
      for(const kind of kinds)fs.mkdirSync(path.join(directory,kind));
      atomicWrite(path.join(directory,'manifest.json'),{schemaVersion:1,createdAt:new Date().toISOString(),appVersion:'R1-LOCAL-v1'},step);
      report=inspectData(directory);
    }
    let readOnly=report.issues.length>0;
    function commit(kind,record,expected) {
      if(readOnly)throw new StoreError('READ_ONLY');
      if(!allKinds.includes(kind)||!identifier.test(record.id)||!validRecord(kind,record))throw new StoreError('INVALID_ENTITY');
      if(kind==='imports'&&!report.data.papers[record.id])throw new StoreError('INVALID_ENTITY');
      const prior=report.data[kind][record.id];
      if((prior?.revision??null)!==expected)throw new StoreError('STALE_REVISION');
      const next={...structuredClone(record),revision:'rev_'+randomUUID().replaceAll('-','')};
      try {if(optionalKinds.includes(kind))fs.mkdirSync(path.join(directory,kind),{recursive:true});atomicWrite(path.join(directory,kind,record.id+'.json'),next,step);}
      catch(error){readOnly=true;report.issues.push('WRITE_FAILED');throw error;}
      report.data[kind][next.id]=next;
      log({id:next.id,count:Object.keys(report.data[kind]).length});
      return structuredClone(next);
    }
    function setTypography(settings){
      if(readOnly)throw new StoreError('READ_ONLY');
      if(typographyProblem(settings)!==null)throw new StoreError('INVALID_SETTINGS');
      // FIX-1 item 2: a cosmetic setting must not take the notes store down. A failure affects this request only: the store stays
      // writable, nothing else changes, and the temp file is removed (the old file, if any, is untouched until the rename).
      try{
        fs.mkdirSync(path.join(directory,'settings'),{recursive:true});
        atomicWrite(path.join(directory,TYPOGRAPHY_FILE),{schemaVersion:1,settings:structuredClone(settings)},step,{cleanup:true});
      }catch{throw new StoreError('SETTINGS_WRITE_FAILED');}
      report.settings.typography=structuredClone(settings);
      report.softNotes=report.softNotes.filter((note)=>note!=='INVALID_TYPOGRAPHY_SETTINGS');
      return structuredClone(settings);
    }
    return {
      directory,issues:report.issues,ignored:report.ignored,get readOnly(){return readOnly;},
      all(kind){return structuredClone(Object.values(report.data[kind]));},
      get(kind,id){return structuredClone(report.data[kind][id]??null);},
      commit,backup,setTypography,
      typography(){return structuredClone(report.settings.typography??DEFAULT_TYPOGRAPHY);},
      get typographyStored(){return report.settings.typography!==null;},
      get softNotes(){return [...report.softNotes];},
      export(){if(readOnly)throw new StoreError('READ_ONLY');const bundle={schemaVersion:1,manifest:report.manifest,...structuredClone(report.data),...(report.settings.typography?{settings:{typography:structuredClone(report.settings.typography)}}:{})};const name='bundle_'+randomUUID()+'.json';atomicWrite(path.join(directory,'export',name),bundle,step);return name;},
      close:release,
    };
  }catch(error){release();throw error;}
}
