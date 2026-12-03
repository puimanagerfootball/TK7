 const logWeb=(sid,action,detail)=>rpc('tk7_admin_log',{p_session:sid,p_action:action,p_detail:detail}).catch(()=>{});
 function logItem(r){
  const t=new Date(r.created_at);
  return el('li',{},el('time',{text:t.toLocaleDateString('th-TH',{day:'numeric',month:'short'})+' '+t.toLocaleTimeString('th-TH',{hour:'2-digit',minute:'2-digit'})}),
   el('span',{},el('span',{class:'who',text:r.actor_name||'-'}),el('span',{class:'src'+(r.source==='web'?' web':''),text:r.source==='web'?'ผู้ดูแล':'LINE Login'})),
   el('span',{class:'what',text:r.detail||r.action}));
 }
 function renderLog(s){
  const open=logBox.open;logBox.replaceChildren();
  const rows=s?.log||[];logBox.hidden=false;
  logBox.append(el('summary',{},el('span',{class:'tk7l-log-heading'},globalThis.TK7Icons?.node('clock'),el('span',{text:'ประวัติการแก้ไข'}))));
  if(!rows.length){logBox.append(el('p',{class:'tk7l-hint',style:'margin-top:8px',text:'ยังไม่มีประวัติ'}));logBox.open=open;return}
  const ul=el('ul',{class:'tk7l-loglist'});
  for(const r of rows)ul.append(logItem(r));
  logBox.append(ul);
  const more=el('button',{type:'button',class:'tk7l-more',text:'ดูทั้งหมด'});
  more.onclick=async()=>{more.disabled=true;more.textContent='กำลังโหลด…';
   try{const all=await rpc('tk7_admin_session_log',{p_session:s.id});ul.replaceChildren(...(all||[]).map(logItem));more.remove();logBox.querySelector('summary').textContent='ประวัติทั้งหมด ('+(all||[]).length+' รายการ)'}
   catch(e){more.disabled=false;more.textContent='ดูทั้งหมด';say(errText(e),true)}};
  logBox.append(more);logBox.open=open;
 }

