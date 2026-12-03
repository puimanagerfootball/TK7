 // ฟอร์ม ⇄ LINE
 function pullFormFrom(s){
  if(!s||pulledFor===s.id+date())return;
  pulledFor=s.id+date();
  const t=$('time-per-match'),st=$('start-time');
  if(t&&String(s.time_per_match)!==t.value)t.value=s.time_per_match;
  if(st&&String(s.start_time).slice(0,5)!==st.value)st.value=String(s.start_time).slice(0,5);
 }
 function pushFormSoon(){
  clearTimeout(syncTimer);
  const original=session(),chosenDate=date(),chosenMinutes=minutes(),chosenTime=startTime();
  if(!original||!canManage())return;
  syncTimer=setTimeout(async()=>{
   const s=session();if(!canManage()||s?.id!==original.id||date()!==chosenDate)return;
   if(s.time_per_match===chosenMinutes&&String(s.start_time).slice(0,5)===chosenTime)return;
   try{await rpc('tk7_admin_open_session',{p_date:chosenDate,p_time_per_match:chosenMinutes,p_start_time:chosenTime,p_open:s.is_open});await logWeb(s.id,'time','เปลี่ยนเวลาเป็น '+chosenTime+' · '+chosenMinutes+' นาที/แมตช์');await load(true);say('อัปเดตเวลาในหน้าลงชื่อแล้ว: เริ่ม '+chosenTime+' · '+chosenMinutes+' นาที/แมตช์')}
   catch(e){say(errText(e),true)}
  },900);
 }


