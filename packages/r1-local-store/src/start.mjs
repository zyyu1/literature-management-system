import {createLocalApi} from './api.mjs';
import {openStore} from './store.mjs';
import {createProjectsGateway} from '../../ui-04-projects-home/src/gateway.mjs';
import {createGuardedR1Server} from '../../wp-03-guarded-r1-writes/src/server.mjs';
import {createResearchNoteServer} from '../../wp-04-research-notes-r1/src/server.mjs';
export async function startLocal(directory,options={}) {
 const store=openStore(directory,options);
 let api,gateway;
 try{
  api=await createLocalApi(store,{log:options.log});
  const projects=createGuardedR1Server({localAdapter:()=>api});
  const notes=createResearchNoteServer({localAdapter:()=>api});
  gateway=await createProjectsGateway({projectServer:projects,noteServer:notes,localMode:true,appOrigin:'http://local.invalid'});
  return {origin:gateway.origin,store,async close(){await gateway.close();await api.close();store.close();}};
 }catch(error){await gateway?.close();await api?.close();store.close();throw error;}
}
