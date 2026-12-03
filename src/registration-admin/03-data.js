 async function rpc(name,args){const {data:d,error}=await db.rpc(name,args);if(error)throw error;return d}
 const cfg=()=>data?.settings||{};
 const session=()=>(data?.sessions||[]).find(s=>s.match_date===date()&&s.group_id===cfg().group_id&&s.environment===cfg().environment);
 const entriesOf=s=>s?.roster?.entries||[];
 const playersOf=(s,t)=>entriesOf(s).filter(e=>e.team===t).sort((a,b)=>a.slot-b.slot);
 const presetOf=s=>s?.preset_teams||[];
 const checkedTeams=()=>[...document.querySelectorAll('.team-switch:checked')].map(x=>x.dataset.teamSlug);
 const importer=window.TK7RosterImportUI.create({el,getSession:session,refresh:()=>load(true),rpc,canManage,errText,message:text=>say(text),setBusy:value=>{mutating=value;refreshOverview.invalidate()},afterSave:(id,result)=>{const current=(data?.sessions||[]).find(row=>row.id===id);if(current){current.roster=result.roster;current.revision=result.revision;}lastSig='';render();}});

 const refreshOverview=createTK7OverviewLoader(
  ()=>rpc('tk7_admin_overview'),
  next=>{
   connection.hidden=true;
   if(!canManage()||JSON.stringify(data)===JSON.stringify(next))return;
   data=next;render();
  },
  error=>{
   connectionMessage.textContent=/failed to fetch|networkerror|load failed/i.test(errText(error))
    ?'เชื่อมต่อระบบลงชื่อไม่ได้ กรุณาลองใหม่'
    :'โหลดข้อมูลลงชื่อไม่สำเร็จ: '+errText(error);
   connection.hidden=false;
  }
 );
 async function load(fresh=false){
  if(!canManage()){card.style.display='none';return;}
  card.style.display='';
  if(mutating&&!fresh)return;
  const result=await refreshOverview(fresh);
  if(result!==false&&data&&!mutating&&canManage()&&setupVisible()&&!setupDefaultResolved){
   setupDefaultResolved=true;
   const next=tk7NearestOpenRegistration(data.sessions||[],cfg());
   if(next)selectDefaultSetupDate(next);
  }
  return result;
 }
 function removeDeletedSession(deleted){
  refreshOverview.invalidate();
  data={...data,sessions:(data?.sessions||[]).filter(row=>row.id!==deleted.id)};
  lastSig='';pulledFor='';
  if(date()===deleted.match_date){
   const c=cfg();const remaining=data.sessions.filter(row=>row.group_id===c.group_id&&row.environment===c.environment).sort((a,b)=>a.match_date.localeCompare(b.match_date));
   const today=new Date(Date.now()+7*3600e3).toISOString().slice(0,10);
   const next=remaining.find(row=>row.match_date>=today)||remaining[remaining.length-1];
   const input=$('match-date');
   if(input){input.value=next?.match_date||'';input.dispatchEvent(new Event('change',{bubbles:true}));}
  }
  render();
 }

