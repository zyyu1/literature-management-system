// UX-CLICK (D10): a whole card or row opens its target; inner controls keep their own action.
export const INNER_CONTROLS=['A','BUTTON','INPUT','SELECT','TEXTAREA','SUMMARY','DETAILS','LABEL','OPTION','DIALOG'];
export function isInnerControl(target,container){
 for(let node=target;node&&node!==container;node=node.parentElement){
  if(INNER_CONTROLS.includes(node.tagName)||node.getAttribute?.('role')==='button')return true;
 }
 return false;
}
const selectingText=()=>typeof getSelection==='function'&&String(getSelection()??'').length>0;
export function makeOpenable(element,{href,name,navigate=(url)=>location.assign(url)}){
 element.tabIndex=0;
 element.dataset.openable='true';
 element.setAttribute('aria-label',name);
 element.addEventListener('click',(event)=>{
  if(event.defaultPrevented||(event.button??0)!==0||isInnerControl(event.target,element)||selectingText())return;
  navigate(href);
 });
 element.addEventListener('keydown',(event)=>{
  if(event.key!=='Enter'||event.target!==element)return;
  event.preventDefault();
  navigate(href);
 });
 return element;
}
