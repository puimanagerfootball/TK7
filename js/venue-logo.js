/* PNGs are decoded and re-encoded locally; uploads never overwrite an existing path. */
globalThis.TK7VenueLogo=(()=>{
 const bucket='tk7-venue-logos',signature=[137,80,78,71,13,10,26,10];
 async function prepare(file){
  if(!file||!/^.+\.png$/i.test(file.name||'')||(file.type&&file.type!=='image/png'))throw Error('เลือกไฟล์ PNG เท่านั้น');
  if(file.size>5*1024*1024)throw Error('เลือกไฟล์ PNG ขนาดไม่เกิน 5 MB');
  const head=new Uint8Array(await file.slice(0,24).arrayBuffer());
  if(head.length<24||!signature.every((v,i)=>head[i]===v)||String.fromCharCode(...head.slice(12,16))!=='IHDR')throw Error('ไฟล์นี้ไม่ใช่ภาพ PNG ที่ถูกต้อง');
  const view=new DataView(head.buffer),width=view.getUint32(16),height=view.getUint32(20);
  if(!width||!height||width>8192||height>8192||width*height>16*1024*1024)throw Error('ขนาดภาพใหญ่เกินไป กรุณาใช้โลโก้ไม่เกิน 16 ล้านพิกเซล');
  let source,url,canvas;
  try{
   if(typeof createImageBitmap==='function')source=await createImageBitmap(file);
   else{url=URL.createObjectURL(file);source=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('อ่านภาพ PNG ไม่สำเร็จ'));img.src=url;});}
   canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('เครื่องนี้ยังเตรียมภาพไม่ได้');
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
   const scale=Math.min(512/width,512/height);ctx.drawImage(source,(512-width*scale)/2,(512-height*scale)/2,width*scale,height*scale);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob||blob.size>2*1024*1024)throw Error('เตรียมโลโก้ PNG ไม่สำเร็จ');return blob;
  }finally{source?.close?.();if(url)URL.revokeObjectURL(url);if(canvas){canvas.width=0;canvas.height=0;}}
 }
 async function upload(db,org,venue,blob){
  if(!TK7Venue.validId(org)||!TK7Venue.validId(venue)||blob?.type!=='image/png'||blob.size>2*1024*1024)throw Error('ข้อมูลโลโก้ไม่ถูกต้อง');
  const path=org+'/'+venue+'/'+crypto.randomUUID()+'.png';
  const{error}=await db.storage.from(bucket).upload(path,blob,{contentType:'image/png',upsert:false,cacheControl:'31536000'});if(error)throw error;return path;
 }
 async function cleanup(db,path){if(!path)return;try{await db.storage.from(bucket).remove([path]);}catch{/* A referenced logo is protected by RLS, including after a lost save response. */}}
 return{prepare,upload,cleanup};
})();
