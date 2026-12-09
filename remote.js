/* X-Stage mobile remote.
 * Guest: QR-paired basic controls only.
 * Owner: Google access token is sent once over the encrypted WebRTC data channel,
 * verified by the TV against Google userinfo + the TV account sub, then discarded. */
'use strict';
(function(){
  const $=id=>document.getElementById(id);
  const status=$('remote-status'),controls=$('remote-controls');
  const search=$('remote-search'),results=$('remote-results');
  const singer=$('remote-singer'),note=$('remote-note'),history=$('remote-request-history');
  const queueList=$('remote-queue-list'),queueCount=$('remote-queue-count');
  const nowTitle=$('remote-now'),nowArtist=$('remote-now-artist'),nowTime=$('remote-now-time');
  const ownerGate=$('remote-owner-gate'),ownerPanel=$('remote-owner-panel');
  const ownerStatus=$('remote-owner-status'),ownerBadge=$('remote-owner-badge');
  const roleNote=$('remote-role-note');
  // Remember the preferred Owner account and the short-lived TV pairing only.
  // Google OAuth access tokens and Owner permissions are NEVER persisted.
  const OWNER_PREF_KEY='xstage-remote-owner-preference-v1';
  const OWNER_PAIR_KEY='xstage-remote-owner-pair-v1';
  const GUEST_PAIR_KEY='xstage-remote-guest-pair-v1';
  const OWNER_REMEMBER_MS=30*24*60*60*1000;
  function rememberRead(key){
    try {
      const value=JSON.parse(localStorage.getItem(key)||'null');
      if(!value||!Number.isFinite(value.at)||value.at>Date.now()+60000||
         Date.now()-value.at>OWNER_REMEMBER_MS)return null;
      return value;
    }catch{return null;}
  }
  function rememberWrite(key,value){try{localStorage.setItem(key,JSON.stringify({...value,at:Date.now()}));}catch{}}
  function rememberClear(key){try{localStorage.removeItem(key);}catch{}}
  let rememberedOwner=rememberRead(OWNER_PREF_KEY);
  const OWNER_RESUME_KEY='xstage-remote-owner-resume-v1';
  function savedOwnerResume(){const p=rememberRead(OWNER_RESUME_KEY);return p?.hostId===hostId&&p.secret===secret&&/^[a-f0-9]{96}$/.test(p.key)?p.key:'';}
  const params=new URLSearchParams(location.hash.replace(/^#/,''));
  let hostId=params.get('p'),secret=params.get('k');
  const redirectSetup=params.get('setup')==='web',oauthStore='xstage-tv-oauth-v1';
  const randomHex=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
  let oauth=null,oauthRedirecting=false,oauthSubmitted=false;
  if(redirectSetup){
    try{
      const saved=JSON.parse(sessionStorage.getItem(oauthStore)||'null');
      oauth=saved?.p===hostId&&saved?.k===secret&&Date.now()-saved.at<300000?saved:{p:hostId,k:secret,claim:randomHex(),at:Date.now()};
      sessionStorage.setItem(oauthStore,JSON.stringify(oauth));
    }catch{}
  }
  async function beginRedirectOAuth(){
    if(oauthRedirecting)return;
    if(!oauth||!window.XSTAGE_CONFIG?.googleClientId)throw Error('ไม่พบการตั้งค่า OAuth');
    oauthRedirecting=true;
    try{
      oauth.state=randomHex();oauth.verifier=randomHex();delete oauth.code;
      sessionStorage.setItem(oauthStore,JSON.stringify(oauth));
      const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(oauth.verifier)));
      const challenge=btoa(String.fromCharCode(...digest)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
      const query=new URLSearchParams({client_id:window.XSTAGE_CONFIG.googleClientId,redirect_uri:'https://webbase-x.github.io/xstage/tv-oauth-callback.html',response_type:'code',scope:'openid email https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.readonly',access_type:'offline',prompt:'consent select_account',state:oauth.state,code_challenge:challenge,code_challenge_method:'S256'});
      location.assign('https://accounts.google.com/o/oauth2/v2/auth?'+query);
    }catch(error){oauthRedirecting=false;throw error;}
  }
  function validPair(p,k){return /^[a-z0-9_-]+$/i.test(String(p||''))&&/^[a-f0-9]{48}$/i.test(String(k||''));}
  // Reopen the bookmarked remote on the same phone without re-scanning QR
  // while the TV's ephemeral pairing key remains valid.
  if(!validPair(hostId,secret)){
    // A QR-approved Guest can reopen the remote without a Google account.
    // The TV still validates the ephemeral pairing secret on every connection.
    const pair=rememberRead(GUEST_PAIR_KEY)||(rememberedOwner?rememberRead(OWNER_PAIR_KEY):null);
    if(pair&&validPair(pair.hostId,pair.secret)){
      hostId=pair.hostId;secret=pair.secret;
      const savedFragment=new URLSearchParams({p:hostId,k:secret});
      window.history.replaceState(null,'',location.pathname+location.search+'#'+savedFragment.toString());
    }
  }
  let peer=null,conn=null,connected=false,ready=false,connectWatchdog=0,connecting=false;
  let lastNotifiedUpdateBuild=0;
  let searchTimer=null,searchReplyTimer=0,querySequence=0,activeTab='search',role='guest';
  let searchPage=0,searchMore=false,searchPending=false;
  let submitSearchPage=null;
  const recentSearchCache=new Map(); // Memory only: never store private catalog or stale request IDs on disk.
  function cacheFirstPage(query,items){
    if(!Array.isArray(items)||!items.length)return;
    recentSearchCache.delete(query);recentSearchCache.set(query,items.slice(0,5));
    while(recentSearchCache.size>24)recentSearchCache.delete(recentSearchCache.keys().next().value);
  }
  const moreSongs=document.createElement('button');
  moreSongs.type='button';moreSongs.textContent='ดูเพลงเพิ่มเติม';moreSongs.hidden=true;
  results.after(moreSongs);
  // Keep the focused search mounted and track Safari's actual usable viewport.
  // Never force focus again on network recovery or when the user closes it.
  const searchDone=$('remote-search-done'),focusRoot=document.documentElement;
  let searchFocus=false,focusFrame=0,focusScrollY=0,largestViewport=0,keyboardSeen=false;
  function syncSearchViewport(){
    focusFrame=0;if(!searchFocus)return;
    const vv=window.visualViewport,height=vv?.height||window.innerHeight;
    largestViewport=Math.max(largestViewport,height);
    if(largestViewport-height>110)keyboardSeen=true;
    if(keyboardSeen&&largestViewport-height<55&&height>window.innerHeight*.7){
      leaveSearchFocus();return;
    }
    focusRoot.style.setProperty('--remote-vv-top',Math.max(0,vv?.offsetTop||0)+'px');
    focusRoot.style.setProperty('--remote-vv-left',Math.max(0,vv?.offsetLeft||0)+'px');
    focusRoot.style.setProperty('--remote-vv-width',Math.max(1,vv?.width||window.innerWidth)+'px');
    focusRoot.style.setProperty('--remote-vv-height',Math.max(1,height)+'px');
  }
  function queueSearchViewport(){if(searchFocus&&!focusFrame)focusFrame=requestAnimationFrame(syncSearchViewport);}
  function enterSearchFocus(){
    if(searchFocus||!matchMedia('(pointer:coarse)').matches)return;
    searchFocus=true;focusScrollY=window.scrollY;keyboardSeen=false;
    largestViewport=Math.max(window.innerHeight,window.visualViewport?.height||0);
    focusRoot.classList.add('remote-search-focus');searchDone.hidden=false;
    syncSearchViewport();queueSearchViewport();
  }
  function leaveSearchFocus(){
    if(!searchFocus)return;
    searchFocus=false;keyboardSeen=false;
    if(focusFrame)cancelAnimationFrame(focusFrame);focusFrame=0;
    if(document.activeElement===search)search.blur();
    focusRoot.classList.remove('remote-search-focus');searchDone.hidden=true;
    requestAnimationFrame(()=>{if(!searchFocus)window.scrollTo(0,focusScrollY);});
  }
  search.addEventListener('focus',enterSearchFocus);
  searchDone.addEventListener('click',leaveSearchFocus);
  window.visualViewport?.addEventListener('resize',queueSearchViewport);
  window.visualViewport?.addEventListener('scroll',queueSearchViewport);
  window.addEventListener('resize',queueSearchViewport);
  search.addEventListener('keydown',event=>{if(event.key==='Escape')leaveSearchFocus();});
  function resetSearchPaging(){searchPage=0;searchMore=false;searchPending=false;submitSearchPage=null;moreSongs.hidden=true;}
  function loadMoreSongs(){if(searchMore&&!searchPending&&submitSearchPage){submitSearchPage(0);}}
  moreSongs.addEventListener('click',loadMoreSongs);
  results.addEventListener('scroll',()=>{if(results.scrollHeight-results.scrollTop-results.clientHeight<35)loadMoreSongs();},{passive:true});
  let ownerAccessToken='';
  let ownerAuthRequest=0,ownerLoginBusy=false,ownerAutoAttempted=false;
  const pendingRequests=new Map();
  let nextRequestId=0;
  let reconnectTimer=0,reconnectAttempts=0,resumeWatchdog=0,refreshSearchAfterResume=false;
  let lastQueueRendering='',lastActiveRequests='',hasActiveSnapshot=false;
  let approved=false,lastStatusAt=0,statusTimer=0,lastCatalogEpoch=null,lastCatalogCount=null,setupPromptShown=false;
  function autoStatus(){
    if(document.hidden||navigator.onLine===false||connecting)return;
    if(!approved||!conn?.open){if(!reconnectTimer)scheduleReconnect();return;}
    if(Date.now()-lastStatusAt>45000){disconnected('สถานะเวทีขาดหาย · กำลังเชื่อมต่อใหม่');return;}
    send({type:'refresh'});
  }

  const reconnectButton=document.createElement('button');
  reconnectButton.type='button';reconnectButton.textContent='↻ เชื่อมต่ออีกครั้ง';
  reconnectButton.hidden=true;status.after(reconnectButton);
  const scanLink=document.createElement('a');
  scanLink.href='#scan-qr';scanLink.textContent='📷 สแกน QR ใหม่';
  scanLink.hidden=true;reconnectButton.after(scanLink);

  const oauthButton=document.createElement('button');
  oauthButton.hidden=true;oauthButton.type='button';oauthButton.textContent='เข้าสู่ระบบ Google และเปิดรีโมท';
  scanLink.after(oauthButton);
  const launchOAuth=()=>{oauthButton.disabled=true;beginRedirectOAuth().catch(()=>{oauthButton.disabled=false;report('ไม่สามารถเปิด Google · ลองใหม่','error');});};
  oauthButton.addEventListener('click',launchOAuth);
  function clearConnectWatchdog(){if(connectWatchdog){clearTimeout(connectWatchdog);connectWatchdog=0;}}
  function armConnectWatchdog(delay=30000){
    clearConnectWatchdog();
    connectWatchdog=setTimeout(()=>{
      disconnected('การจับคู่หมดเวลา · ตรวจ QR บนจอ แล้วลองเชื่อมต่ออีกครั้ง');
    },delay);
  }
  function releaseRequest(id){
    const entry=pendingRequests.get(id);
    if(!entry)return;
    clearTimeout(entry.timer);
    entry.button.disabled=false;
    entry.button.textContent='เพิ่มเข้าคิวเพลง';
    pendingRequests.delete(id);
  }
  function resetButtons(){for(const id of [...pendingRequests.keys()])releaseRequest(id);}
  function scheduleReconnect(){
    if(reconnectTimer||!hostId||!secret||document.hidden||navigator.onLine===false||connecting)return;
    const delays=[1500,3500,8000,15000,30000];
    const wait=delays[Math.min(reconnectAttempts++,delays.length-1)];
    reconnectTimer=setTimeout(()=>{
      reconnectTimer=0;
      if(!approved&&!connecting&&document.visibilityState!=='hidden')try{connect();}catch{disconnected('เชื่อมต่อใหม่ไม่สำเร็จ');}
    },wait);
  }
  function report(message,state='info'){status.textContent=message;status.dataset.state=state;}
  // Render only current, confirmed modes. Do not turn a command into a
  // status until the host sends the next authoritative snapshot.
  function remoteModeSummary(data){
    const labels={idle:'พร้อมเล่น',loading:'กำลังเตรียมเพลง',paused:'พักเพลง',buffering:'รอการเล่น',playing:'กำลังเล่น'};
    const mode=Object.prototype.hasOwnProperty.call(labels,data.playbackMode)?data.playbackMode:
      data.playing===true?'playing':null;
    const muted=data.muted===true;
    const zero=!muted&&data.volume!==undefined&&data.volume!==null&&Number(data.volume)===0;
    const modes=[];
    if(muted||zero)modes.push(muted?'ปิดเสียง':'เสียง 0%');
    if(data.medley===true)modes.push('เมดเลย์');
    if(data.repeat===true)modes.push('วนเพลง');
    if(data.medley===false&&data.repeat===false)modes.push('ตามคิว');
    if(data.role==='owner'&&data.midiKeyboardVisible===true)modes.push('MIDI Keyboard');
    if(data.role==='owner'&&data.tvPerformance?.audioPriority===true)modes.push('เน้นเสียง');
    if(data.role==='owner'&&data.audioVoiceBudget?.limited===true)modes.push('ปรับภาระเสียงอัตโนมัติ');
    const speed=Number(data.speed);
    if(Number.isFinite(speed)&&speed>0&&Math.abs(speed-1)>.001)modes.push('ความเร็ว '+speed+'×');
    return {playback:mode?labels[mode]:'รอสถานะจากทีวี',modes:modes.join(' · '),warning:muted||zero};
  }
  function drawRemoteModes(data){
    const row=$('remote-mode-strip');if(!row)return;
    const view=remoteModeSummary(data),playback=$('remote-playback-mode'),modes=$('remote-active-modes');
    if(playback.textContent!==view.playback)playback.textContent=view.playback;
    if(modes.textContent!==view.modes)modes.textContent=view.modes;
    modes.hidden=!view.modes;
    const warning=String(view.warning);
    if(row.dataset.warning!==warning)row.dataset.warning=warning;
    row.hidden=false;
  }
  function timeLabel(value){
    const n=Number(value);if(!Number.isFinite(n)||n<0)return '--:--';
    const total=Math.floor(n),h=Math.floor(total/3600),m=String(Math.floor(total/60)%60).padStart(2,'0'),sec=String(total%60).padStart(2,'0');
    return h?String(h)+':'+m+':'+sec:m+':'+sec;
  }
  function send(msg){if(connected&&conn?.open)try{conn.send(msg);return true;}catch{}return false;}
  function control(action){send({type:'control',action});}
  function admin(action,value){if(role==='owner')send({type:'admin',action,value});}

  // Keep Drive setup inside this paired remote. Only a verified file ID is
  // sent to the TV; never forward the Picker access token.
  let grantBusy=false,grantRequest=0,grantPending=false,grantAccepted=false,grantAttempts=0,grantFileId='';
  let catalogDbFolder='',catalogOwnerEmail='',catalogPlatform='';
  const grantStatus=(message)=>{const el=$('owner-grant-status');if(el){el.hidden=!message;el.textContent=message;}};
  const grantButton=$('owner-grant-db');
  function setGrantBusy(value){grantBusy=value;if(grantButton)grantButton.disabled=value;}
  function clearGrant(){++browseSequence;closeBrowse();grantRequest++;grantPending=false;grantAccepted=false;grantAttempts=0;grantFileId='';setGrantBusy(false);grantStatus('');}
  function requestGrantedCatalog(){grantPending=true;grantAccepted=false;grantAttempts++;admin('retry-catalog',grantFileId);send({type:'refresh'});}
  let browseTimer=0,browseSequence=0;
  function closeBrowse(){
    clearTimeout(browseTimer);browseTimer=0;
    const box=$('owner-db-choices');if(box){box.hidden=true;box.replaceChildren();}
    setGrantBusy(false);
  }
  function openCatalogGrant(){
    if(grantBusy||role!=='owner'||!approved||!conn?.open)return;
    closeBrowse();setGrantBusy(true);
    const request=++browseSequence;
    grantStatus('กำลังอ่านรายการ Google Drive จากทีวีโดยตรง · ไม่ใช้ Google Picker');
    browseTimer=setTimeout(()=>{if(request!==browseSequence)return;++browseSequence;closeBrowse();grantStatus('ทีวีไม่ตอบกลับ · ลองใหม่');},30000);
    admin('browse-catalog',{request});
  }
  function showCatalogChoices(data){
    if(!grantBusy||!browseTimer||data.data?.request!==browseSequence||role!=='owner'||!approved)return;
    closeBrowse();
    if(data.ok===false){grantStatus(String(data.message||'อ่านคลังไม่สำเร็จ'));return;}
    const items=Array.isArray(data.data?.items)?data.data.items:[],kind=data.data?.kind;
    if(!items.length){grantStatus(String(data.message||'ไม่พบคลังที่บัญชีทีวีได้รับสิทธิ์'));return;}
    const box=$('owner-db-choices');if(!box)return;
    box.hidden=false;const sequence=browseSequence,channel=conn,folder=catalogDbFolder;
    for(const item of items){
      if(!/^[A-Za-z0-9_-]{5,256}$/.test(String(item.id||'')))continue;
      const button=document.createElement('button');button.type='button';button.textContent=String(item.name||item.id)+(kind==='db'&&item.size?' · '+Math.round(Number(item.size)/1048576)+' MB':'');
      button.addEventListener('click',()=>{
        if(sequence!==browseSequence||conn!==channel||role!=='owner'||!approved||catalogDbFolder!==folder)return;
        ++browseSequence;closeBrowse();
        if(kind==='root'){grantStatus('กำลังเลือกคลังหลักบนทีวี…');admin('select-library',item.id);return;}
        if(kind!=='db'||item.name!=='songs.sqlite3')return;
        grantFileId=item.id;grantAttempts=0;grantStatus('ทีวีกำลังตรวจสิทธิ์และเปิดฐานจริง…');requestGrantedCatalog();
      });box.append(button);
    }
    grantStatus(kind==='root'?'เลือกคลังหลัก Google Drive':'เลือก DB/songs.sqlite3 ที่มีอยู่จริง');
  }
  function openDirectCatalog(){
    if(grantBusy||role!=='owner'||!approved||!conn?.open)return;
    const raw=String($('owner-db-file-id')?.value||'').trim();
    const id=/^[A-Za-z0-9_-]{5,256}$/.test(raw)?raw:
      raw.match(/^https:\/\/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{5,256})(?:[/?#]|$)/)?.[1]||
      raw.match(/^https:\/\/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([A-Za-z0-9_-]{5,256})(?:[&#]|$)/)?.[1]||'';
    if(!id){grantStatus('วางลิงก์แชร์ของไฟล์ songs.sqlite3 หรือ File ID ที่ถูกต้อง');return;}
    grantRequest++;grantFileId=id;grantAttempts=0;
    grantStatus('กำลังให้ทีวีตรวจสิทธิ์และตำแหน่งไฟล์โดยตรง · ไม่ใช้ Google Picker');
    requestGrantedCatalog();
  }
  $('owner-db-direct')?.addEventListener('click',openDirectCatalog);
  grantButton?.addEventListener('click',openCatalogGrant);

  let ownerFontSignature='',ownerSettingsDragging=new Set();
  function drawOwnerSettings(settings,volume){
    const supported=settings||{};
    const font=$('owner-soundfont'),fontState=$('owner-soundfont-state');
    if(font){
      const info=supported.soundfont||{},options=Array.isArray(info.options)?info.options:[];
      const signature=JSON.stringify(options);
      if(signature!==ownerFontSignature){
        ownerFontSignature=signature;
        font.replaceChildren(...options.map(o=>new Option(String(o.label||''),String(o.value||''))));
        if(!options.length)font.append(new Option('รอรายการจากจอ TV',''));
      }
      font.disabled=!info.enabled||!options.length;
      if(options.some(o=>o.value===info.selected)&&document.activeElement!==font)font.value=info.selected;
      if(fontState)fontState.textContent=String(info.status||'');
    }
    for(const [id,key,value] of [['owner-seek','seekEnabled',supported.seek],['owner-volume','volumeEnabled',volume]]){
      const el=$(id);if(!el)continue;el.disabled=!supported[key];
      if(!ownerSettingsDragging.has(id)&&document.activeElement!==el&&Number.isFinite(Number(value)))el.value=String(value);
    }
    for(const button of document.querySelectorAll('[data-owner-menu]')){
      button.disabled=!supported.menu?.[button.dataset.admin];
      if(button.dataset.admin==='video-lyrics'&&supported.videoLyrics)button.textContent=supported.videoLyrics;
      if(button.dataset.admin==='video-original'&&supported.videoOriginal)button.textContent=supported.videoOriginal;
    }
  }
  function setRole(next,email=''){
    if(next!=='owner')clearGrant();
    role=next==='owner'?'owner':'guest';
    document.body.dataset.remoteRole=role;
    ownerGate.hidden=role==='owner';
    ownerPanel.hidden=role!=='owner';
    const accountLabel=$('owner-current-account');if(accountLabel)accountLabel.textContent=role==='owner'&&email?'บัญชี Google บนจอ: '+email:'';
    const userPermissions=$('owner-user-permissions');if(userPermissions){userPermissions.hidden=true;userPermissions.style.display='none';}
    roleNote.textContent=role==='owner'
      ? 'เจ้าของเครื่อง'
      : 'ผู้ใช้ทั่วไป';
    if(role==='owner'){
      ownerBadge.textContent='เจ้าของเครื่อง';
      ownerStatus.textContent='ยืนยันบัญชีเรียบร้อย';
    }else{
      ownerStatus.textContent='ยังไม่ได้ยืนยันสิทธิ์ผู้ดูแล';
    }
  }
  function setTab(tab){
    if(tab!=='search')leaveSearchFocus();
    activeTab=tab;
    for(const id of ['search','queue','control','owner']){
      const visible=id===tab;
      $('remote-panel-'+id).hidden=!visible;
      $('remote-tab-'+id).setAttribute('aria-selected',String(visible));
    }
    if(tab==='queue'||tab==='owner')send({type:'refresh'});
  }
  for(const id of ['search','queue','control','owner'])$('remote-tab-'+id).addEventListener('click',()=>setTab(id));
  // Keyboard accessibility for tab navigation; mobile touch stays unchanged.
  document.querySelector('.remote-tabs')?.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    const tabs=['search','queue','control','owner'];
    const current=Math.max(0,tabs.indexOf(activeTab));
    let index=current;
    if(event.key==='Home')index=0;
    else if(event.key==='End')index=tabs.length-1;
    else index=(current+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
    event.preventDefault();
    setTab(tabs[index]);$('remote-tab-'+tabs[index]).focus();
  });
  controls.hidden=true;setTab('search');setRole('guest');

  function disconnected(message){
    leaveSearchFocus();clearConnectWatchdog();clearTimeout(resumeWatchdog);resumeWatchdog=0;resetButtons();
    clearTimeout(searchTimer);clearTimeout(searchReplyTimer);querySequence++;resetSearchPaging();
    const retiredPeer=peer;peer=null;conn=null;
    try{retiredPeer?.destroy();}catch{}
    hasActiveSnapshot=false;lastActiveRequests='';lastQueueRendering='';
    const modeStrip=$('remote-mode-strip');if(modeStrip)modeStrip.hidden=true;
    connecting=false;connected=false;ready=false;approved=false;lastCatalogEpoch=null;lastCatalogCount=null;recentSearchCache.clear();setupPromptShown=false;controls.hidden=true;setRole('guest');
    ownerAuthRequest++;ownerLoginBusy=false;ownerAutoAttempted=false;discardOwnerToken();
    reconnectButton.hidden=!hostId||!secret;scanLink.hidden=false;report(message,'disconnected');
    scheduleReconnect();
  }
  function drawResults(items,append=false,preview=false){
    if(!append)results.replaceChildren();
    if(append&&(!Array.isArray(items)||!items.length))return;
    if(!Array.isArray(items)||!items.length){
      const p=document.createElement('p');p.className='remote-empty';
      p.textContent=search.value.trim()?'ไม่พบเพลงที่ตรงกับคำค้น':'พิมพ์เพื่อค้นหาเพลง';
      results.append(p);return;
    }
    for(const item of items){
      if(!Number.isSafeInteger(item.index)||item.index<0)continue;
      const row=document.createElement('article');row.className='remote-song';
      const info=document.createElement('div');info.className='remote-song-info';
      const title=document.createElement('strong');title.textContent=String(item.code||'')+' · '+String(item.title||'');
      const artist=document.createElement('small');artist.textContent=String(item.artist||'');
      const btn=document.createElement('button');btn.type='button';btn.className='remote-request-button';btn.textContent=preview?'กำลังตรวจสอบ…':'เพิ่มเข้าคิวเพลง';
      if(preview){btn.disabled=true;btn.dataset.preview='true';}
      // Preserve focus on mouse click without cancelling touch scrolling.
      btn.addEventListener('mousedown',event=>{if(searchFocus&&document.activeElement===search)event.preventDefault();});
      btn.addEventListener('click',()=>{
        if(preview)return;
        if(!ready){report('จอ TV ยังไม่พร้อม กรุณารอให้เปิดคลังเพลง');return;}
        if(!connected||!conn?.open){report('รีโมทขาดการเชื่อมต่อ กรุณาเชื่อมต่อกับจอ TV อีกครั้ง','error');return;}
        btn.disabled=true;btn.textContent='กำลังส่งขึ้นเวที…';
        const requestId=++nextRequestId;
        const timer=setTimeout(()=>{
          releaseRequest(requestId);
          report('ไม่ได้รับคำตอบการขอเพลง · ตรวจการเชื่อมต่อ แล้วลองอีกครั้ง','error');
        },18000);
        pendingRequests.set(requestId,{button:btn,timer,querySequence});
        send({type:'request',requestId,index:item.index,
          singer:String(singer.value||'ไม่ระบุชื่อ').trim().slice(0,45)||'ไม่ระบุชื่อ',
          note:String(note.value||'').trim().slice(0,90)});
      });
      info.append(title,artist);row.append(info,btn);results.append(row);
    }
  }
  function drawQueue(items,total){
    const signature=JSON.stringify([role,total,items]);
    if(signature===lastQueueRendering)return;
    lastQueueRendering=signature;
    queueCount.textContent=String(Number(total)||0);queueList.replaceChildren();
    if(!Array.isArray(items)||!items.length){
      const empty=document.createElement('p');empty.className='remote-empty';
      empty.textContent='คิวว่าง · เพลงใหม่จะเริ่มเล่นทันทีหากไม่มีเพลงกำลังเล่น';
      queueList.append(empty);return;
    }
    items.slice(0,50).forEach((song,index)=>{
      const row=document.createElement('article');row.className='remote-queue-row';
      const number=document.createElement('span');number.className='queue-number';number.textContent=String(index+1);
      const info=document.createElement('div'),title=document.createElement('strong'),subtitle=document.createElement('small');
      title.textContent=String(song?.title||song?.code||'ไม่ทราบชื่อเพลง');
      const preparation={ready:'พร้อมเล่น',loading:'กำลังเตรียม', 'disk-ready':'เตรียมไว้แล้ว'};
      subtitle.textContent=[song?.artist,song?.singer?'ผู้ขอ: '+song.singer:'',preparation[song?.preparation]].filter(Boolean).join(' · ');
      info.append(title,subtitle);row.append(number,info);
      if(role==='owner'){
        const actions=document.createElement('div');actions.className='remote-queue-actions';
        const make=(label,action,value,disabled=false)=>{
          const button=document.createElement('button');button.type='button';button.textContent=label;button.disabled=disabled;
          button.addEventListener('click',()=>admin(action,value));return button;
        };
        actions.append(
          make('▶','queue-play',{index}),
          make('↑','queue-move',{index,delta:-1},index===0),
          make('↓','queue-move',{index,delta:1},index===items.length-1),
          make('×','queue-remove',{index})
        );
        row.append(actions);
      }
      queueList.append(row);
    });
  }
  function receipt(value,id=null){
    const item=document.createElement('p');item.className='request-receipt';item.textContent=value;
    if(Number.isSafeInteger(id))item.dataset.receiptId=String(id);
    history.prepend(item);
    while(history.children.length>12)history.lastElementChild.remove();report(value);
  }
  function drawActiveRequests(items){
    const list=Array.isArray(items)?items:[];
    const signature=JSON.stringify(list);
    if(hasActiveSnapshot&&signature===lastActiveRequests)return;
    hasActiveSnapshot=true;lastActiveRequests=signature;
    history.replaceChildren();
    for(const song of list){
      const item=document.createElement('p');item.className='request-receipt';
      if(Number.isSafeInteger(song.receiptId))item.dataset.receiptId=String(song.receiptId);
      const labels={ready:'โหลดเสร็จ · พร้อมเล่น',loading:'กำลังโหลด','disk-ready':'โหลดไฟล์แล้ว · รอเตรียมเล่น',waiting:'รอโหลดถัดไป'};
      const label=song.state==='playing'?'กำลังเล่น':song.state==='paused'?'พักเพลง':song.state==='buffering'?'รอข้อมูลเสียง · ไม่ได้กดพัก':song.state==='loading'?'กำลังโหลดเพลง':labels[song.preparation]||'รอโหลดถัดไป';
      item.textContent=String(song.title||song.code||'เพลง')+' · '+label;
      history.append(item);
    }
  }
  function updatePlaybackReceipt(data){
    if(!Number.isSafeInteger(data.receiptId))return;
    const item=Array.from(history.children).find(row=>row.dataset.receiptId===String(data.receiptId));
    if(!item)return;
    if(['completed','skipped','cancelled','error'].includes(data.state)){item.remove();lastActiveRequests='';return;}
    const labels={loading:'กำลังเตรียมเพลง',playing:'กำลังเล่น',completed:'เล่นจบแล้ว',skipped:'ข้ามเพลงแล้ว',cancelled:'ยกเลิกแล้ว',blocked:'รอเริ่มเล่น',error:'เล่นไม่สำเร็จ'};
    if(!labels[data.state])return;
    item.dataset.playbackState=data.state;
    item.textContent=String(data.title||'เพลงที่ขอ')+' · '+labels[data.state]+(data.state==='error'&&data.message?' · '+String(data.message):'');
  }
  function discardOwnerToken(){
    // An already validated ephemeral Google token is immediately removed
    // from JS memory. Revoking its OAuth grant would break remembered login.
    ownerAccessToken='';
  }
  function clearRememberedOwner(){
    rememberedOwner=null;
    rememberClear(OWNER_PREF_KEY);
    rememberClear(OWNER_PAIR_KEY);rememberClear(OWNER_RESUME_KEY);
  }
  function ownerLogoutMobile(){
    // Logging out the mobile owner does NOT sign out the karaoke TV/Drive.
    ownerAuthRequest++;
    ownerLoginBusy=false;
    discardOwnerToken();
    clearRememberedOwner();
    setRole('guest');
    if(connected)send({type:'owner-signout'});
    ownerStatus.textContent='ออกจากระบบผู้ดูแลบนมือถือแล้ว · ใช้ Guest ได้ต่อ';
    report('ออกจากระบบผู้ดูแลบนมือถือแล้ว · จอ TV ยังคงเล่นเพลงได้','connected');
    setTab('owner');
  }
  $('owner-logout-mobile').addEventListener('click',ownerLogoutMobile);
  function ownerLogin({automatic=false}={}){
    if(!connected){ownerStatus.textContent='ยังไม่ได้เชื่อมต่อจอ TV';return;}
    if(ownerLoginBusy)return;
    const cfg=window.XSTAGE_CONFIG||{};
    if(!cfg.googleClientId){ownerStatus.textContent='เว็บไซต์ยังไม่ได้ตั้ง Google OAuth Web Client ID';return;}
    if(!window.google?.accounts?.oauth2?.initTokenClient){
      ownerStatus.textContent='กำลังโหลด Google Sign-In · กรุณากดอีกครั้ง';return;
    }
    ownerLoginBusy=true;
    const request=++ownerAuthRequest,activeConnection=conn;
    ownerStatus.textContent=automatic
      ?'พบผู้ดูแลที่จำไว้ · กำลังยืนยันกับ Google และจอ TV อีกครั้ง…'
      :'กำลังเปิด Google เพื่อยืนยันบัญชี…';
    const loginWatchdog=setTimeout(()=>{
      if(request!==ownerAuthRequest||!ownerLoginBusy)return;
      ownerAuthRequest++;
      ownerLoginBusy=false;
      ownerStatus.textContent='Google ยังไม่ตอบกลับ · แตะเข้าสู่ระบบเพื่อยืนยันอีกครั้ง';
    },20000);
    try{
      const client=google.accounts.oauth2.initTokenClient({
        client_id:cfg.googleClientId,
        scope:'openid email',
        callback:result=>{
          if(request!==ownerAuthRequest||conn!==activeConnection)return;
          clearTimeout(loginWatchdog);
          ownerLoginBusy=false;
          if(result?.error||!result?.access_token){
            ownerStatus.textContent=automatic
              ?'จำบัญชีผู้ดูแลไว้แล้ว · แตะเข้าสู่ระบบเพื่อยืนยันอีกครั้ง'
              :'ยืนยัน Google ไม่สำเร็จ';
            return;
          }
          ownerAccessToken=String(result.access_token);
          ownerStatus.textContent='กำลังตรวจว่าบัญชีตรงกับจอ TV…';
          send({type:'owner-auth',accessToken:ownerAccessToken});
        },
        error_callback:()=>{
          if(request!==ownerAuthRequest)return;
          clearTimeout(loginWatchdog);
          ownerLoginBusy=false;
          ownerStatus.textContent=automatic
            ?'จำบัญชีไว้แล้ว · เบราว์เซอร์ต้องให้แตะเข้าสู่ระบบอีกครั้ง'
            :'ไม่สามารถเปิด Google Sign-In ได้';
        }
      });
      // GIS OAuth may require a user gesture even when Google remembers the
      // account. If the browser blocks automatic reuse, show the login button.
      client.requestAccessToken({prompt:automatic?'':'select_account'});
    }catch(error){
      if(request!==ownerAuthRequest)return;
      clearTimeout(loginWatchdog);
      ownerLoginBusy=false;
      ownerStatus.textContent=automatic
        ?'จำบัญชีไว้แล้ว · แตะเข้าสู่ระบบเพื่อยืนยันสิทธิ์'
        :String(error?.message||'เปิด Google Sign-In ไม่สำเร็จ');
    }
  }
  function restoreOwnerLogin(){
    if(!rememberedOwner||ownerAutoAttempted||!connected)return;
    ownerAutoAttempted=true;
    ownerStatus.textContent='กำลังตรวจสิทธิ์ Owner ที่จำไว้…';
    const connectionAtStart=conn;
    // The Google GIS script is loaded with defer and may not be ready when
    // the PeerJS channel opens. Retry loading only; never loop consent popups.
    const check=(tries=0)=>{
      if(!connected||conn!==connectionAtStart||role==='owner')return;
      if(window.google?.accounts?.oauth2?.initTokenClient){ownerLogin({automatic:true});return;}
      if(tries>=20){
        ownerStatus.textContent='จำบัญชีผู้ดูแลไว้แล้ว · แตะเข้าสู่ระบบเพื่อยืนยันอีกครั้ง';
        return;
      }
      setTimeout(()=>check(tries+1),300);
    };
    check();
  }
  $('remote-owner-login').addEventListener('click',()=>ownerLogin());

  function downloadQueue(data){
    const body=JSON.stringify({schema:'xstage-remote-queue-v1',exportedAt:new Date().toISOString(),items:Array.isArray(data)?data:[]},null,2);
    const blob=new Blob([body],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download='X-Stage-Queue-'+new Date().toISOString().slice(0,10)+'.json';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  function handleMessage(data){
    if(!data||typeof data!=='object')return;
    if(data.type==='setup-oauth'&&redirectSetup&&oauth){
      armConnectWatchdog(300000);
      if(data.accepted||oauthSubmitted){oauthButton.hidden=true;report('กำลังรอทีวียืนยันบัญชี Google…','pending');return;}
      if(oauth.code){
        const code=oauth.code;delete oauth.code;sessionStorage.setItem(oauthStore,JSON.stringify(oauth));
        oauthSubmitted=true;send({type:'web-auth-code',code,verifier:oauth.verifier,claim:oauth.claim});
        report('Google อนุญาตแล้ว · กำลังเชื่อมต่อรีโมท','pending');
      }else{
        oauthButton.hidden=false;report('เข้าสู่ระบบ Google เพื่อเปิดรีโมทอัตโนมัติ','pending');
        if(!oauth.state)launchOAuth();
      }
      return;
    }
    if(data.type==='setup-verifying'){oauthButton.hidden=true;armConnectWatchdog(300000);return;}
    if(data.type==='setup-error'){oauthButton.hidden=true;report(String(data.message||'เข้าสู่ระบบไม่สำเร็จ'),'error');return;}
    if(data.type==='pending'){armConnectWatchdog(45000);report('กำลังรอจอหลักอนุมัติการเชื่อมต่อครั้งแรก…','pending');return;}
    if(data.type==='ready'){
      if(approved)return; // Duplicate ready must not demote an established Owner.
      clearConnectWatchdog();connecting=false;reconnectAttempts=0;
      connected=true;approved=true;lastStatusAt=Date.now();controls.hidden=false;reconnectButton.hidden=true;scanLink.hidden=true;setRole('guest');
      if(validPair(hostId,secret))rememberWrite(GUEST_PAIR_KEY,{hostId,secret});
      report('เชื่อมต่อแล้ว · ค้นหาเพลงและควบคุมได้ทันที','connected');
      if(search.value.trim())search.dispatchEvent(new Event('input'));else drawResults([]);
      send({type:'refresh'});
      oauthButton.hidden=true;
      // The TV can restore an account-bound Owner capability from hello.
      // Never start Google OAuth merely because the remote reconnected.
      // Owner can explicitly sign in if privileged controls are needed.
      if(rememberedOwner)ownerStatus.textContent='ใช้รีโมทได้ทันที · ยืนยัน Google เฉพาะเมื่อต้องการสิทธิ์ผู้ดูแล';
      return;
    }
    if(data.type==='role'){
      discardOwnerToken();
      ownerLoginBusy=false;
      if(data.role==='owner'){
        // Save only a validated account hint and the ephemeral QR pairing,
        // never an OAuth token or unverified Owner privilege.
        rememberedOwner={email:String(data.email||''),at:Date.now()};
        rememberWrite(OWNER_PREF_KEY,{email:String(data.email||'')});
        if(validPair(hostId,secret)){
          rememberWrite(OWNER_PAIR_KEY,{hostId,secret});
          if(/^[a-f0-9]{96}$/.test(String(data.resumeKey||'')))rememberWrite(OWNER_RESUME_KEY,{hostId,secret,key:data.resumeKey});
        }
        setRole('owner',String(data.email||''));
        if(redirectSetup){try{sessionStorage.removeItem(oauthStore);}catch{}oauth=null;window.history.replaceState(null,'',location.pathname+location.search+'#'+new URLSearchParams({p:hostId,k:secret}));}
        report('Owner ยืนยันแล้ว · จำบัญชีบนมือถือเครื่องนี้ · ออกจากระบบได้','connected');
        send({type:'refresh'});
      }else{
        if(data.signedOut||String(data.message||'').includes('ไม่ตรงกับบัญชีบนจอ'))clearRememberedOwner();
        setRole('guest');
        ownerStatus.textContent=String(data.message||'บัญชีไม่ตรงกับจอ TV');
        report(ownerStatus.textContent,data.signedOut?'connected':'error');
        send({type:'refresh'});
      }
      return;
    }
    if(data.type==='error'){report(String(data.message||'เชื่อมต่อไม่ได้'),'error');return;}
    if(data.type==='fullscreen-notice'){report(String(data.message||'ไม่สามารถเปลี่ยนโหมดจอได้'),'error');return;}
    if(data.type==='admin-result'){
      const message=String(data.message||'ดำเนินการแล้ว');
      if(data.action==='browse-catalog'){showCatalogChoices(data);return;}
      if(data.action==='retry-catalog'&&grantPending){
        if(data.ok===false){
          grantStatus('ทีวียังไม่รับคำสั่ง: '+message);
          if(grantAttempts<3&&grantFileId&&message.includes('กำลังตรวจคลัง')){
            const id=grantFileId,channel=conn;
            setTimeout(()=>{if(grantPending&&grantFileId===id&&conn===channel&&role==='owner'&&approved)requestGrantedCatalog();},4000);
          }else{grantPending=false;grantStatus('ทีวียังไม่รับคำสั่ง: '+message+' · กดตรวจฐานอีกครั้ง');}
        }else{grantAccepted=true;grantStatus('ทีวีรับคำสั่งแล้ว · กำลังเปิดฐานเพลง…');send({type:'refresh'});}
      }
      if(data.action==='export-queue'&&Array.isArray(data.data))downloadQueue(data.data);
      if(['share-library','open-user-invite','open-user-permissions'].includes(data.action))$('owner-share-status').textContent=message;
      else if(data.action==='history'){
        const box=$('owner-history-list');box.replaceChildren();
        const items=Array.isArray(data.data)?data.data:[];
        if(!items.length)box.textContent='ยังไม่มีประวัติการเล่น';
        else for(const item of items.slice(0,20)){
          const p=document.createElement('p');
          p.textContent=[item.code,item.title,item.artist].filter(Boolean).join(' · ');
          box.append(p);
        }
      }else if(data.action==='favorite-current'){
        $('owner-favorite-current').textContent=data.data?.favorite?'★ เอาเพลงปัจจุบันออกจากโปรด':'☆ เพิ่มเพลงปัจจุบันเป็นโปรด';
        report(message,data.ok===false?'error':'connected');
      }else report(message,data.ok===false?'error':'connected');
      return;
    }
    if(!connected)return;
    if(data.type==='status'){
      if(!approved)return;
      lastStatusAt=Date.now();
      clearTimeout(resumeWatchdog);resumeWatchdog=0;
      const wasReady=ready;
      ready=!!data.ready;
      const nextDbFolder=String(data.catalogDbFolder||'');
      if(catalogDbFolder&&nextDbFolder&&catalogDbFolder!==nextDbFolder)clearGrant();
      catalogDbFolder=nextDbFolder;
      catalogOwnerEmail=String(data.ownerEmail||'');
      catalogPlatform=String(data.platform||'');
      const webTools=$('owner-web-tools');if(webTools)webTools.hidden=catalogPlatform!=='web';
      if(grantButton)grantButton.hidden=catalogPlatform!=='android-tv'||ready;
      const direct=$('owner-db-direct-options');if(direct)direct.hidden=catalogPlatform!=='android-tv'||ready;
      if(grantPending&&grantAccepted&&data.ready&&Number(data.catalogCount)>0){
        grantPending=false;grantAccepted=false;grantFileId='';grantStatus('ทีวีเปิดฐานสำเร็จ · '+String(data.catalogCount)+' เพลง');setTab('search');
      }else if(grantPending&&data.catalogSetupRequired&&data.catalogMessage){
        grantStatus('ผลตรวจจากทีวี: '+String(data.catalogMessage)+' · หากไม่มีสิทธิ์ ให้ออกจาก Google บนทีวีแล้วเข้าสู่ระบบผ่าน QR แบบ Web ใหม่');
      }
      const catalogSetup=$('owner-drive-setup-status');
      if(catalogSetup)catalogSetup.textContent=ready?'คลังเพลงพร้อมใช้งาน · '+String(data.catalogCount||0)+' เพลง':data.catalogSetupRequired?(String(data.catalogMessage||'ยังไม่ได้รับสิทธิ์หรือไม่พบฐานเพลง')+' · ตรวจคลังโดยตรง หรือเข้าสู่ระบบ Web ใหม่เพื่อขอสิทธิ์อ่านไฟล์เดิม'):'กำลังตรวจคลังเพลงบนจอหลัก';
      const identity=$('owner-db-identity');
      if(identity){
        const info=data.role==='owner'&&ready?data.catalogIdentity:null;
        identity.hidden=!info;
        if(info)identity.textContent=['DB/songs.sqlite3', 'คลัง: '+String(data.libraryRoot||'—'), 'โฟลเดอร์ DB: '+String(data.catalogDbFolder||'—'), 'Revision: '+String(info.revision||info.generation||'—'), 'เพลงในดัชนี: '+String(data.catalogCount||0)].join('\n');
        else identity.textContent='';
      }
      const rootInput=$('owner-library-root');if(rootInput&&data.libraryRoot&&!rootInput.value&&document.activeElement!==rootInput)rootInput.value=data.libraryRoot;
      if(!ready&&data.catalogSetupRequired&&!setupPromptShown){setupPromptShown=true;const details=$('owner-library-details');if(details)details.open=true;setTab('owner');}
      const catalogChanged=lastCatalogEpoch!==data.catalogEpoch||lastCatalogCount!==data.catalogCount;
      if(catalogChanged||!ready)recentSearchCache.clear();
      const resumeSearch=refreshSearchAfterResume;refreshSearchAfterResume=false;
      lastCatalogEpoch=data.catalogEpoch;lastCatalogCount=data.catalogCount;
      if(Array.isArray(data.activeRequests))drawActiveRequests(data.activeRequests);
      else if(Array.isArray(data.requestStatuses))for(const item of data.requestStatuses)updatePlaybackReceipt(item);
      if(search.value.trim()&&ready&&(!wasReady||catalogChanged||resumeSearch))search.dispatchEvent(new Event('input'));
      if(!ready&&search.value.trim())results.textContent='รอจอหลักเปิดคลังเพลงก่อนค้นหา';
      if(data.role==='owner'&&role!=='owner')setRole('owner',String(data.ownerEmail||''));
      if(data.role!=='owner'&&role==='owner')setRole('guest');
      const accountLabel=$('owner-current-account');if(accountLabel)accountLabel.textContent=role==='owner'&&data.ownerEmail?'บัญชี Google บนจอ: '+String(data.ownerEmail):'';
      const userPermissions=$('owner-user-permissions');if(userPermissions){
        const allowed=role==='owner'&&data.canManageLibraryUsers===true;
        userPermissions.hidden=!allowed;userPermissions.style.display=allowed?'grid':'none';
      }
      for(const [id,visible,available] of [['owner-stage-keyboard',data.keyboardVisible,true],['owner-midi-keyboard',data.midiKeyboardEnabled??data.midiKeyboardVisible,data.midiKeyboardAvailable]]){
        const b=$(id);if(!b)continue;
        b.disabled=role!=='owner'||!available;
        b.setAttribute('aria-pressed',String(!!visible));
        if(id==='owner-midi-keyboard'){b.setAttribute('aria-checked',String(!!visible));b.textContent='MIDI Keyboard · '+(visible?'ON':'OFF');}
        else b.textContent=(visible?'ซ่อน':'แสดง')+'แป้นพิมพ์ค้นหาบนเวที';
      }
      const stagePop=$('owner-stage-pop');
      if(stagePop){
        const androidTv=data.platform==='android-tv';
        stagePop.disabled=androidTv;
        stagePop.textContent=androidTv?'จอร้องแยก · PC Web เท่านั้น':'จอร้องแยก';
      }
      const perms=data.permissions||{};
      $('remote-search').disabled=perms.search===false;
      if(perms.search===false){results.replaceChildren();results.textContent='จอ TV ปิดการค้นหาเพลง';}
      document.querySelectorAll('.remote-request-button').forEach(b=>b.disabled=b.dataset.preview==='true'||perms.request===false);
      for(const [id,key] of [['remote-playpause','playpause'],['remote-vol-down','volume-down'],['remote-vol-up','volume-up'],['remote-mute','mute']]){
        $(id).disabled=perms[key]===false;
      }
      drawRemoteModes(data);
      nowTitle.textContent=String(data.now?.title||'ยังไม่ได้เลือกเพลง');
      nowArtist.textContent=String(data.now?.artist||'X-Stage Karaoke');
      nowTime.textContent=timeLabel(data.currentTime)+' / '+timeLabel(data.duration);
      if(Array.isArray(data.queue))drawQueue(data.queue,data.queueCount);
      $('remote-playpause').textContent=data.playing?'⏸ พัก':'▶ เล่น';
      const target=$('remote-volume-target');if(target)target.textContent=data.volumeTarget==='tv'?'ระดับเสียง TV':'ระดับเสียงคาราโอเกะ';
      const volumeText=String(Math.round(Number(data.volume)||0))+'%';
      $('remote-volume-label').textContent=data.muted?'ปิดเสียง · '+volumeText:volumeText;
      const mute=$('remote-mute');mute.setAttribute('aria-pressed',String(!!data.muted));mute.textContent=data.muted?'🔇 เปิดเสียง':'🔊 ปิดเสียง';
      if(role==='owner'){
        drawOwnerSettings(data.ownerSettings,data.appVolume??data.volume);
        if($('owner-midi-key'))$('owner-midi-key').textContent=String(data.midiKey||'คีย์ —');
        for(const button of document.querySelectorAll('[data-admin="midi-key-down"],[data-admin="midi-key-up"]'))button.disabled=!data.midiKeyEnabled;
        $('owner-medley').setAttribute('aria-pressed',String(!!data.medley));
        $('owner-medley').textContent=data.medley?'♫ ปิดเมดเลย์':'♫ เปิดเมดเลย์';
        $('owner-repeat').setAttribute('aria-pressed',String(!!data.repeat));
        $('owner-repeat').textContent=data.repeat?'⇄ ปิดวนเพลง':'⇄ เปิดวนเพลง';
        if(data.speed)$('owner-speed').value=String(data.speed);
        if(data.eqPreset&&[...$('owner-eq-preset').options].some(o=>o.value===data.eqPreset))$('owner-eq-preset').value=data.eqPreset;
        const perf=data.tvPerformance,perfSelect=$('owner-tv-performance'),perfStatus=$('owner-tv-performance-state');
        if(perfSelect){perfSelect.disabled=!perf;if(perf&&['auto','audio'].includes(perf.mode))perfSelect.value=perf.mode;}
        if(perfStatus)perfStatus.textContent=perf?`${perf.visualsDisabled?'หน้าจอ TV แบบประหยัดทรัพยากร':perf.audioPriority?'เน้นเสียง · พักกราฟิก':'กราฟิกตามปกติ'} · รอข้อมูล ${Number(perf.bufferEvents)||0} ครั้ง / ${((Number(perf.bufferMs)||0)/1000).toFixed(1)} วินาที`:'ใช้ได้เฉพาะ TV รุ่นที่รองรับ';
        const direct=!!data.nativeAudioDirect;
        const eqSelect=$('owner-eq-preset');
        eqSelect.disabled=direct||!data.eqActive;
        for(const button of document.querySelectorAll('[data-admin="eq-reset"],[data-admin="eq-bypass"]'))button.disabled=direct||!data.eqActive;
        $('owner-eq-state').textContent=direct
          ? 'ANDROID DIRECT · เสียงออกลำโพงตรง · มิเตอร์แสดงผลเท่านั้น'+
            (data.nativeMeterStatus==='unsupported'?' · WebView ไม่รองรับมิเตอร์สด':'')
          : 'เสียงต้นฉบับไม่ผ่าน EQ · มิเตอร์แสดงผลอย่างเดียว';
        const visual=data.visualSettings||{};
        if(visual.background&&[...$('owner-background').options].some(o=>o.value===visual.background))$('owner-background').value=visual.background;
        if(visual.brandTheme&&[...$('owner-brand-theme').options].some(o=>o.value===visual.brandTheme))$('owner-brand-theme').value=visual.brandTheme;
        if(visual.lyricScale)$('owner-lyric-scale').value=String(visual.lyricScale);
        if(/^#[0-9a-f]{6}$/i.test(String(visual.lyricColor||'')))$('owner-lyric-color').value=String(visual.lyricColor);
        $('remote-qr-state').textContent=data.pairingPaused?'QR แสดงอยู่ · พักรับผู้ใช้ใหม่':'QR แสดงถาวร · เปิดรับผู้ใช้ใหม่';
        const updateButton=$('owner-update');
        if(updateButton){
          const release=data.updateAvailable;
          const build=Number(release?.build)||0;
          updateButton.textContent=build
            ?'อัปเดต X-Stage v'+String(release.version||'')+' · Build '+build
            :'ตรวจสอบ / อัปเดต X-Stage';
          updateButton.title=String(data.updateStatus||'ตรวจสอบเวอร์ชันล่าสุด');
          if(build>0&&build!==lastNotifiedUpdateBuild){
            lastNotifiedUpdateBuild=build;
            receipt('มี X-Stage v'+String(release.version||'')+' (Build '+build+') ใหม่ · กดอัปเดตเมื่อต้องการ ไม่ตัดเพลงที่กำลังเล่น');
          }
        }
        $('owner-qr-pause').disabled=!!data.pairingPaused;
        $('owner-qr-resume').disabled=!data.pairingPaused;
      }
      if(!ready&&!status.textContent.includes('ยังไม่พร้อม'))report('เชื่อมต่อแล้ว · รอจอ TV เปิดคลัง Google Drive','connected');
    }else if(data.type==='results'){
      if(String(data.query||'')!==search.value.trim().slice(0,70).toLocaleLowerCase('th'))return;
      if(Number.isSafeInteger(data.querySequence)&&data.querySequence!==querySequence)return;
      if(Number.isSafeInteger(data.page)&&data.page!==searchPage)return;
      if(!searchPending)return;
      clearTimeout(searchReplyTimer);searchReplyTimer=0;
      if(data.retryAfter){searchReplyTimer=setTimeout(()=>submitSearchPage?.(0),Math.max(250,Math.min(1000,Number(data.retryAfter)||250)));return;}
      searchPending=false;
      if(data.reset){search.dispatchEvent(new Event('input'));return;}
      if(data.notReady){ready=false;resetSearchPaging();results.textContent='รอจอหลักเปิดคลังเพลง · ระบบจะค้นหาให้อัตโนมัติ';return;}
      if(data.searchError){if(searchPage===0)results.textContent=String(data.searchError);else report(String(data.searchError),'error');moreSongs.disabled=false;return;}
      if(searchPage===0)cacheFirstPage(String(data.query||''),data.items);
      drawResults(data.items,searchPage>0);
      searchMore=!!data.hasMore;searchPage++;
      moreSongs.hidden=!searchMore;moreSongs.disabled=false;
      moreSongs.textContent='ดูเพลงเพิ่มเติม';
    }else if(data.type==='request-received'){
      const pending=Number.isSafeInteger(data.requestId)?pendingRequests.get(data.requestId):null;
      if(Number.isSafeInteger(data.requestId))releaseRequest(data.requestId);
      else resetButtons();
      // A delayed receipt must not erase the next song the user is typing.
      if(pending?.querySequence===querySequence){clearTimeout(searchTimer);clearTimeout(searchReplyTimer);querySequence++;resetSearchPaging();search.value='';results.replaceChildren();if(typeof leaveSearchFocus==='function')leaveSearchFocus();}
      const outcome=data.result==='starting'||data.result==='playing'?'กำลังเตรียมเปิดบนเวที (รอผลเล่นจริง)':'เพิ่มท้ายคิวแล้ว';
      if(hasActiveSnapshot)report('รับคำขอเพลง '+String(data.title||'')+' แล้ว · '+outcome,'connected');
      else receipt('รับคำขอเพลง '+String(data.title||'')+' แล้ว · '+outcome,data.id);send({type:'refresh'});
    }else if(data.type==='playback-status'){
      updatePlaybackReceipt(data);
      const title=String(data.title||'เพลงที่เลือก');
      const message=String(data.message||'');
      if(data.state==='loading')report('จอ TV กำลังโหลดเพลง '+title+' จาก Drive…','connected');
      else if(data.state==='playing')report('▶ เริ่มเล่นบนเวทีแล้ว · '+title,'connected');
      else if(data.state==='completed')report('เล่นจบแล้ว · '+title,'connected');
      else if(data.state==='skipped'||data.state==='cancelled')report((data.state==='skipped'?'ข้ามเพลง · ':'ยกเลิกเพลง · ')+title,'connected');
      else if(data.state==='blocked'||data.state==='error'){
        report('เล่นเพลง '+title+' ไม่สำเร็จบนจอ TV · '+(message||'โปรดตรวจสอบระบบเสียงและสิทธิ์ไฟล์'),'error');
        report('ไม่สามารถเล่นเพลงบนจอ TV · '+(message||'กรุณาตรวจสอบระบบเสียง'),'error');
      }
    }else if(data.type==='request-error'){
      if(Number.isSafeInteger(data.requestId))releaseRequest(data.requestId);
      else resetButtons();
      report(String(data.message||'ขอเพลงไม่สำเร็จ'),'error');
    }
  }

  search.addEventListener('input',()=>{
    clearTimeout(searchTimer);clearTimeout(searchReplyTimer);resetSearchPaging();
    const term=search.value.trim().toLocaleLowerCase('th');
    if(!term){querySequence++;results.replaceChildren();return;}
    if(!ready){querySequence++;results.textContent='รอจอหลักเปิดคลังเพลง · ระบบจะค้นหาให้อัตโนมัติ';return;}
    const cached=recentSearchCache.get(term.slice(0,70));
    if(cached)drawResults(cached,false,true);else results.textContent='กำลังค้นหาเพลง…';
    const n=++querySequence;
    let deadline=0,deadlinePage=-1;
    const submit=(attempt=0)=>{
      if(n!==querySequence||!ready||!approved)return;
      if(document.hidden){results.textContent='พักการค้นหาชั่วคราว · จะค้นหาใหม่เมื่อกลับมา';return;}
      if(deadlinePage!==searchPage){deadlinePage=searchPage;deadline=Date.now()+18000;}
      if(Date.now()>=deadline){searchPending=false;moreSongs.disabled=false;report('จอหลักยังค้นหาไม่เสร็จ · ลองค้นหาใหม่','error');if(searchPage===0)results.textContent='ค้นหาไม่สำเร็จชั่วคราว · ลองใหม่';return;}
      searchPending=true;moreSongs.disabled=true;
      if(!send({type:'search',query:term.slice(0,70),querySequence:n,page:searchPage})){
        disconnected('การเชื่อมต่อสะดุด · จะค้นหาคำเดิมเมื่อเชื่อมต่อใหม่');return;
      }
      searchReplyTimer=setTimeout(()=>{
        if(n!==querySequence)return;
        if(attempt<2){if(searchPage===0)results.textContent='จอหลักตอบช้า · กำลังค้นหาอีกครั้ง…';submit(attempt+1);}
        else{searchPending=false;moreSongs.disabled=false;const message='จอหลักยังไม่ตอบการค้นหา · แตะเพื่อค้นหาอีกครั้ง';if(searchPage===0)results.textContent=message;else report(message,'error');}
      },6000);
    };
    submitSearchPage=submit;
    searchTimer=setTimeout(()=>submit(),180);
  });
  search.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing){event.preventDefault();search.dispatchEvent(new Event('input'));}});
  for(const [id,action] of [['remote-playpause','playpause'],['remote-vol-down','volume-down'],['remote-vol-up','volume-up'],['remote-mute','mute']])
    $(id).addEventListener('click',()=>control(action));

  for(const [id,action] of [['owner-stage-keyboard','keyboard'],['owner-midi-keyboard','midi-keyboard-visible']]){
    $(id)?.addEventListener('click',()=>{const b=$(id);admin(action,b.getAttribute('aria-pressed')!=='true');});
  }
  document.querySelectorAll('[data-admin]').forEach(button=>button.addEventListener('click',()=>{
    if(button.dataset.admin==='retry-catalog'&&grantFileId){grantAttempts=0;grantStatus('กำลังตรวจไฟล์ที่เลือกบนทีวี…');requestGrantedCatalog();return;}
    admin(button.dataset.admin);
  }));
  $('owner-select-library')?.addEventListener('click',()=>{const value=String($('owner-library-root')?.value||'').trim();if(!value){report('ระบุลิงก์หรือ Folder ID ของคลังหลัก','error');return;}admin('select-library',value);});
  $('owner-soundfont')?.addEventListener('change',()=>admin('soundfont-select',$('owner-soundfont').value));
  for(const [id,action] of [['owner-seek','seek-position'],['owner-volume','volume-set']]){
    const el=$(id);if(!el)continue;
    el.addEventListener('pointerdown',()=>ownerSettingsDragging.add(id));
    el.addEventListener('pointercancel',()=>ownerSettingsDragging.delete(id));
    el.addEventListener('pointerup',()=>ownerSettingsDragging.delete(id));
    el.addEventListener('blur',()=>ownerSettingsDragging.delete(id));
    el.addEventListener('change',()=>{ownerSettingsDragging.delete(id);admin(action,Number(el.value));});
  }
  $('owner-tv-performance')?.addEventListener('change',()=>admin('tv-performance',$('owner-tv-performance').value));
  $('owner-speed').addEventListener('change',()=>admin('speed',$('owner-speed').value));
  $('owner-eq-preset').addEventListener('change',()=>admin('eq-preset',$('owner-eq-preset').value));
  $('owner-background').addEventListener('change',()=>admin('visual-background',$('owner-background').value));
  $('owner-brand-theme').addEventListener('change',()=>admin('visual-brand-theme',$('owner-brand-theme').value));
  $('owner-lyric-scale').addEventListener('change',()=>admin('visual-lyric-scale',$('owner-lyric-scale').value));
  $('owner-lyric-color').addEventListener('change',()=>admin('visual-lyric-color',$('owner-lyric-color').value));
  $('owner-history').addEventListener('click',()=>admin('history'));
  $('owner-favorite-current').addEventListener('click',()=>admin('favorite-current'));
  $('owner-qr-pause').addEventListener('click',()=>admin('qr-pause'));
  $('owner-qr-resume').addEventListener('click',()=>admin('qr-resume'));
  $('owner-export-queue').addEventListener('click',()=>admin('export-queue'));
  $('owner-import-queue').addEventListener('click',()=>$('owner-import-file').click());
  $('owner-import-file').addEventListener('change',async()=>{
    const file=$('owner-import-file').files?.[0];if(!file)return;
    try{
      const parsed=JSON.parse(await file.text());
      const items=Array.isArray(parsed)?parsed:Array.isArray(parsed?.items)?parsed.items:[];
      admin('import-queue',items.slice(0,150).map(item=>({code:String(item?.code||''),title:String(item?.title||''),artist:String(item?.artist||'')})));
    }catch{report('ไฟล์คิวไม่ถูกต้อง','error');}
    $('owner-import-file').value='';
  });
  $('owner-share').addEventListener('click',()=>{admin('open-user-invite');});
  $('owner-manage-users').addEventListener('click',()=>{admin('open-user-permissions');});
  $('owner-switch-google').addEventListener('click',()=>{
    if(confirm('สลับบัญชี Google บน TV และยืนยันบัญชีใหม่ผ่าน QR หรือไม่?'))admin('switch-google-account');
  });

  $('owner-about').addEventListener('click',()=>{
    const release=window.XSTAGE_RELEASE||{};
    alert('X-Stage Karaoke Online\nเวอร์ชัน '+String(release.version||'')+' · Build '+String(release.build||'')+'\nรีโมท Owner · บัญชี Google เดียวกับจอ TV');
  });

  scanLink.addEventListener('click',async event=>{
    event.preventDefault();
    if(!navigator.mediaDevices?.getUserMedia||typeof BarcodeDetector==='undefined'){
      report('เบราว์เซอร์นี้ยังไม่รองรับสแกน QR ด้วยกล้อง กรุณาใช้กล้องมือถือสแกน QR บนจอ TV');return;
    }
    let stream;const video=document.createElement('video');video.autoplay=true;video.playsInline=true;
    video.style.cssText='display:block;width:100%;max-height:250px;margin:10px 0;border-radius:10px';
    const stop=document.createElement('button');stop.type='button';stop.textContent='ปิดกล้อง';scanLink.after(video,stop);
    let active=true;const close=()=>{active=false;stream?.getTracks().forEach(track=>track.stop());video.remove();stop.remove();};
    stop.addEventListener('click',close);
    try{
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});video.srcObject=stream;await video.play();
      const detector=new BarcodeDetector({formats:['qr_code']});
      const check=async()=>{
        if(!active)return;
        try{
          for(const code of await detector.detect(video)){
            const url=new URL(code.rawValue,location.href),parsed=new URLSearchParams(url.hash.replace(/^#/,''));
            if(url.origin===location.origin&&url.pathname.endsWith('/remote.html')&&/^[a-f0-9]{48}$/i.test(parsed.get('k')||'')&&/^[a-z0-9_-]+$/i.test(parsed.get('p')||'')){
              close();location.assign(url.href);return;
            }
          }
        }catch{}
        if(active)setTimeout(check,300);
      };check();
    }catch{close();report('ไม่สามารถเปิดกล้องได้ กรุณาตรวจสิทธิ์กล้อง');}
  });

  if(!validPair(hostId,secret)){
    scanLink.hidden=false;reconnectButton.hidden=true;report('ยังไม่มีรหัส QR · แตะ 📷 เพื่อสแกนจากจอ TV');return;
  }
  if(typeof Peer!=='function'){report('โหลดระบบจับคู่ไม่สำเร็จ กรุณาตรวจอินเทอร์เน็ต');return;}
  report('กำลังเชื่อมต่อรีโมท X-Stage…','connecting');

  function connect(force=false){
    if(navigator.onLine===false){disconnected('เครือข่ายขาด · จะเชื่อมต่อใหม่เมื่อออนไลน์');return;}
    if(connecting&&!force)return;
    connecting=true;connected=false;ready=false;approved=false;
    clearConnectWatchdog();
    if(reconnectTimer){clearTimeout(reconnectTimer);reconnectTimer=0;}
    setRole('guest');
    ownerAuthRequest++;ownerLoginBusy=false;ownerAutoAttempted=false;discardOwnerToken();
    const previous=peer;
    peer=null;conn=null; // Ignore synchronous close callbacks from retired channels.
    if(previous){try{previous.destroy();}catch{}}
    const current=new Peer();peer=current;
    armConnectWatchdog(18000);
    current.on('open',()=>{
      if(peer!==current)return;
      report('พบเซิร์ฟเวอร์รีโมท · กำลังจับคู่กับเวที…','connecting');
      const channel=current.connect(hostId,{reliable:true,serialization:'json'});
      conn=channel;
      channel.on('open',()=>{
        if(peer!==current||conn!==channel)return;
        // Do not clear the watchdog before receiving the authenticated
        // "ready" message. A WebRTC connection can open but never be approved.
        armConnectWatchdog(30000);
        connected=true;report('กำลังยืนยัน QR กับจอหลัก…','pending');
        channel.send({type:'hello',key:secret,compactStatus:true,...(redirectSetup&&oauth?{claim:oauth.claim}:{}),...(savedOwnerResume()?{resumeKey:savedOwnerResume()}:{})});
      });
      channel.on('data',message=>{
        if(peer===current&&conn===channel)handleMessage(message);
      });
      channel.on('close',()=>{
        if(peer===current&&conn===channel)disconnected('การเชื่อมต่อหลุด · กำลังลองเชื่อมต่อใหม่');
      });
      channel.on('error',()=>{
        if(peer===current&&conn===channel)disconnected('เชื่อมต่อกับเวทีไม่ได้');
      });
    });
    current.on('error',err=>{
      if(peer!==current)return;
      // Signaling transport may fail while the established WebRTC data channel works.
      if(approved&&conn?.open&&['network','disconnected','server-error','socket-error','socket-closed'].includes(String(err?.type||'')))return;
      disconnected('เครือข่ายไม่พร้อม: '+String(err?.type||'ไม่ทราบสาเหตุ'));
    });
  }
  reconnectButton.addEventListener('click',()=>{
    reconnectAttempts=0;
    try{connect(true);reconnectButton.hidden=true;report('กำลังเชื่อมต่ออีกครั้ง…','reconnecting');}
    catch{disconnected('เชื่อมต่อไม่สำเร็จ');}
  });
  // A suspended Safari data channel may report open even when it cannot
  // receive data. Only a real status reply proves the existing link is alive.
  function resumeRemote(){
    if(document.hidden||navigator.onLine===false)return;
    reconnectAttempts=0;
    if(approved&&conn?.open){
      if(resumeWatchdog)return;
      refreshSearchAfterResume=!!search.value.trim();
      const channel=conn;
      if(!send({type:'refresh'})){disconnected('กำลังคืนการเชื่อมต่อเดิม');return;}
      resumeWatchdog=setTimeout(()=>{
        resumeWatchdog=0;
        if(conn===channel)disconnected('กำลังคืนการเชื่อมต่อเดิมอัตโนมัติ');
      },4500);
    }else if(!connecting){
      try{connect();}catch{disconnected('เชื่อมต่อใหม่ไม่สำเร็จ');}
    }
  }
  window.addEventListener('online',resumeRemote);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeRemote();});
  window.addEventListener('pageshow',event=>{if(event.persisted)resumeRemote();});
  window.addEventListener('focus',resumeRemote);
  statusTimer=setInterval(autoStatus,5000);
  try{connect();}catch{disconnected('เริ่มระบบรีโมทไม่สำเร็จ');}
  window.addEventListener('beforeunload',()=>{
    clearInterval(statusTimer);clearTimeout(resumeWatchdog);clearConnectWatchdog();clearTimeout(searchTimer);clearTimeout(searchReplyTimer);resetButtons();
    if(reconnectTimer)clearTimeout(reconnectTimer);
    discardOwnerToken();try{conn?.close();peer?.destroy();}catch{}
  });
})();