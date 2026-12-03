 const card=el('div',{class:'card',id:'tk7-line-card'});


 const dateTabs=el('div',{class:'tk7l-dates'});

  const actionLabel=(icon,text)=>[el('span',{class:'tk7l-action-icon','aria-hidden':'true'},globalThis.TK7Icons?.node(icon)),el('span',{class:'tk7l-action-label',text})];
 const actionButton=(icon,label,props={})=>{
  const {class:variant='',...options}=props;
  return el('button',{type:'button',class:('tk7l-action '+variant).trim(),...options},actionLabel(icon,label));
 };
 const main=actionButton('unlock','เปิดลงทะเบียน',{class:'tk7l-main tk7l-open'});
 const actions=el('div',{class:'tk7l-actions'});
 const status=el('p',{class:'tk7l-status',role:'status'});
 const connectionMessage=el('span',{role:'status'});
 const connectionRetry=el('button',{type:'button',text:'ลองใหม่',onclick:async()=>{
  connectionRetry.disabled=true;connectionMessage.textContent='กำลังโหลดข้อมูลลงชื่อ…';
  try{await load(true)}finally{connectionRetry.disabled=false}
 }});
 const connection=el('div',{class:'tk7l-connection',hidden:true},connectionMessage,connectionRetry);

 async function openCardShare(){
  const direct=window.TK7DirectShare;
  if(!direct?.configured){say('กำลังเตรียมแชร์ตรง กรุณารีเฟรชหน้า TK7 / Please refresh TK7 to load direct sharing.',true);return;}
  try{
   const result=await direct.share();
   say(result?.login?'เข้าสู่ระบบ LINE แล้วกดแชร์อีกครั้ง':result?.status==='success'?'แชร์ลงทะเบียนแล้ว':'ยกเลิกการแชร์');
  }catch(error){say(error?.message||'แชร์ไม่สำเร็จ กรุณาลองอีกครั้ง',true);}
 }
 const logBox=el('details',{class:'tk7l-log'});
 const title=el('h2',{},el('span',{class:'tk7l-title-icon','aria-hidden':'true'},globalThis.TK7Icons?.node('ball')),el('span',{text:'ลงชื่อเตะบอล'}));
 card.append(el('div',{class:'tk7l-header'},title,dateTabs),actions,connection,status,logBox);
 // มือถือ: ใต้ช่องวันที่/เวลา · คอม: กว้างเต็มหน้า ใต้สองคอลัมน์ (เหนือปุ่มบันทึกตาราง)
 const wide=matchMedia('(min-width: 768px), (orientation: landscape)');
 // การ์ด LINE อยู่ล่างสุดของหน้าจัดการทีม (ใต้ปุ่มบันทึก/แชร์) ทั้งมือถือและคอม
 function place(){
  const last=$('generate-schedule-btn');
  if(last)last.after(card);else document.querySelector('.setup-settings-card')?.after(card);
 }
 place();wide.addEventListener?.('change',place);

 let data=null,mutating=false,lastSig='',syncTimer=null,pulledFor='',presetTimer=null,applying=false;
 let setupDefaultResolved=false;
 const date=()=>$('match-date')?.value||'';
 const minutes=()=>parseInt($('time-per-match')?.value,10)||8;
 const startTime=()=>$('start-time')?.value||'20:00';
 const say=(t,err)=>{status.textContent=t||'';status.classList.toggle('err',!!err)};
 const thai=d=>new Date(d+'T00:00:00').toLocaleDateString('th-TH',{weekday:'short',day:'numeric',month:'short'});
 const errText=e=>({'Choose a LINE group first':'ยังไม่ได้ติดตั้งการตั้งค่าระบบลงชื่อ','Target group already has one of these dates':'กลุ่มปลายทางมีวันเดียวกันอยู่แล้ว','Admin required':'ต้องเป็นผู้ดูแลที่อนุมัติแล้ว','Not enough seats':'สีปลายทางมีที่ว่างไม่พอ กรุณาเลือกสีอื่นหรือลดจำนวนคน','Registration closed':'ปิดรับลงทะเบียนแล้ว','Invalid names':'กรุณาตรวจสอบชื่อผู้เล่น','Player not found':'รายชื่อเปลี่ยนแล้ว กรุณาเปิดทีมใหม่','Roster changed; refresh first':'รายชื่อเปลี่ยนแล้ว กรุณาลองอีกครั้ง'}[e?.message]||e?.message||String(e));
