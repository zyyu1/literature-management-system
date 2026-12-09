// P-IMP D7: pure preview/apply state, shared by the import page and Node tests.
export const STATUS_KEYS={new:'statusNew',update:'statusUpdate',unchanged:'statusUnchanged',skip:'statusSkip',error:'statusError'};
const selectable=(file)=>['new','update','error'].includes(file.status);

export function initialSelection(files){
 const selection=new Map();
 for(const file of files){
  if(!selectable(file))continue;
  // Conflicts always start at 保留系统 (D6). Error rows start deselected (Amendment 2, UX-1): they stay visible with their reason.
  selection.set(file.fileName,{selected:file.status!=='error',paper:file.needsChoice?undefined:null,
   conflicts:Object.fromEntries((file.conflicts??[]).map((conflict)=>[conflict.field,'system']))});
 }
 return selection;
}
export function applyState(files,selection,readOnly){
 if(readOnly)return {allowed:false,reason:'blockedReadOnly'};
 const chosen=files.filter((file)=>selection.get(file.fileName)?.selected);
 if(!chosen.length)return {allowed:false,reason:'blockedNothing'};
 if(chosen.some((file)=>file.status==='error'))return {allowed:false,reason:'blockedErrors'};
 if(chosen.some((file)=>file.needsChoice&&!selection.get(file.fileName).paper))return {allowed:false,reason:'blockedChoice'};
 return {allowed:true,reason:null};
}
export function applyFiles(files,selection){
 return files.filter((file)=>['new','update'].includes(file.status)&&selection.get(file.fileName)?.selected).map((file)=>{
  const entry=selection.get(file.fileName);
  return {fileName:file.fileName,sha256:file.sha256,...(entry.paper&&{paper:entry.paper}),
   ...(Object.keys(entry.conflicts).length&&{conflicts:{...entry.conflicts}})};
 });
}
// Amendment 2 UX-2: listed new projects that no selected, valid note references are not created.
export function unusedProjectNames(files,selection){
 const used=new Set();
 for(const file of files)if(file.kind==='note'&&['new','update'].includes(file.status)&&selection.get(file.fileName)?.selected)for(const project of file.projects??[])used.add(project.name);
 const unused=new Set();
 for(const file of files)if(file.kind==='projects')for(const project of file.projects)if(project.isNew&&!used.has(project.name))unused.add(project.name);
 return unused;
}
export function fieldLabel(strings,field){
 return field.startsWith('record.')?strings.recordField(field.slice(7)):strings.fieldNames[field]??field;
}
export function displayValue(strings,value,field){
 if(field==='readingStatus'&&strings.readingStatusNames?.[value])return strings.readingStatusNames[value];
 if(value===null||value===undefined||value===''||Array.isArray(value)&&!value.length)return strings.emptyValue;
 return Array.isArray(value)?value.join('\n'):String(value);
}
