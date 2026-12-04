 // ป็อปอัพทีม: รายชื่อ (ชื่อละบรรทัด) + เปลี่ยนสีทั้งทีม
 async function openRosterSummary(mode='all'){
  if(!canManage())return;
  const chosen=session();if(!chosen)return;
  if(window.TK7NativeRosterShare?.request({
   mode,getSnapshot:()=>session(),isCurrent:()=>canManage()&&session()?.id===chosen.id&&!mutating,
   teams:ORDER.filter(t=>(chosen.preset_teams||[]).includes(t)||(chosen.roster?.entries||[]).some(e=>e.team===t)).map(slug=>({slug,label:COLORS[slug]})),
   onSent:()=>say('ส่งสรุปรายชื่อแล้ว'),onError:error=>say(errText(error),true)
  }))return;
  say('LINE ยังไม่พร้อม กรุณาลองอีกครั้ง',true);
 }
 let teamBusy=false,teamTrigger=null,teamBackdrop=null,activeJoinSlug=null;
 const modal=el('div',{class:'tk7l-modal',role:'dialog','aria-modal':'true',hidden:true});
 window.TK7Backdrop.install(modal,e=>e.target===modal||e.target.classList?.contains('tk7l-join-dim'),closeTeam);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.hidden)closeTeam()});
 document.body.append(modal);
 function closeTeam(){if(teamBusy)return;if(activeJoinSlug){const slug=activeJoinSlug;activeJoinSlug=null;openTeam(slug);return;}teamBackdrop=null;modal.hidden=true;modal.replaceChildren();teamTrigger?.focus?.()}
 function openTeam(slug,restore={}){
  if(!canManage()||teamBusy)return;
  if(modal.hidden)teamTrigger=document.activeElement;
  const s=session(),teamCapacity=window.TK7Venue?.teamSize(s)??Number(s?.team_size||s?.roster?.teamSize||7),players=playersOf(s,slug),chosen=new Set((restore.selected||[]).filter(id=>players.some(p=>p.id===id)));
  const isJoin=restore.view==='join';
  if(isJoin)teamBackdrop=modal.querySelector('.tk7l-roster-sheet')?.cloneNode?.(true)||teamBackdrop;else teamBackdrop=null;
  if(isJoin&&teamBackdrop)for(const node of teamBackdrop.querySelectorAll('[id]'))node.removeAttribute('id');
  activeJoinSlug=isJoin?slug:null;
  modal.className='tk7l-modal'+(isJoin?' tk7l-joining':'');
  const box=el('div',{class:'tk7l-sheet'+(isJoin?' tk7l-join-sheet':s?' tk7l-roster-sheet':'')});
  const icon=el('span',{class:'tk7l-shirt',style:'background:'+({green:'#43a047',red:'#e53935',white:'#e8ece9',blue:'#1e88e5',black:'#212121',yellow:'#fdd835',pink:'#ec407a',orange:'#fb8c00',navy:'#1a237e',purple:'#8e24aa'}[slug])});
  icon.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="'+(['white','yellow'].includes(slug)?'#34483b':'#fff')+'" d="M11 4 4 8 7 14 10 12.5V28H22V12.5L25 14 28 8 21 4C20 6 18 7 16 7S12 6 11 4Z"/></svg>';
  if(isJoin||!s)box.append(el('div',{class:'tk7l-join-head'},icon,el('div',{class:'tk7l-join-heading'},el('strong',{id:'tk7-team-title',text:'ลงชื่อสี'+COLORS[slug]}),el('small',{text:'ว่าง '+(teamCapacity-players.length)+' จาก '+teamCapacity+' ที่'+(players.length?' · มี '+players.map(p=>p.name).join(', '):'')})),
   el('button',{type:'button',class:'tk7l-x','aria-label':'ปิด',text:'✕',onclick:closeTeam})));
  modal.setAttribute('aria-labelledby','tk7-team-title');
  const body=el('div',{class:'tk7l-sheet-body'}),notice=el('p',{class:'tk7l-team-notice',role:'status'});
  if(!s){
   body.append(el('p',{text:'เปิดลงทะเบียนของวันที่เลือกก่อน แล้วกดสีเพื่อเพิ่มรายชื่อ'}),el('button',{type:'button',class:'tk7l-edit-btn primary',text:'เปิดลงทะเบียน',disabled:!date(),onclick:()=>{closeTeam();main.click()}}));
   box.append(body);modal.replaceChildren(box);modal.hidden=false;return;
  }
  const enabled=s.is_open&&s.teams.includes(slug);
  const fields=[],rows=el('div',{class:'tk7l-name-fields'});
  const capacity=teamCapacity-players.length,entry=window.TK7NamePaste;
  const values=()=>entry.names(fields);
  const addFriend=el('button',{type:'button',class:'tk7l-add-friend',text:'＋ เพิ่มชื่อเพื่อน',disabled:!enabled});
  const join=el('button',{type:'button',class:'tk7l-edit-btn primary tk7l-add',text:'ยืนยันลงสี'+COLORS[slug],disabled:!enabled,onclick:()=>submit('add')});
  const syncNames=()=>{
   const count=values().length;
   entry.limitQuantities(fields,capacity);
   join.textContent=count>capacity?'สีนี้ว่าง '+capacity+' ที่ · กรุณาลดจำนวน':'ยืนยันลงสี'+COLORS[slug]+(count?' ('+count+' คน)':'');
   join.disabled=!enabled||!count||count>capacity;
   addFriend.hidden=entry.slots(fields)>=capacity;
  };
  function addName(value='',amount=1,restoring=false){
   if(!restoring&&entry.slots(fields)>=capacity)return;
   const input=el('input',{type:'text',maxlength:'40',placeholder:fields.length?'ชื่อเพื่อน':'ชื่อของคุณ',autocomplete:'off','aria-label':fields.length?'ชื่อเพื่อน':'ชื่อของคุณ',disabled:!enabled});input.value=value;input.oninput=syncNames;
   const quantity=entry.quantity({el,max:teamCapacity,amount,disabled:!enabled,onchange:syncNames});
   const field={input,quantity};
   const row=el('div',{class:'tk7l-name-field'},input,quantity,el('button',{type:'button',class:'tk7l-remove-field','aria-label':'ลบช่องชื่อนี้',text:'✕',disabled:!enabled,onclick:()=>{row.remove();fields.splice(fields.indexOf(field),1);if(!fields.length)addName();syncNames()}}));
   fields.push(field);rows.append(row);syncNames();return input;
  }
  addFriend.onclick=()=>addName()?.focus();
  if(capacity>0){
   const draft=restore.draft??[{name:getDisplayName()||'',amount:1}];
   for(const {name,amount} of draft)addName(name,amount,true);
  }

  let pending=null;
  const submit=async(action,extra={})=>{
   if(teamBusy||mutating)return;
   if(session()?.id!==s.id){notice.textContent='วันที่เลือกเปลี่ยนแล้ว กรุณาเปิดทีมใหม่';return;}
   const ids=[...chosen];
   if((action==='delete'||action==='move')&&!ids.length){notice.textContent='กรุณาติ๊กชื่อที่ต้องการก่อน';return;}
   const added=values();
   if(action==='add'&&added.length>capacity){notice.textContent='สีนี้ว่าง '+capacity+' ที่ กรุณาลดจำนวนก่อน';return;}
   if(action==='add'&&(!added.length||added.some(n=>n.length>40))){notice.textContent='ใส่ชื่ออย่างน้อยหนึ่งชื่อ ชื่อละไม่เกิน 40 ตัวอักษร';return;}
   if(action==='clear'&&!confirm('ลบรายชื่อทีม'+COLORS[slug]+'ทั้งหมด '+players.length+' คน?'))return;
   if(action==='delete'&&!confirm('ลบรายชื่อที่เลือก '+ids.length+' คน?'))return;
   const input={p_session:s.id,p_revision:s.revision,p_action:action,p_team:slug,p_entries:['delete','move'].includes(action)?ids:null,p_names:action==='add'?added:null,p_target:extra.target||null};
   const key=JSON.stringify(input);if(!pending||pending.key!==key)pending={key,args:{...input,p_request:crypto.randomUUID()}};
   teamBusy=true;mutating=true;refreshOverview.invalidate();notice.textContent='กำลังบันทึก…';
   const controls=[...box.querySelectorAll('button,input,textarea,select')];const disabled=controls.map(n=>n.disabled);controls.forEach(n=>n.disabled=true);
   try{
    await rpc('tk7_admin_roster_edit',pending.args);pending=null;
    const refreshed=await load(true);
    teamBusy=false;
    if(refreshed===false){notice.textContent='บันทึกแล้ว แต่โหลดรายชื่อล่าสุดไม่ได้ กรุณาปิดแล้วเปิดทีมใหม่';return;}
    if(session()?.id===s.id){openTeam(slug);const msg=modal.querySelector('[role="status"]');if(msg)msg.textContent='บันทึกแล้ว ✓';}
    else closeTeam();
    say('อัปเดตรายชื่อทีม'+COLORS[slug]+'แล้ว');
   }catch(error){
    notice.textContent=errText(error);
    if(error.message==='Roster changed; refresh first'){
     pending=null;await load(true);teamBusy=false;
     if(session()?.id===s.id){openTeam(slug,{draft:fields.map(({input,quantity})=>({name:input.value,amount:Number(quantity.value)})),selected:ids,view:isJoin?'join':undefined});modal.querySelector('[role="status"]').textContent='รายชื่อเปลี่ยนแล้ว ตรวจรายการล่าสุดแล้วลองอีกครั้ง';}else closeTeam();
    }
   }finally{teamBusy=false;mutating=false;controls.forEach((n,i)=>n.disabled=disabled[i])}
  };
  if(!enabled)body.append(el('p',{class:'tk7l-empty',text:'ปิดรับลงทะเบียนแล้ว เปิดลงทะเบียนก่อนแก้รายชื่อ'}));
  if(isJoin&&players.length<teamCapacity){
   body.append(rows,addFriend);
   body.append(el('p',{class:'tk7l-join-hint',text:'ใช้ชื่อเล่นได้ · แจ้งและขออนุญาตเพื่อนก่อนลงชื่อ · รายชื่อเก็บ 30 วันหลังแข่ง'}),join,el('button',{type:'button',class:'tk7l-cancel-join',text:'ยกเลิก',onclick:closeTeam}));
  }
  const cardView=el('div',{class:'tk7-team-card'}),plist=el('div',{class:'plist'});
  const shirt=el('span',{class:'shirt'});shirt.innerHTML=icon.innerHTML;
  let colorDetails=null;
  const fold=el('span',{class:'fold','aria-hidden':'true',text:'▴'});
  const band=el('div',{class:'band c-'+slug,role:'button',tabindex:'0','aria-expanded':'true'},shirt,el('span',{class:'name',id:isJoin?'tk7-roster-title':'tk7-team-title',text:COLORS[slug]}),el('span',{class:'count',text:players.length+'/'+teamCapacity}),
   el('button',{type:'button',class:'recolor-btn',disabled:!enabled,text:'เปลี่ยนสี',onclick:e=>{e.stopPropagation();if(colorDetails){colorDetails.hidden=false;colorDetails.open=true;colorDetails.scrollIntoView?.({block:'nearest'})}}}),fold);
  const toggle=()=>{plist.hidden=!plist.hidden;fold.textContent=plist.hidden?'▾':'▴';band.setAttribute('aria-expanded',String(!plist.hidden));};band.onclick=toggle;band.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle()}};
  cardView.append(band,plist);
  const management=el('div',{class:'tk7l-selection-tools',hidden:chosen.size===0});
  const chooseJoin=()=>openTeam(slug,{view:'join',selected:[...chosen]});
  const cta=el('button',{type:'button',class:'cta',text:!enabled?'ปิดรับแล้ว':players.length>=teamCapacity?'เต็มแล้ว ✓':'＋ ลงสีนี้ (ว่าง '+(teamCapacity-players.length)+')',disabled:!enabled||players.length>=teamCapacity,onclick:chooseJoin});
  cardView.append(cta);
  if(!isJoin)body.append(cardView);

  if(players.length){

   const all=el('input',{type:'checkbox','aria-label':'เลือกทุกชื่อในทีม',disabled:!enabled});
   const label=el('span',{text:'เลือกทั้งหมด'});
   management.append(el('label',{class:'tk7l-select-all'},all,label));
   const list=el('div',{class:'tk7l-checklist'}),checks=[];
   const sync=()=>{management.hidden=chosen.size===0;all.checked=chosen.size===players.length;all.indeterminate=chosen.size>0&&chosen.size<players.length;label.textContent='เลือกทั้งหมด · '+chosen.size+' คน';del.disabled=!enabled||!chosen.size;move.disabled=!enabled||!chosen.size;};
   for(let slot=1;slot<=teamCapacity;slot++){
    const p=players.find(p=>p.slot===slot);
    if(!p){plist.append(el('button',{type:'button',class:'prow empty',disabled:!enabled,onclick:chooseJoin},el('span',{class:'box'}),el('span',{class:'num',text:slot+'.'}),el('span',{class:'pname',text:'ว่าง'})));continue;}
    const check=el('input',{type:'checkbox',class:'box','aria-label':'เลือก '+p.name,disabled:!enabled});check.checked=chosen.has(p.id);check.onchange=()=>{check.checked?chosen.add(p.id):chosen.delete(p.id);sync()};checks.push(check);
    plist.append(el('label',{class:'prow'},check,el('span',{class:'num',text:p.slot+'.'}),el('span',{class:'pname',text:p.name})));
   }
   all.onchange=()=>{checks.forEach((c,i)=>{c.checked=all.checked;c.checked?chosen.add(players[i].id):chosen.delete(players[i].id)});sync()};

   const del=el('button',{type:'button',class:'tk7l-edit-btn danger',text:'ลบชื่อที่เลือก',onclick:()=>submit('delete')});
   const clear=el('button',{type:'button',class:'tk7l-edit-btn danger',text:'ลบหมดในทีมนี้',disabled:!enabled,onclick:()=>submit('clear')});
   management.append(el('div',{class:'tk7l-edit-actions'},del,clear));
   const target=el('select',{'aria-label':'สีปลายทาง',disabled:!enabled});
   for(const t of ORDER){if(t!==slug&&s.teams.includes(t))target.append(el('option',{value:t,text:'ทีม'+COLORS[t]+' · ว่าง '+(teamCapacity-playersOf(s,t).length)}));}
   const move=el('button',{type:'button',class:'tk7l-edit-btn primary',text:'ย้ายชื่อที่เลือก',onclick:()=>submit('move',{target:target.value})});
   management.append(el('div',{class:'tk7l-edit-actions'},target,move));sync();
  }
  if(!players.length){for(let slot=1;slot<=teamCapacity;slot++)plist.append(el('button',{type:'button',class:'prow empty',disabled:!enabled,onclick:chooseJoin},el('span',{class:'box'}),el('span',{class:'num',text:slot+'.'}),el('span',{class:'pname',text:'ว่าง'})));}

  if(!isJoin)body.append(management);
  body.append(notice);
  {
   const details=el('details',{},el('summary',{class:'tk7l-sub',text:'เปลี่ยนสีทั้งทีม / สลับทีม'}));
   const grid=el('div',{class:'tk7l-colorgrid'});
   for(const t of ORDER){if(t===slug)continue;const n=playersOf(s,t).length;
    grid.append(el('button',{type:'button',class:'team-emblem '+t,disabled:!enabled,onclick:()=>{closeTeam();recolor(s,slug,t)}},el('span',{text:COLORS[t]}),el('small',{text:n?'⇄ '+n+' คน':'ว่าง'})))}
   colorDetails=details;details.hidden=true;details.append(grid);body.append(details);
  }
  box.append(body);
  if(isJoin&&teamBackdrop)modal.replaceChildren(el('div',{class:'tk7l-back-card','aria-hidden':'true',inert:true},teamBackdrop),el('div',{class:'tk7l-join-dim'}),box);else modal.replaceChildren(box);
  modal.hidden=false;
  box.querySelector('input:not(:disabled),textarea:not(:disabled),button')?.focus();
 }

