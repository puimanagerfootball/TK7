 // รายการทีมด้านซ้าย: แสดงคนจาก LINE + เปลี่ยนสี + ติ๊กอัตโนมัติ
 function renderTeams(s){
  const capacity=window.TK7Venue?.teamSize(s)??7;
  const switches=[...document.querySelectorAll('.team-switch')];
  for(const sw of switches){
   const slug=sw.dataset.teamSlug;const row=sw.closest('.team-toggle');if(!row)continue;
   row.querySelector('.tk7l-info')?.remove();row.querySelector('.tk7l-count')?.remove();row.classList.remove('tk7l-has');
   const emblem=row.querySelector('.team-emblem');
   if(emblem){emblem.classList.remove('tk7l-tap');emblem.onclick=null;emblem.removeAttribute('role');emblem.removeAttribute('tabindex')}
   const players=playersOf(s,slug);
   if(players.length){
    row.classList.add('tk7l-has');
    row.append(el('span',{class:'tk7l-count'+(players.length>=capacity?' full':''),title:players.map(p=>p.name).join(', '),text:''+players.length+'/'+capacity}));
   }
   if(emblem){
    emblem.classList.add('tk7l-tap');emblem.setAttribute('role','button');emblem.setAttribute('tabindex','0');emblem.title='ลงชื่อ / เลือกลบ / ย้ายสี';
    emblem.onclick=e=>{e.stopPropagation();openTeam(slug)};
    emblem.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openTeam(slug)}};
   }
  }
  // ติ๊กอัตโนมัติเมื่อสีที่มีคนลงเปลี่ยน
  if(!s)return;
  const used=ORDER.filter(t=>playersOf(s,t).length);
  const firstForDate=!lastSig.startsWith(s.id+':');
  const sig=s.id+':'+used.join(',')+'|'+presetOf(s).join(',');
  if(sig===lastSig)return;
  lastSig=sig;
  // ครั้งแรกของวัน: สวิตช์ = สีที่เปิดไว้ + สีที่มีคน · ครั้งต่อไป: เพิ่มเฉพาะสีที่มีคนลงใหม่ (ไม่ปิดของเดิม)
  const want=firstForDate&&presetOf(s).length?new Set([...presetOf(s),...used]):null;
  applying=true;
  for(const sw of switches){const t=sw.dataset.teamSlug;const on=want?want.has(t):(sw.checked||used.includes(t));if(sw.checked!==on){sw.checked=on;sw.dispatchEvent(new Event('change',{bubbles:true}))}}
  applying=false;
 }

