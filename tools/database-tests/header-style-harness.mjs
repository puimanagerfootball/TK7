import fs from 'node:fs';
import {JSDOM,VirtualConsole} from 'jsdom';
const root=new URL('../../',import.meta.url);
function matches(query,width){return query.split(',').some(part=>{
 if(/prefers-reduced-motion\s*:\s*reduce/.test(part))return false;
 if(/hover\s*:\s*hover/.test(part)&&width<768)return false;
 if(/pointer\s*:\s*coarse/.test(part)&&width>=768)return false;
 for(const [,kind,value] of part.matchAll(/(min|max)-width\s*:\s*([\d.]+)px/g))if(kind==='min'?width<Number(value):width>Number(value))return false;
 return true;
});}
export function headerPage(width){
 const dom=new JSDOM(fs.readFileSync(new URL('index.html',root),'utf8'),{virtualConsole:new VirtualConsole()});
 const d=dom.window.document;Object.defineProperty(dom.window,'innerWidth',{value:width});
 const sheets=[...d.querySelectorAll('link[rel=stylesheet]')].map(n=>n.getAttribute('href').split('?')[0]).filter(p=>!p.startsWith('http'));
 for(const path of sheets){const style=d.createElement('style');style.textContent=fs.readFileSync(new URL(path,root),'utf8');d.head.append(style);const flatten=rules=>[...rules].map(rule=>rule.type===4?(matches(rule.conditionText,width)?flatten(rule.cssRules):''):rule.cssText).join('\n');const css=flatten(style.sheet.cssRules);style.remove();const resolved=d.createElement('style');resolved.textContent=css;d.head.append(resolved);}
 d.querySelector('#account-menu').open=true;d.querySelector('#venue-toolbar').hidden=false;d.querySelector('#venue-controls').hidden=false;d.querySelector('#venue-logo').hidden=false;d.querySelector('#venue-select').hidden=true;d.querySelector('#platform-admin-btn').hidden=false;d.querySelector('#my-account-btn').hidden=false;
 return{dom,style:selector=>dom.window.getComputedStyle(d.querySelector(selector)),close:()=>dom.window.close()};
}
export function headerSnapshot(){const result={};for(const width of [320,390,768,1280]){const page=headerPage(width);try{const rows={};for(const selector of ['.app-topbar','.venue-toolbar','.venue-controls','.venue-choice','#venue-name','#venue-select','#venue-logo','#venue-map','#my-account-btn','#platform-admin-btn','#account-menu-trigger','#account-avatar','#account-avatar-image','#auth-section','.auth-meta','#user-info','.version-tag','.profile-avatar-upload','#profile-avatar-remove','#profile-avatar-status','.tk7-privacy-button','#help-btn','#logout-btn']){const s=page.style(selector);rows[selector]=Object.fromEntries(['display','position','width','height','min-width','min-height','padding','margin','gap','border-radius','background-color','color','font-size','font-weight','line-height','align-items','justify-content','text-align','box-shadow','overflow-y','max-height'].map(p=>[p,s.getPropertyValue(p)]));}result[width]=rows;}finally{page.close();}}return result;}
