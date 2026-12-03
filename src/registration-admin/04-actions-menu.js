 // หลายวันเปิดรับ: ปุ่มสลับวัน
 function renderDateTabs(){
  const c=cfg();dateTabs.replaceChildren();dateTabs.hidden=false;
  const list=(data?.sessions||[]).filter(x=>x.group_id===c.group_id&&x.environment===c.environment&&(x.is_open||x.match_date===date()));
  if(date()&&!list.some(x=>x.match_date===date()))list.push({match_date:date(),is_open:false,draft:true});
  list.sort((a,b)=>a.match_date.localeCompare(b.match_date));
  for(const x of list){const on=x.match_date===date();
   dateTabs.append(el('button',{type:'button',class:'tk7l-dtab'+(on?' on':''),'aria-pressed':String(on),
    onclick:()=>{const i=$('match-date');if(!i||on)return;i.value=x.match_date;i.dispatchEvent(new Event('change',{bubbles:true}))}},
    el('b',{text:thai(x.match_date)}),el('small',{class:x.is_open?'is-open':'',text:x.draft?'ยังไม่เปิด':x.is_open?'เปิดรับลงทะเบียน':'ปิดลงทะเบียน'})));
  }
 }

 // ---------- render ----------
 function render(){
  const s=session();const c=cfg();
  actions.replaceChildren();
  const share=actionButton('share','แชร์ลงทะเบียน',{class:'tk7l-share',disabled:!s?.is_open,onclick:openCardShare});
  main.replaceChildren(...actionLabel('unlock','เปิดลงทะเบียน'));
  main.disabled=!c.group_id||!date()||!!s?.is_open;
  main.onclick=()=>act(main,async()=>{
   if(!s){
    const sid=await rpc('tk7_admin_open_session',{p_date:date(),p_time_per_match:minutes(),p_start_time:startTime(),p_open:true});
    await rpc('tk7_admin_set_preset',{p_session:sid,p_teams:checkedTeams()});await logWeb(sid,'open','เปิดรับลงชื่อ');
    return 'เปิดลงทะเบียนแล้ว';
   }
   await rpc('tk7_admin_set_open',{p_session:s.id,p_open:true});
   await logWeb(s.id,'reopen','เปิดรับลงชื่ออีกครั้ง');
   return 'เปิดลงทะเบียนแล้ว';
  });
  const closeRegistration=actionButton('lock','ปิดลงทะเบียน',{class:'tk7l-main tk7l-close',disabled:!s?.is_open});
  closeRegistration.onclick=()=>act(closeRegistration,async()=>{
   await rpc('tk7_admin_set_open',{p_session:s.id,p_open:false});
   await logWeb(s.id,'close','ปิดรับลงชื่อ');
   return 'ปิดลงทะเบียนแล้ว';
  });
  const del=actionButton('trash','ลบวันลงทะเบียน',{class:'tk7l-danger',disabled:!s});
  del.onclick=()=>{
   if(!s||!confirm('ลบวันลงทะเบียน '+thai(date())+' ?\nรายชื่อและประวัติของวันนี้จะถูกลบและกู้คืนไม่ได้'))return;
   act(del,async()=>{await rpc('tk7_admin_delete_session',{p_session:s.id});removeDeletedSession(s);return 'ลบวันลงทะเบียนแล้ว'});
  };
  const summary=actionButton('list','ส่งสรุป (กลุ่มใหญ่)',{class:'tk7l-summary-all',disabled:!s,onclick:()=>openRosterSummary('all')});
  const teamSummary=actionButton('shirt','ส่งสรุป (กลุ่มย่อย)',{class:'tk7l-summary-team',disabled:!s,onclick:()=>openRosterSummary('team')});
  const importButton=actionButton('import','นำเข้าจาก LINE',{class:'tk7l-import',disabled:!s||!s.is_open,onclick:importer.open});
  // Keep registration management separate from outgoing sharing actions.
  const management=el('div',{class:'tk7l-actions-group'},main,closeRegistration,del);
  const sharing=el('div',{class:'tk7l-actions-group'},share,summary,teamSummary,importButton);
  actions.append(
   el('section',{class:'tk7l-action-section'},management),
   el('section',{class:'tk7l-action-section'},sharing)
  );
  globalThis.TK7SpeedDial?.mount(management,'เปิด–ปิดลงทะเบียน');
  globalThis.TK7SpeedDial?.mount(sharing,'แชร์และนำเข้า');
  renderDateTabs();renderTeams(s);renderLog(s);pullFormFrom(s);
 }

