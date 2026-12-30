// node --test notes/tests/web-links.test.cjs
// Exercise Notes' actual navigation and UI callbacks with a simulated DOM and no network.
const fs = require('node:fs'), assert = require('node:assert/strict'), vm = require('node:vm'), {EventEmitter} = require('node:events');
const {test} = require('node:test');
const {resolve} = require('node:path');
const get = f => fs.readFileSync(resolve(__dirname, '..', f), 'utf8'), page = get('index.html');
const section=(s,a,b)=>{const i=s.indexOf(a), j=s.indexOf(b,i+1); assert(i>=0&&j>i,[a,b].join(' .. '));return s.slice(i,j)};
const parts = section(page,'function ytParts','function openPage')+
  section(page,'const sameUrl=','function intoTab(run)')+section(page,'function go(u){','const shut=new Set');
const extra=get("app-extra.js");
const yt=extra.slice(extra.lastIndexOf("(() => {",extra.indexOf("const YKEY")),extra.indexOf("})();",extra.indexOf("const YKEY"))+5);
function setup(mem={},app=false){
  const elements={}, external=[], attempted=[], opens=[], calls=[], problems=[], switched=[],attrs=[];
  function el(tag,p={},...children){
    const o={tag,children:[],...p, classList:{add(){},toggle(){}}, addEventListener(k,fn){this['on'+k]=fn},
      insertBefore(a,b){this.append(a)}, get lastChild(){return this.children.at(-1)},get childElementCount(){return this.children.length},
      append(...a){for(const n of a){this.children.push(n);if(typeof n==='object')n.parent=this}},
      prepend(n){this.children.unshift(n);n.parent=this},replaceChildren(...a){this.children=[];this.append(...a)},
      remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this)},
      setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},
      showModal(){this.open=true},close(){this.open=false;this.onclose?.()},
      click(){if(this.tag==='a'){external.push(this.href);attrs.push([this.target,this.rel])}this.onclick?.()}};
    if(o.id)elements["#"+o.id]=o;o.append(...children);return o;
  }
  function $(id){return elements[id]||el('div',{id:id.slice(1)})}
  const storage={getItem:k=>mem[k],setItem:(k,v)=>mem[k]=v,removeItem:k=>delete mem[k]};
  const win={}, b={navigator:{userActivation:{isActive:true}}, APP:app,window:win,document:{body:el('body'),head:el('head'),createElement:el},
    URL,URLSearchParams,el,$,alert:m=>problems.push(m),SY:{email:'mock@local.test'},REDIR:true,addEventListener(){},localStorage:storage,
    tabs:[{}],at:0,trail:[{v:'board'}],ti:0,current:'',switchTab:i=>switched.push(i),
    openPage:u=>{opens.push(u);b.current=u;b.trail[0].v=u;$('#web').hidden=false},intoTab:fn=>{attempted.push(1);fn()},
    fetch:async (s,params)=>{assert(s.startsWith('https://www.googleapis.com/youtube/v3/')); assert.equal(params.headers.Authorization,'Bearer test-data');
      const path=new URL(s).pathname.split("/").pop();calls.push(path);
      const playlist=path==='playlists';return {ok:true,json:async()=>({items:[{id:playlist?'PLtest12345678':'AbCdEf12345',snippet:{title:playlist?'Test list':'Test clip',thumbnails:{default:{url:'mock'}},resourceId:{videoId:'AbCdEf12345'}}}]})}}};
  vm.createContext(b);
  vm.runInContext(get("web-links.js")+'\n'+parts+'\nSiteLinks.setup(); this.links=SiteLinks;\n'+yt,b);
  $('#web').hidden=true;
  const all=e=>[e,...(e.children||[]).flatMap(all)];
  const tap=async t=>{let button=all($('#ytdlg')).find(e=>e.tag==='button'&&all(e).some(child=>child.textContent===t));assert(button,t);button.onclick();await new Promise(resolve=>setImmediate(resolve))};
  const toggle=(url,checked)=>{b.links.settings(url);$('#siteAlways').checked=checked;$('#siteAlways').onchange();$('#siteSettings').close()};
  return {b,win,links:b.links,tap,toggle,attempted,external,opens,calls,problems,switched,attrs,$};
}
test('parse every inline and external script, preserve native window.open and package assets',()=>{
  const html=page.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g);
  let code='';
  for(const [_,file,body] of html){const source=file?get(file.split('?')[0]):body;new vm.Script(source);code+='\n;'+source}
  new vm.Script(code);
  assert(!/\nfunction open\(v\)/.test(page));assert.match(page,/sitebar/);
  const p=JSON.parse(get('windows/package.json')), l=JSON.parse(get('windows/package-lock.json'));
  assert.equal(p.version,l.version);assert.equal(p.version,l.packages[''].version);
  assert(page.includes('รุ่น '+p.version+'<'));assert(p.build.files.includes('web-links.js'));assert(p.scripts['prepare-page'].includes('web-links.js'));
});
test('per-origin browser choice survives restart without storing paths, query or accounts',()=>{
  const m={};setup(m).toggle('https://Study.test:443/path?item=1#slide',true);
  assert.deepEqual(Object.values(m),['["https://study.test"]']);
  const {links,external,attrs,opens,toggle}=setup(m);
  links.fromDocument('https://study.test/course/2?id=19');
  assert.deepEqual(external,['https://study.test/course/2?id=19']);assert.deepEqual(attrs,[['_blank','noopener']]);
  const other=['https://www.study.test/course/2','https://study.test:8111/course/2','http://study.test/course/2'];
  for(const u of other)links.fromDocument(u);
  assert.deepEqual(opens,other);
  toggle('https://study.test',false);assert.deepEqual(m,{});
  links.fromDocument('https://study.test/course/2');assert.equal(opens.length,4);
});
test('saved link opens in Notes once and settings can be reset without signing out',()=>{
  const m={};const {links,toggle,$,opens}=setup(m);toggle('https://notes.test/path',true);
  links.settings('https://notes.test/day');assert.equal($('#siteAlways').checked,true);
  $('#siteInside').click();assert.deepEqual(opens,['https://notes.test/day']);
  links.settings();assert.equal($('#siteSaved').hidden,false);
  $('#siteList').children[0].children[1].click();
  assert.equal($('#siteSaved').hidden,true);assert.deepEqual(m,{});
});
test('known blocked pages offer direct link, avoid blank Notes tab, no forced popup',()=>{
  const {links,$,attempted,external}=setup();
  for(const domain of ['www.youtube.com','www.google.com','accounts.google.com','www.facebook.com','login.live.com']){
    const url='https://'+domain+'/';links.fromDocument(url);
    assert.equal($('#siteSettings').open,true);assert.equal($('#siteCannot').hidden,false);
    assert.equal($('#siteLibrary').hidden,domain!=='www.youtube.com');
    assert.equal($('#siteInside').hidden,true);assert.equal($('#siteOutside').href,url);$('#siteSettings').close()
  }
  assert(!attempted.length&&!external.length);
});
test('missing browser gesture retains clickable fallback',()=>{
  const {b,external,links,$,toggle}=setup();toggle('https://news.test/',true);
  b.navigator.userActivation.isActive=false;
  links.fromDocument('https://news.test/article');
  assert.equal(external.length,0);assert.equal($('#siteOutside').href,'https://news.test/article');
});
test('signed return links are excluded and malformed URLs, credentials, non-web schemes fail closed',()=>{
  const {links,problems,opens,external}=setup();
  for(const suffix of ['/oauth2/authorize','/callback','/return#access_token=fake','/?code=test','/foo?password=example','/#/callback?id_token=example'])assert(!links.recordable('https://social.test'+suffix),suffix);
  for(const raw of ['data:text/plain,bad','file:///x','https://u:p@site.test/','javascript:void(0)','https://'])links.fromDocument(raw);
  assert.equal(problems.length,5);assert.equal(opens.length+external.length,0);
  assert(links.recordable('https://school.test/class/lesson?id=3'));
});
test('reuse the exact warm tab without conflating WWW or protocols; update toolbar',()=>{
  const {b,links,opens,switched,$}=setup();
  b.tabs.push({trail:[{v:'https://school.test/'}],ti:0,current:'https://school.test/'});
  links.fromDocument('https://school.test');assert.deepEqual(switched,[1]);
  links.fromDocument('https://www.school.test/');links.fromDocument('https://www.school.test/');
  assert.deepEqual(opens,['https://www.school.test/']);
  links.update();assert.equal($('#sitebar').hidden,false);assert($('#siteYoutube').hidden);
  $('#siteAccount').click();assert.equal($('#siteOrigin').textContent,'https://www.school.test');$('#siteSettings').close();
  $('#web').hidden=true;links.update();assert($('#sitebar').hidden);assert(!$('#siteAway').href);
});
test('YouTube switching modes retains loaded results, selected Notes clip uses embed and no token leaks',async()=>{
  const mem={'xstage-yt-v1':JSON.stringify({on:true,name:'Teacher'}),'xstage-yt-token':JSON.stringify({t:'test-data',until:Date.now()+600000})};
  const {win,tap,b,toggle,links,opens,calls,external,$}=setup(mem);
  toggle('https://www.youtube.com',true);win.XYoutube.open();await tap("วิดีโอที่ชอบ");await tap("YouTube");await tap("Notes");await tap("Test clip");
  assert.deepEqual(calls,['videos']);assert(!$('#ytdlg').open);assert.equal(external.length,0);assert.equal(opens.length,1);
  links.update();assert(!$('#siteYoutube').hidden);
  assert.equal(b.framed(opens[0]),'https://www.youtube.com/embed/AbCdEf12345?autoplay=1&playsinline=1&rel=0');
  assert.equal(b.framed('https://youtu.be/AbCdEf12345?t=2m3s'),'https://www.youtube.com/embed/AbCdEf12345?autoplay=1&playsinline=1&rel=0&start=123');
  win.XYoutube.open();await tap('เพลย์ลิสต์ของฉัน');await tap('Test list');await tap('YouTube');await tap('Test clip');
  assert.deepEqual(external,['https://www.youtube.com/watch?v=AbCdEf12345']);assert.deepEqual(calls,['videos','playlists','playlistItems']);
});
test('Electron uses the persistent website partition, full website URLs and restricted permissions',async()=>{
  let selected, checker, handler;
  const app=new EventEmitter();Object.assign(app,{getPath:()=>'/mock',setPath(){},whenReady:()=>Promise.resolve()});
  const session={fromPartition:n=>{selected=n;return {setPermissionCheckHandler:fn=>checker=fn,setPermissionRequestHandler:fn=>handler=fn}},defaultSession:{setDisplayMediaRequestHandler(){}}};
  class BrowserWindow{constructor(){this.webContents={once(){},setWindowOpenHandler(){}}}maximize(){}loadFile(){}}
  const electron={app,session,BrowserWindow,ipcMain:{handle(){},on(){}},Menu:{setApplicationMenu(){}}};
  vm.runInNewContext(get('windows/main.js'),{require:n=>n==='electron'?electron:n==='path'?require('path'):()=>{},__dirname:'.'});await new Promise(r=>setImmediate(r));
  const part=page.match(/v.setAttribute\("partition","([^"]+)"\)/)[1];
  assert(part.startsWith('persist:'));assert.equal(selected,part);assert.match(page,/const blankWeb=\$\("#web"\).cloneNode\(false\)/);
  for(const perm of ['fullscreen','media','geolocation','notifications']){assert.equal(checker(null,perm),perm==='fullscreen');handler(null,perm,v=>assert.equal(v,perm==='fullscreen'))}
  const {links,opens}=setup({},true);links.fromDocument('https://www.youtube.com/');assert.deepEqual(opens,['https://www.youtube.com/']);
});
