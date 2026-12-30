#!/usr/bin/env node
import {createInterface} from 'node:readline/promises';
import {startLocal} from '../src/start.mjs';
import {openStore,inspectData} from '../src/store.mjs';
const args=process.argv.slice(2);
const command=args.shift();
const at=args.indexOf('--data');
const directory=at>=0?args[at+1]:'/mnt/e/learning/lms-data';
const takeover=()=>false;
try {
  if(!['start','backup','export','check'].includes(command)||!directory)throw new Error('USAGE: lms start|backup|export|check [--data path]');
  if(command==='check'){
    const report=inspectData(directory);
    console.log(JSON.stringify({issues:report.issues,ignoredTemporaryCount:report.ignored.length,counts:Object.fromEntries(Object.entries(report.data).map(([key,rows])=>[key,Object.keys(rows).length]))}));
    // FIX-1 item 3: soft notes (for example the typography file) follow the issues, one line each; they never change the exit code.
    for(const note of report.softNotes)console.log('SOFT_NOTE '+note);
    process.exitCode=report.issues.length?1:0;
  }else if(command==='start'){
    let app;
    try {app=await startLocal(directory,{takeover});}
    catch(error){
      if(error.code!=='STALE_LOCK_CONSENT_REQUIRED'||!process.stdin.isTTY)throw error;
      const input=createInterface({input:process.stdin,output:process.stderr});
      const answer=await input.question('陈旧锁。确认接管？输入 YES：');input.close();
      if(answer!=='YES')throw error;
      app=await startLocal(directory,{takeover:()=>true});
    }
    console.log(app.origin+'/');
    let stopping=false;
    const stop=async()=>{if(stopping)return;stopping=true;await app.close();};
    process.once('SIGINT',()=>void stop());process.once('SIGTERM',()=>void stop());
  }else{
    const store=openStore(directory);
    try {console.log(JSON.stringify({file:command==='backup'?store.backup():store.export()}));}finally{store.close();}
  }
}catch(error){console.error(error.code??'LMS_FAILED');process.exitCode=1;}
