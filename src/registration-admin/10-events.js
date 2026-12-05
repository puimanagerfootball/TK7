 async function act(btn,fn){
  btn.disabled=true;mutating=true;refreshOverview.invalidate();say('กำลังบันทึก…');
  try{const msg=await fn();const refreshed=await load(true);if(refreshed!==false)say(msg)}
  catch(e){say(errText(e),true);btn.disabled=false}
  finally{mutating=false;if(btn===main)btn.disabled=!cfg().group_id||!date()||!!session()?.is_open;else if(btn.isConnected)btn.disabled=false;}
 }

 // events
 window.TK7Admin.isBusy=()=>mutating||teamBusy||applying;
 document.addEventListener('tk7:venue-changing',()=>{
  refreshOverview.invalidate();clearTimeout(syncTimer);clearTimeout(presetTimer);
  data=null;lastSig='';pulledFor='';setupDefaultResolved=false;
 });
 document.addEventListener('tk7:venue-changed',()=>load(true));
 $('match-date')?.addEventListener('change',()=>{
  clearTimeout(syncTimer);clearTimeout(presetTimer);pulledFor='';lastSig='';
  if(data)render();else load();
 });
 document.addEventListener('tk7:setup-date-ready',event=>{
  if(event.detail?.date!==date())return;
  pulledFor='';lastSig='';if(data)render();
 });
 $('time-per-match')?.addEventListener('input',pushFormSoon);
 $('time-per-match')?.addEventListener('change',pushFormSoon);
 $('start-time')?.addEventListener('change',pushFormSoon);
 document.querySelectorAll('#page-setup .num-stepper-btn').forEach(b=>b.addEventListener('click',()=>setTimeout(pushFormSoon,0)));
 // สวิตช์สี → เปิดทีมไว้ล่วงหน้าใน LINE
 document.addEventListener('change',e=>{
  if(applying||!e.target?.classList?.contains('team-switch'))return;
  const sw=e.target;const s=session();if(!s)return;
  if(!sw.checked&&playersOf(s,sw.dataset.teamSlug).length){say('สี'+COLORS[sw.dataset.teamSlug]+' มีคนลงอยู่ — ยังแสดงในหน้าลงชื่อจนกว่าจะย้ายคนออก')}
  clearTimeout(presetTimer);
  const presetDate=date(),presetTeams=[...checkedTeams()];
  presetTimer=setTimeout(async()=>{
   if(!canManage()||session()?.id!==s.id||date()!==presetDate)return;
   try{await rpc('tk7_admin_set_preset',{p_session:s.id,p_teams:presetTeams});await load(true);say('อัปเดตสีในหน้าลงชื่อแล้ว')}catch(err){say(errText(err),true)}
  },700);
 },true);
 new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting))load()}).observe(card);
 const setupVisible=()=>!!$('page-setup')?.offsetParent;
 setInterval(()=>{if(!document.hidden&&setupVisible()&&!document.activeElement?.closest?.('#page-setup input,#page-setup select,#page-setup textarea'))load()},20000);
 document.querySelectorAll('.nav-btn').forEach(b=>b.addEventListener('click',()=>setTimeout(()=>setupVisible()&&load(),200)));
 db.auth.onAuthStateChange?.(()=>setTimeout(()=>{if(!canManage()){card.style.display='none';return;}if(!document.hidden&&setupVisible())load()},1200));
