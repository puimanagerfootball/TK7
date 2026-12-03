import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const html=fs.readFileSync(new URL('privacy.html',import.meta.url),'utf8');
test('both privacy indexes link to existing answers in their selected language',()=>{
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);
 for(const lang of ['th','en']){
  const section=html.match(new RegExp('<section class="lang-'+lang+'" lang="'+lang+'"><h2 id="toc-heading-'+lang+'">([\\s\\S]*?)</section>'))?.[0];assert.ok(section);
  const links=[...section.matchAll(/href="#([^"]+)"/g)].map(m=>m[1]);assert.equal(links.length,9);
  for(const id of links){assert.ok(ids.includes(id));assert.ok(id==='privacy-contact'||id.endsWith('-'+lang));}
 }
 assert.equal((html.match(/class="topic-back"/g)||[]).length,0);
});
test('custom app launch overlay is absent while native splash branding remains',()=>{
 const main=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');assert.ok(!main.includes('tk7-startup'));assert.ok(!fs.readFileSync(new URL('../js/app.js',import.meta.url),'utf8').includes('TK7Startup'));
 const manifest=JSON.parse(fs.readFileSync(new URL('../manifest.json',import.meta.url),'utf8'));assert.equal(manifest.background_color,'#103d2b');assert.equal(manifest.icons.length,2);
});

test('privacy and help each have one floating Home and contents pair',()=>{
 for(const [source,target] of [[html,'privacy-index'],[fs.readFileSync(new URL('../help.html',import.meta.url),'utf8'),'help-index']]){
  assert.equal((source.match(/class="float-home"/g)||[]).length,1);
  assert.equal((source.match(/class="float-index"/g)||[]).length,1);
  assert.equal((source.match(new RegExp('href="#'+target+'"','g'))||[]).length,1);
  assert.ok(source.includes('id="'+target+'"'));
  assert.ok(!/class="(?:privacy-home|privacy-to-top|back-link|topic-back)"/.test(source));
  assert.match(source,/<nav class="page-float-nav"/);
 }
 assert.ok(html.includes('safe-area-inset-bottom'));
 assert.ok(html.includes('>Home</span>'));assert.ok(html.includes('>Contents</span>'));
 assert.equal(fs.readFileSync(new URL('../privacy.html',import.meta.url),'utf8'),html);
});
