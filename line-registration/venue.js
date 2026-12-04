// One venue format for browser, API, text, images and LINE cards.
globalThis.TK7Venue = (() => {
    const legacy=Object.freeze({id:'tk7',organizationId:'tk7',logoPath:null,canManage:false,canConfigure:false,name:'TK7 Stadium',mapUrl:'https://maps.app.goo.gl/37K6rD4LqWA5Qz5KA',defaultStartTime:'20:15',defaultMinutes:8,teamSize:7,defaultTeams:['green','red','blue','black','yellow'],defaultTemplateId:null,updatedAt:null,isPrimary:true,isVisible:true});
    const validId=id=>typeof id==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(id);
    const teamSize=value=>{const n=Number(value?.team_size??value?.teamSize??value?.roster?.teamSize??7);return Number.isInteger(n)&&n>=4&&n<=11?n:7;};
    function normalize(value) {
        if(!value)return {...legacy};
        const id=value.id,name=String(value.name||'').replace(/[\u0000-\u001f\u007f]/g,' ').trim();
        if(!validId(id)||!name||name.length>80)throw Error('ข้อมูลสนามไม่ถูกต้อง');
        const url=new URL(value.mapUrl||value.map_url);
        if(url.href.length>2048||url.protocol!=='https:'||url.username||url.password||url.port||!['maps.app.goo.gl','maps.google.com','www.google.com','www.google.co.th','goo.gl'].includes(url.hostname))throw Error('ลิงก์แผนที่ไม่ถูกต้อง กรุณาใช้ลิงก์แชร์ Google Maps');
        const minutes=Number(value.defaultMinutes??value.default_minutes??8);
        const time=String(value.defaultStartTime??value.default_start_time??'20:15').slice(0,5);
        return {id,name,teamSize:teamSize(value),organizationId:value.organizationId??value.organization_id??'tk7',logoPath:value.logoPath??value.logo_path??null,canManage:value.canManage??value.can_manage??false,canConfigure:value.canConfigure??value.can_configure??false,mapUrl:url.href,defaultStartTime:/^([01]\d|2[0-3]):[0-5]\d$/.test(time)?time:'20:15',
            defaultMinutes:Number.isInteger(minutes)&&minutes>=1&&minutes<=60?minutes:8,
            defaultTeams:Array.isArray(value.defaultTeams??value.default_teams)?[...new Set(value.defaultTeams??value.default_teams)]:[...legacy.defaultTeams],
            defaultTemplateId:value.defaultTemplateId??value.default_template_id??null,
            updatedAt:value.updatedAt??value.updated_at??null,
            isPrimary:value.isPrimary??value.is_primary??false,isVisible:value.isVisible??value.is_visible??true};
    }
    function requested(search) {
        const params=new URLSearchParams(search),nested=new URLSearchParams((params.get('liff.state')||'').split('?')[1]||'');
        const id=params.get('venue')??nested.get('venue');
        if(id!==null&&!validId(id))throw Error('สนามในลิงก์ไม่ถูกต้อง');
        return id;
    }
    function link(href,venue) {
        const url=new URL(href),id=typeof venue==='string'?venue:venue.id;
        if(!validId(id))throw Error('Invalid venue');
        if(id==='tk7'&&url.hostname==='liff.line.me')url.searchParams.delete('venue');else url.searchParams.set('venue',id);
        return url.href;
    }
    function scopedDb(base,getId) {
        return new Proxy(base,{get(target,property){
            if(property==='from')return table=>{
                if(table==='match_templates'){
                    const query=target.from(table),id=getId(),scope=q=>q.setHeader('x-tk7-venue',id),org=globalThis.TK7GetVenue?.()?.organizationId||'tk7';
                    return {select:(...args)=>scope(query.select(...args)).eq('organization_id',org),insert:(value,...args)=>scope(query.insert(Array.isArray(value)?value.map(row=>({...row,organization_id:org})):{...value,organization_id:org},...args)),update:(...args)=>scope(query.update(...args)).eq('organization_id',org),delete:(...args)=>scope(query.delete(...args)).eq('organization_id',org)};
                }
                if(table!=='match_days')return target.from(table);
                const id=getId();if(!validId(id))throw Error('Invalid venue');
                const query=target.from(table),scope=q=>q.setHeader('x-tk7-venue',id);
                return {
                    select:(...args)=>scope(query.select(...args)).eq('venue_id',id),
                    update:(...args)=>scope(query.update(...args)).eq('venue_id',id),
                    delete:(...args)=>scope(query.delete(...args)).eq('venue_id',id),
                    insert:(value,...args)=>scope(query.insert(Array.isArray(value)?value.map(row=>({...row,venue_id:id})):{...value,venue_id:id},...args)),
                    upsert:(value,...args)=>scope(query.upsert(Array.isArray(value)?value.map(row=>({...row,venue_id:id})):{...value,venue_id:id},...args))
                };
            };
            if(property==='rpc')return (name,args={},...rest)=>{
                const id=getId(),query=target.rpc(name,['tk7_admin_overview','tk7_admin_open_session'].includes(name)?{...args,p_venue:id}:args,...rest);
                return typeof query.setHeader==='function'?query.setHeader('x-tk7-venue',id):query;
            };
            const value=Reflect.get(target,property,target);return typeof value==='function'?value.bind(target):value;
        }});
    }
    function logoUrl(value){const org=value.organizationId??value.organization_id??'tk7',path=value.logoPath??value.logo_path;
        if(!validId(org)||!validId(value.id)||typeof path!=='string'||!path.startsWith(org+'/'+value.id+'/')||!/^([a-z][a-z0-9-]{0,63})\/([a-z][a-z0-9-]{0,63})\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$/.test(path))return null;
        return 'https://rwsyiiulfbolymxppvmy.supabase.co/storage/v1/object/public/tk7-venue-logos/'+path.split('/').map(encodeURIComponent).join('/');}
    return {teamSize,legacy,validId,normalize,requested,link,scopedDb,logoUrl};
})();
