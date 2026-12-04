/* Load optional tactical tools once, using the same release key as this loader. */
globalThis.TK7LineupTools=(()=>{
 const source=new URL(document.currentScript?.src||'js/lineup-loader.js',location.href),flights=new Map();
 function asset(file,name){
  if(globalThis[name])return Promise.resolve(globalThis[name]);
  if(flights.has(file))return flights.get(file);
  const url=new URL(file,source);url.search=source.search;
  let script;
  const request=new Promise((resolve,reject)=>{
   script=document.createElement('script');script.src=url.href;script.async=true;
   const finish=error=>{clearTimeout(timer);script.onload=script.onerror=null;if(error){script.remove();reject(error);}else resolve(globalThis[name]);};
   const timer=setTimeout(()=>finish(Error('โหลดเครื่องมือใช้เวลานาน กรุณาลองอีกครั้ง')),15000);
   script.onload=()=>finish(globalThis[name]?null:Error('โหลดเครื่องมือไม่สำเร็จ กรุณาลองอีกครั้ง'));
   script.onerror=()=>finish(Error('โหลดเครื่องมือไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง'));
   document.head.append(script);
  });
  const shared=request.catch(error=>{flights.delete(file);throw error;});flights.set(file,shared);return shared;
 }
 const tactics=()=>asset('lineup-path.js','TK7Path').then(()=>asset('lineup-tactics.js','TK7Tactics'));
 const media=()=>asset('lineup-media.js','TK7LineupMedia');
 const video=()=>Promise.all([tactics(),media()]).then(()=>asset('lineup-video.js','TK7LineupVideo'));
 function hasPending(){try{const scope=globalThis.TK7GetShareScope?.(),cached=JSON.parse(sessionStorage.getItem('tk7.pending-video-share')||'null');return !!(scope?.user&&cached?.scope?.user===scope.user&&cached.scope.venue===scope.venue&&cached.expires>Date.now()&&cached.message?.type==='video');}catch{return false;}}
 return{tactics,media,video,hasPending};
})();
