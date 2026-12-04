/* Personal images are re-encoded locally and stored at immutable per-user paths. */
globalThis.TK7ProfileAvatar=(()=>{
 const bucket='tk7-profile-avatars',uuid='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
 const validId=id=>new RegExp('^'+uuid+'$').test(id||'');
 function url(id,path){return validId(id)&&new RegExp('^'+id+'/'+uuid+'\\.png$').test(path||'')?'https://rwsyiiulfbolymxppvmy.supabase.co/storage/v1/object/public/'+bucket+'/'+path:null;}
 async function cleanup(db,path){if(!path)return;try{await db.storage.from(bucket).remove([path]);}catch{/* Current references are protected by Storage RLS. */}}
 async function save(db,id,file,expected,isCurrent){
  if(!validId(id)||typeof isCurrent!=='function'||!isCurrent())throw Error('บัญชีเปลี่ยนแล้ว กรุณาลองใหม่');
  let uploaded;
  try{
   if(file){const blob=await TK7VenueLogo.prepare(file,{size:192});if(!isCurrent())throw Error('บัญชีเปลี่ยนแล้ว กรุณาลองใหม่');uploaded=id+'/'+crypto.randomUUID()+'.png';const{error}=await db.storage.from(bucket).upload(uploaded,blob,{contentType:'image/png',upsert:false,cacheControl:'31536000'});if(error)throw error;}
   if(!isCurrent())throw Error('บัญชีเปลี่ยนแล้ว กรุณาลองใหม่');
   const{data,error}=await db.rpc('tk7_set_profile_avatar',{p_path:uploaded||null,p_expected:expected||null});if(error)throw error;
   if(expected&&expected!==data)await cleanup(db,expected);
   return data;
  }catch(error){if(uploaded)await cleanup(db,uploaded);throw error;}
 }
 return{url,save};
})();
