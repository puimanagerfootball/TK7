// Serialize refreshes and discard a read started before a confirmed change.
function createTK7OverviewLoader(read,apply,onError){
 let running=null,epoch=0;
 const refresh=async(fresh=false)=>{
  if(fresh)epoch++;
  while(running){if(!fresh)return running;await running;}
  const started=epoch;
  const job=Promise.resolve().then(read).then(
   value=>{if(started===epoch)apply(value);return true;},
   error=>{if(started===epoch)onError(error);return false;}
  );
  running=job;
  try{return await job;}finally{if(running===job)running=null;}
 };
 refresh.invalidate=()=>{epoch++;};
 return refresh;
}
function tk7NearestOpenRegistration(sessions,settings,now=Date.now()){
 return sessions.filter(s=>s.is_open&&s.group_id===settings.group_id&&s.environment===settings.environment
  &&Date.parse(s.match_date+'T'+(s.start_time||'20:00')+'+07:00')>now)
  .map(s=>s.match_date).sort()[0];
}

// TK7 admin: เชื่อมหน้าจัดการทีมกับการลงชื่อใน LINE
// - วันที่ / นาทีต่อแมตช์ / เวลาเริ่ม ในฟอร์ม = ค่าใน LINE (แก้ที่เดียว อัปเดตอัตโนมัติ)
// - รายการ "เลือกทีมที่เข้าร่วม" แสดงจำนวน/ชื่อคนจาก LINE และติ๊กทีมที่มีคนลงให้เอง
// - เปลี่ยนสีทั้งทีมได้ (ถ้าสีปลายทางมีคน = สลับกัน) และอัปเดตตารางแข่งที่บันทึกไว้ด้วย
