/* PNG and JPEG images are decoded and re-encoded locally; uploads never overwrite an existing path. */
globalThis.TK7VenueLogo=(()=>{
 const bucket='tk7-venue-logos',signature=[137,80,78,71,13,10,26,10];
 function dimensions(bytes,png){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(png){if(bytes.length<24||!signature.every((v,i)=>bytes[i]===v)||String.fromCharCode(...bytes.slice(12,16))!=='IHDR')throw Error('ไฟล์ PNG ไม่ถูกต้อง');return[view.getUint32(16),view.getUint32(20)];}
  if(bytes[0]!==255||bytes[1]!==216)throw Error('ไฟล์ JPG หรือ JPEG ไม่ถูกต้อง');
  let offset=2;
  while(offset<bytes.length){
   if(bytes[offset++]!==255)break;while(bytes[offset]===255)offset++;
   const marker=bytes[offset++];if(marker===217||marker===218)break;
   if(marker===1||marker>=208&&marker<=215)continue;
   if(offset+2>bytes.length)break;const length=view.getUint16(offset);if(length<2||offset+length>bytes.length)break;
   if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){if(length<8)break;return[view.getUint16(offset+5),view.getUint16(offset+3)];}
   offset+=length;
  }
  throw Error('อ่านขนาดภาพ JPEG ไม่สำเร็จ');
 }
 async function prepare(file,{size=512}={}){
  if(!Number.isInteger(size)||size<64||size>512)throw Error('ขนาดรูปไม่ถูกต้อง');
  if(!file||!/^.+\.(png|jpe?g)$/i.test(file.name||'')||(file.type&&!['image/png','image/jpeg','image/jpg'].includes(file.type)))throw Error('เลือกไฟล์ PNG, JPG หรือ JPEG');
  if(file.size>5*1024*1024)throw Error('เลือกภาพขนาดไม่เกิน 5 MB');
  const png=/\.png$/i.test(file.name);if(file.type&&(png?file.type!=='image/png':!['image/jpeg','image/jpg'].includes(file.type)))throw Error('ชนิดไฟล์ภาพไม่ตรงกับนามสกุล');
  const bytes=new Uint8Array(await file.slice(0,png?24:file.size).arrayBuffer());
  let[width,height]=dimensions(bytes,png);
  if(!width||!height||width>8192||height>8192||width*height>16*1024*1024)throw Error('ขนาดภาพใหญ่เกินไป กรุณาใช้โลโก้ไม่เกิน 16 ล้านพิกเซล');
  let source,url,canvas;
  try{
   if(typeof createImageBitmap==='function')source=await createImageBitmap(file);
   else{url=URL.createObjectURL(file);source=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('อ่านภาพไม่สำเร็จ'));img.src=url;});}
   width=source.width||source.naturalWidth||width;height=source.height||source.naturalHeight||height;
   canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('เครื่องนี้ยังเตรียมภาพไม่ได้');
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
   const scale=Math.min(size/width,size/height);ctx.drawImage(source,(size-width*scale)/2,(size-height*scale)/2,width*scale,height*scale);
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
