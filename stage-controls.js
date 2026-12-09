/* X-Stage Online: virtual keyboard and QR-paired mobile remote.
 * Pairing credentials live only in memory/URL fragments. Guest sends no Google token.
 * Owner sends one short-lived Google access token over WebRTC for same-account verification;
 * the TV verifies it against Google userinfo and does not store it. */
'use strict';
(function(){
  const byId = id => document.getElementById(id);
  const stage = byId('stage');
  const search = byId('search');
  const keyboard = byId('virtual-keyboard');
  const kbKeys = byId('virtual-keys');
  const kbToggle = byId('toggle-keyboard');
  const kbClose = byId('virtual-close');
  const kbLang = byId('virtual-language');
  const qrToggle = byId('toggle-remote');
  const qrPanel = byId('remote-pair-panel');
  const qrClose = byId('remote-pair-close');
  let qrCanvas = byId('remote-qr');
  let qrPaintGeneration=0;
  const qrStatus = byId('remote-pair-status');
  const qrLink = byId('remote-link');
  const qrApprove = byId('remote-approve');
  const qrReject = byId('remote-reject');
  const qrEnd = byId('remote-end');
  if(!stage || !search || !keyboard || !kbKeys || !qrPanel) return;

  const layouts = {
    th: [
      ['ๆ','ไ','ำ','พ','ะ','ั','ี','ร','น','ย','บ','ล'],
      ['ฟ','ห','ก','ด','เ','้','่','า','ส','ว','ง'],
      ['ผ','ป','แ','อ','ิ','ื','ท','ม','ใ','ฝ'],
      ['๐','๑','๒','๓','๔','๕','๖','๗','๘','๙']
    ],
    en: [
      ['1','2','3','4','5','6','7','8','9','0'],
      ['q','w','e','r','t','y','u','i','o','p'],
      ['a','s','d','f','g','h','j','k','l'],
      ['z','x','c','v','b','n','m']
    ]
  };
  // Reserve exactly the space occupied by the onscreen keyboard for search results.
  function updateKeyboardHeight(){
    if(!keyboard.hidden)stage.style.setProperty('--virtual-keyboard-height',Math.ceil(keyboard.getBoundingClientRect().height)+'px');
  }
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(updateKeyboardHeight).observe(keyboard);
  let layout = 'th';
  let shift = false;
  function hideKeyboard(){
    keyboard.hidden = true;
    stage.classList.remove('keyboard-open');
    kbToggle.setAttribute('aria-expanded','false');
    kbToggle.classList.remove('active');
    search.readOnly = false;
    search.blur();
    broadcastStatus();
  }
  function showKeyboard(){
    keyboard.hidden = false;
    stage.classList.add('keyboard-open');
    kbToggle.setAttribute('aria-expanded','true');
    kbToggle.classList.add('active');
    // Prevent a second native mobile keyboard from opening on top of the built-in one.
    search.readOnly = true;
    search.focus({preventScroll:true});
    search.dispatchEvent(new Event('input',{bubbles:true}));
    updateKeyboardHeight();
    if(document.body.classList.contains('xstage-native-tv'))keyboard.querySelector('button')?.focus({preventScroll:true});
    broadcastStatus();
  }
  function editSearch(value,action){
    if(!state.token) { hideKeyboard(); return; }
    const start = Number.isInteger(search.selectionStart) ? search.selectionStart : search.value.length;
    const end = Number.isInteger(search.selectionEnd) ? search.selectionEnd : search.value.length;
    let next = search.value;
    let pos = start;
    if(action === 'clear') { next=''; pos=0; }
    else if(action === 'backspace') {
      if(end>start){ next=next.slice(0,start)+next.slice(end); }
      else if(start>0){ next=next.slice(0,start-1)+next.slice(end); pos=start-1; }
    }else{
      next=next.slice(0,start)+value+next.slice(end);
      pos=start+value.length;
    }
    search.value=next;
    search.dispatchEvent(new Event('input',{bubbles:true}));
    search.focus({preventScroll:true});
    try {search.setSelectionRange(pos,pos);}catch{}
  }
  function keyButton(text,action,cls){
    const b=document.createElement('button');
    b.type='button';b.textContent=text;b.className='virtual-key'+(cls?' '+cls:'');
    b.setAttribute('aria-label',text);
    b.addEventListener('pointerdown',e=>e.preventDefault());
    b.addEventListener('click',action);
    return b;
  }
  function drawKeyboard(){
    kbKeys.replaceChildren();
    kbLang.textContent=layout==='th'?'ภาษาไทย':'English';
    for(const letters of layouts[layout]){
      const row=document.createElement('div');row.className='virtual-key-row';
      for(const ch of letters){
        const val=layout==='en' && shift ? ch.toUpperCase() : ch;
        row.append(keyButton(val,()=>editSearch(val),'')); 
      }
      kbKeys.append(row);
    }
    const row=document.createElement('div');row.className='virtual-key-row virtual-key-actions';
    row.append(
      keyButton('TH / EN',()=>{layout=layout==='th'?'en':'th';drawKeyboard();},'wide'),
      keyButton('⇧',()=>{shift=!shift;drawKeyboard();},''),
      keyButton('เว้นวรรค',()=>editSearch(' '),'wide'),
      keyButton('↑',()=>search.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true,cancelable:true})),''),
      keyButton('↓',()=>search.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true})),''),
      keyButton('⌫',()=>editSearch('', 'backspace'),''),
      keyButton('ล้าง',()=>editSearch('', 'clear'),''),
      keyButton('Enter',()=>{
        if(!state.token)return;
        search.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
        hideKeyboard();
      },'wide key-enter')
    );
    kbKeys.append(row);
    updateKeyboardHeight();
  }
  drawKeyboard();
  kbToggle.addEventListener('click',()=>keyboard.hidden?showKeyboard():hideKeyboard());
  kbClose.addEventListener('click',hideKeyboard);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!keyboard.hidden)hideKeyboard();
  });

  let remoteLibrariesPromise=null;
  function loadRemoteScript(src,id,test){
    if(test())return Promise.resolve();
    return new Promise((resolve,reject)=>{
      const stale=document.getElementById(id);
      // A failed script never emits another load/error event. Recreate it so
      // retry can recover instead of leaving the QR at "กำลังสร้าง".
      if(stale)stale.remove();
      const script=document.createElement('script');
      script.id=id;script.src=src;script.async=true;
      let settled=false;
      const finish=error=>{
        if(settled)return;
        settled=true;clearTimeout(timer);
        script.onload=null;script.onerror=null;
        if(error){script.remove();reject(error);}
        else{script.dataset.loaded='1';resolve();}
      };
      const timer=setTimeout(()=>finish(Error('โหลดระบบรีโมทนานเกินไป')),10000);
      script.onload=()=>finish(test()?null:Error('ไลบรารีรีโมทไม่พร้อม'));
      script.onerror=()=>finish(Error('โหลดระบบรีโมทไม่สำเร็จ'));
      document.head.append(script);
    });
  }
  async function ensureRemoteLibraries(){
    if(typeof Peer==='function'&&typeof QRCode!=='undefined')return;
    remoteLibrariesPromise ||= (async()=>{
      await loadRemoteScript('./assets/vendor/peerjs.min.js?v=1257','xstage-peerjs',()=>typeof Peer==='function');
      if(typeof window.XStageEnsureQrLibrary==='function')await window.XStageEnsureQrLibrary();
      else await loadRemoteScript('./assets/vendor/qrcode.min.js?v=1257','xstage-qrcode',()=>typeof QRCode!=='undefined');
    })();
    try{await remoteLibrariesPromise;}
    catch(error){remoteLibrariesPromise=null;throw error;}
  }

  // Mobile remote security model:
  // - Guest is QR-paired and gets only basic controls.
  // - Owner must authenticate with the same Google account as the TV. The short-lived
  //   mobile access token is verified against Google userinfo, compared by immutable sub,
  //   and is never stored by the TV.
  const requestPanel=byId('remote-request-panel');
  const requestList=byId('remote-request-list');
  const requestCount=byId('remote-request-count');
  const requestToggle=byId('remote-request-toggle');
  const requestClose=byId('remote-request-close');
  const nativeTvMode=(()=>{
    try{
      if(window.XStageAndroid&&typeof window.XStageAndroid.requestGoogleLogin==='function')return window.XStageAndroid.isMobileEdition?.()!==true;
      return new URLSearchParams(location.search).get('source')==='android-tv';
    }
    catch{return false;}
  })();
  const guestPermissions={search:true,request:true,playpause:true,'volume-up':true,'volume-down':true,mute:true};
  const ownerPermissions={...guestPermissions,next:true,'cancel-current':true,'fullscreen-on':true,'fullscreen-off':true,medley:true};
  const activity=[];
  let session=null,sequence=Date.now()*1000,pairingPaused=false,fullscreenPending=false,sessionGeneration=0;

  function status(value){if(qrStatus)qrStatus.textContent=value;}
  function send(conn,data){if(conn?.open)try{conn.send(data);}catch{}}
  function randomSecret(){
    const bytes=new Uint8Array(24);crypto.getRandomValues(bytes);
    return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  }
  // Resume capability is independent of Google tokens and bound to the active
  // TV account, QR pair and a bounded rolling lifetime.
  const resumeKey='xstage-tv-remote-resume-v1',resumeTTL=30*86400000;
  function readTvPair(){
    if(!nativeTvMode||!state.accountSub)return null;
    try{
      const p=JSON.parse(localStorage.getItem(resumeKey)||'null');
      if(p?.sub!==String(state.accountSub)||!/^[-a-z0-9_]{1,128}$/i.test(p.id)||!/^[a-f0-9]{48}$/.test(p.secret)||!Array.isArray(p.owners))return null;
      p.owners=p.owners.filter(v=>Array.isArray(v)&&v.length===2&&/^[a-f0-9]{96}$/.test(String(v[0]))&&v[1]?.sub===String(state.accountSub)&&Number.isFinite(v[1]?.expires)&&v[1].expires>Date.now()).slice(-16);
      return p;
    }catch{return null;}
  }
  function persistTvPair(active=session){
    if(!nativeTvMode||!active?.peerId||!state.accountSub||!state.token)return;
    active.accountSub=String(state.accountSub);
    try{localStorage.setItem(resumeKey,JSON.stringify({sub:String(state.accountSub),id:active.peerId,secret:active.secret,
      owners:[...(active.owners||new Map())].filter(([,v])=>v.sub===String(state.accountSub)&&v.expires>Date.now()).slice(-16)}));}catch{}
  }
  function forgetTvPair(){try{localStorage.removeItem(resumeKey);}catch{}}
  function issueOwnerResume(entry){
    if(!session||!state.accountSub)return '';
    const key=randomSecret()+randomSecret();
    session.owners ||= new Map();
    if(entry.resumeKey)session.owners.delete(entry.resumeKey);
    session.owners.set(key,{sub:String(state.accountSub),expires:Date.now()+resumeTTL});
    while(session.owners.size>16)session.owners.delete(session.owners.keys().next().value);
    entry.resumeKey=key;persistTvPair();return key;
  }
  function restoreOwnerResume(entry,key){
    if(!session||!state.token||!state.accountSub||state.tokenExpiresAt<=Date.now()||!/^([a-f0-9]{96})$/.test(String(key||'')))return false;
    const saved=session.owners?.get(key);
    if(!saved||saved.expires<=Date.now()||saved.sub!==String(state.accountSub))return false;
    saved.expires=Date.now()+resumeTTL;entry.resumeKey=key;entry.ownerSub=saved.sub;entry.role='owner';
    persistTvPair();send(entry.conn,{type:'role',role:'owner',email:String(ui.account?.textContent||''),resumeKey:key});send(entry.conn,snapshot(entry));return true;
  }
  function revokeOwnerResume(entry){
    if(entry.resumeKey){
      const revoked=entry.resumeKey;session?.owners?.delete(revoked);
      for(const other of session?.connections?.values()||[]){if(other!==entry&&other.resumeKey===revoked){other.resumeKey='';other.role='guest';other.ownerAuthGeneration=(other.ownerAuthGeneration||0)+1;send(other.conn,{type:'role',role:'guest',signedOut:true,message:'สิทธิ์รีโมทถูกยกเลิกแล้ว'});}}
    }
    entry.resumeKey='';persistTvPair();
  }
  function songSummary(song){
    const preparation=state.queuePreparedCache?.has(song)?'ready':
      state.queuePreload?.song===song||state.diskQueueTask?.song===song?'loading':
      state.diskQueueReady?.has(song)?'disk-ready':'waiting';
    return {title:String(song?.title||''),artist:String(song?.artist||''),code:String(song?.code||''),singer:String(song?.queueSinger||''),receiptId:Number.isSafeInteger(song?.remoteReceiptId)?song.remoteReceiptId:null,preparation};
  }
  function entryPermissions(entry){return entry?.role==='owner'?ownerPermissions:guestPermissions;}
  // Google authorization is not equivalent to a loaded song catalog.
  function remoteCatalogReady(){
    return !!state.token&&(state.nativeCatalog?Number(state.nativeCatalog.count)>0:!!(state.catalogGeneration||state.songs?.length));
  }
  let lastRemoteCatalog=null,remoteCatalogEpoch=0;
  function remoteCatalogStatus(){
    const current=state.nativeCatalog||state.songs;
    const generation=String(state.catalogGeneration||'');
    if(!lastRemoteCatalog||lastRemoteCatalog.current!==current||lastRemoteCatalog.generation!==generation){
      lastRemoteCatalog={current,generation};remoteCatalogEpoch++;
    }
    return {ready:remoteCatalogReady(),catalogEpoch:remoteCatalogEpoch,
      catalogCount:state.nativeCatalog?Number(state.nativeCatalog.count)||0:state.songs?.length||0};
  }
  // Expose only the currently available host controls to authenticated Owner.
  const remoteMenuTargets=Object.freeze({
    'open-library':'cloud-import-open','open-favorites':'mobile-favorites',
    'open-tools':'mobile-more-tools','open-midi-keyboard':'midi-keyboard-toggle',
    'video-lyrics':'video-lyrics-toggle','video-original':'video-original-toggle',
    'soundfont-list':'xstage-soundfont-refresh'
  });
  function ownerMenuAvailable(el){return !!el&&!el.hidden&&!el.disabled;}
  function ownerSettingsState(){
    const font=byId('xstage-soundfont-select'),seek=ui.seek,volume=ui.volume;
    const menu={};
    for(const [action,id] of Object.entries(remoteMenuTargets))menu[action]=ownerMenuAvailable(byId(id));
    return {menu,seekEnabled:!!seek&&!seek.disabled,volumeEnabled:!!volume&&!volume.disabled,
      seek:Number(seek?.value)||0,
      soundfont:{selected:String(font?.value||''),enabled:!!font&&!font.disabled&&typeof font.onchange==='function',
        options:Array.from(font?.options||[]).filter(o=>o.value&&!o.disabled)
          .map(o=>({value:String(o.value),label:String(o.textContent||o.text||o.label||o.value).slice(0,180)})),
        status:String(byId('xstage-soundfont-local-status')?.textContent||byId('xstage-soundfont-scan-status')?.textContent||'').slice(0,300)},
      videoLyrics:String(byId('video-lyrics-toggle')?.textContent||''),
      videoOriginal:String(byId('video-original-toggle')?.textContent||'')};
  }
  function applyOwnerSetting(action,value){
    if(action==='soundfont-select'){
      const font=byId('xstage-soundfont-select'),next=String(value||'');
      if(!font||font.disabled||typeof font.onchange!=='function'||!Array.from(font.options||[]).some(o=>o.value===next&&!o.disabled&&next))
        throw Error('SoundFont ไม่อยู่ในรายการที่จอ TV อนุญาต');
      if(font.value!==next){font.value=next;font.dispatchEvent(new Event('change',{bubbles:true}));}
      if(font.value!==next)throw Error('จอ TV ไม่ยืนยัน SoundFont ที่เลือก');
      return 'เลือก SoundFont แล้ว · ตรวจสถานะการโหลดบนจอ TV';
    }
    if(action==='seek-position'||action==='volume-set'){
      const el=action==='seek-position'?ui.seek:ui.volume;
      const max=action==='seek-position'?1000:100,n=Number(value);
      if(!el||el.disabled||typeof value!=='number'||!Number.isInteger(n)||n<0||n>max)
        throw Error('ค่าหรือตำแหน่งการเล่นไม่พร้อม');
      if(action==='volume-set'&&typeof player!=='undefined')player.muted=false;
      el.value=String(n);el.dispatchEvent(new Event('input',{bubbles:true}));
      return 'ส่งค่าควบคุมไปยังจอ TV แล้ว';
    }
    if(Object.prototype.hasOwnProperty.call(remoteMenuTargets,action)){
      const el=byId(remoteMenuTargets[action]);
      if(!ownerMenuAvailable(el))throw Error('เมนูนี้ยังไม่พร้อมบนจอ TV');
      el.click();return action==='soundfont-list'?'กำลังตรวจรายการ SoundFont':'เปิดเมนู / ส่งคำสั่งบนจอ TV แล้ว';
    }
    return null;
  }
  // The HTML audio element is deliberately paused during live MIDI. Read
  // the shared transport proxy, not the backing element, for every status.
  function remotePlaybackState(state,transport){
    if(state.loading)return 'loading';
    if(!state.current||state.userStopped||transport.ended)return 'idle';
    if(state.userPaused)return 'paused';
    if(transport.paused||!transport.src)return 'buffering';
    return 'playing';
  }
  function readTvVolume(){
    if(!nativeTvMode)return null;
    try{
      const bridge=window.XStageAndroid;
      if(typeof bridge?.getTvVolumeState!=='function'||typeof bridge?.adjustTvVolume!=='function')return null;
      const v=JSON.parse(bridge.getTvVolumeState());
      if(v.supported!==true||!Number.isInteger(v.current)||!Number.isInteger(v.max)||v.max<=0||
        v.current<0||v.current>v.max||typeof v.muted!=='boolean')return null;
      return {volume:Math.round(v.current*100/v.max),muted:v.muted,volumeStep:v.current,volumeMax:v.max};
    }catch{return null;}
  }
  function remoteVolumeState(appVolume,appMuted){
    const tv=readTvVolume();
    return {volume:appVolume,muted:!!appMuted,volumeTarget:'karaoke',appVolume,appMuted:!!appMuted,
      ...(tv?{...tv,volumeTarget:'tv'}:{})};
  }
  function routeTvVolume(action){
    if(!['volume-up','volume-down','mute'].includes(action)||!readTvVolume())return null;
    try{return window.XStageAndroid.adjustTvVolume(action)===true;}catch{return false;}
  }
  function snapshot(entry){
    const transport=typeof player!=='undefined'?player:ui.player;
    const duration=Number.isFinite(transport.duration)?transport.duration:Number(state.current?.duration)||0;
    const currentState=state.userPaused?'paused':transport.paused?'buffering':'playing';
    const eq=byId('xstage-eq-preset');
    return {type:'status',...remoteCatalogStatus(),role:entry?.role==='owner'?'owner':'guest',
      ownerEmail:entry?.role==='owner'?String(ui.account?.textContent||''):'',
      canManageLibraryUsers:entry?.role==='owner'&&typeof canManageLibraryUsers==='function'&&canManageLibraryUsers(),
      catalogSetupRequired:!!state.nativeCatalogSetupRequired,
      catalogMessage:entry?.role==='owner'?String(ui.libraryState?.textContent||'').slice(0,500):'',
      libraryRoot:entry?.role==='owner'?String(state.libraryRootId||''):'',
      catalogDbFolder:entry?.role==='owner'?String(state.catalogDbDirId||''):'',
      requestStatuses:activity.slice(-30).map(item=>({receiptId:item.receiptId,title:item.title,state:item.playbackState})),
      activeRequests:[...(state.loading&&state.preparingSong?[{...songSummary(state.preparingSong),state:'loading'}]:
        state.current&&!transport.ended&&!state.userStopped?[{...songSummary(state.current),state:currentState}]:[]),
        ...state.queue.slice(0,150).map(song=>({...songSummary(song),state:'queued'}))],
      catalogIdentity:entry?.role==='owner'&&remoteCatalogReady()?{generation:String(state.catalogGeneration||''),revision:String(state.nativeCatalog?.revision||''),disk:!!state.nativeCatalog}:null,
      platform:nativeTvMode?'android-tv':'web',playbackMode:remotePlaybackState(state,transport),
      playing:!!transport.src&&!transport.paused&&!transport.ended&&!state.userStopped,now:songSummary(state.loading?state.preparingSong:state.current),
      queue:state.queue.slice(0,150).map(songSummary),queueCount:state.queue.length,
      ...remoteVolumeState(Math.round(Number(ui.volume.value)||0),transport.muted),medley:!!state.medley,
      midiKey:String(ui.songKey?.textContent||"คีย์ —"),midiKeyEnabled:entry?.role==="owner"&&!!byId("midi-key-up")&&!byId("midi-key-up").disabled,
      repeat:!!ui.repeat?.checked,speed:Number(ui.speed?.value)||1,eqPreset:String(eq?.value||'auto'),eqActive:!!window.XStageEqIsActive?.(),
      tvPerformance:entry?.role==='owner'?window.XStageTvPerformance?.status?.()||null:null,
      audioVoiceBudget:entry?.role==='owner'?state.liveMidiPlayback?.audioBudget?.()||null:null,
      nativeAudioDirect:!!window.XStageNativeAudioBypass?.(),nativeMeterStatus:window.XStageNativeMeterStatus?.()?.status||'',
      ownerSettings:entry?.role==='owner'?ownerSettingsState():null,
      visualSettings:entry?.role==='owner'&&typeof window.XStageRemoteVisualSettings==='function'?window.XStageRemoteVisualSettings('state'):null,
      updateAvailable:entry?.role==='owner'?(state.nativeUpdateAvailable||state.updateAvailable||null):null,
      updateStatus:entry?.role==='owner'?String(state.nativeUpdateStatus||''):'',
      currentTime:Number.isFinite(transport.currentTime)?transport.currentTime:0,
      duration:Number.isFinite(duration)?duration:0,fullscreen:document.fullscreenElement===stage,
      keyboardVisible:entry?.role==='owner'&&!keyboard.hidden,
      midiKeyboardVisible:entry?.role==='owner'&&!!byId('midi-keyboard-panel')&&!byId('midi-keyboard-panel').hidden&&!byId('midi-keyboard-panel').classList?.contains('midi-tv-no-space'),
      midiKeyboardAvailable:entry?.role==='owner'&&!!byId('midi-keyboard-panel'),
      midiKeyboardEnabled:entry?.role==='owner'&&!!(window.XStageMIDIPiano?.isEnabled?.()??(byId('midi-keyboard-panel')&&!byId('midi-keyboard-panel').hidden)),
      fullscreenPending,pairingPaused,permissions:{...entryPermissions(entry)}};
  }
  // Reap abandoned channels so repeated mobile sleep/reconnect cannot fill the 12-slot limit.
  function pruneRemoteConnections(active,now=Date.now()){
    for(const [conn,entry] of active.connections){
      const ttl=entry.approved?120000:entry.setupHello?300000:60000;
      if(now-entry.lastSeenAt>ttl){active.connections.delete(conn);try{conn.close();}catch{}}
    }
  }
  function compactPeriodicStatus(entry,packet,now=Date.now()){
    if(!entry.compactStatus)return packet;
    const signature=JSON.stringify([packet.role,packet.queueCount,packet.queue,packet.activeRequests,packet.requestStatuses]);
    if(signature!==entry.lastQueueSignature||now-(entry.lastFullQueueAt||0)>=10000){
      entry.lastQueueSignature=signature;entry.lastFullQueueAt=now;return packet;
    }
    const compact={...packet};delete compact.queue;delete compact.activeRequests;delete compact.requestStatuses;
    return compact;
  }
  function broadcastStatus(){
    if(!session)return;
    pruneRemoteConnections(session);
    for(const entry of session.connections.values()){
      if(!entry.approved&&entry.setupHello&&session.webLogin&&redirectAccountReady()){
        approveEntry(entry);
        promoteRedirectOwner(entry,entry.loginClaim);
      }else if(entry.approved){
        if(entry.role==='owner'&&entry.ownerSub!==String(state.accountSub||'')){revokeOwnerResume(entry);entry.role='guest';send(entry.conn,{type:'role',role:'guest',signedOut:true,message:'บัญชี Google บนจอเปลี่ยนแล้ว'});}
        send(entry.conn,compactPeriodicStatus(entry,snapshot(entry)));
      }
    }
  }
  function hideFullscreenConfirm(){fullscreenPending=false;}
  document.addEventListener('fullscreenchange',broadcastStatus);
  async function setHostFullscreen(full,conn){
    if(full){
      if(document.fullscreenElement===stage){send(conn,snapshot([...session?.connections?.values?.()||[]].find(e=>e.conn===conn)));return;}
      if(typeof stage.requestFullscreen!=='function')send(conn,{type:'fullscreen-notice',message:'จอ TV ไม่รองรับ Fullscreen'});
      else try{await stage.requestFullscreen();}catch{send(conn,{type:'fullscreen-notice',message:'Android TV ไม่อนุญาตเปลี่ยน Fullscreen จากรีโมท'});}
    }else if(document.fullscreenElement===stage){
      try{await document.exitFullscreen();}catch{send(conn,{type:'fullscreen-notice',message:'ออกจาก Fullscreen ไม่สำเร็จ'});}
    }
    broadcastStatus();
  }
  function clearPeerSession(){
    sessionGeneration++;
    if(!session)return;
    const active=session;session=null;
    clearTimeout(active.reconnectTimer);clearTimeout(active.openTimer);
    for(const entry of active.connections.values())try{entry.conn.close();}catch{}
    try{active.peer?.destroy();}catch{}
    qrApprove.hidden=true;qrReject.hidden=true;hideFullscreenConfirm();
    qrLink.textContent='';qrLink.removeAttribute('href');qrCanvas.hidden=true;
    qrEnd.textContent='สร้าง QR ใหม่';pairingPaused=false;status('ปิดการเชื่อมต่อรีโมทแล้ว');
  }

  function redrawActivity(){
    if(!requestCount||!requestList)return;
    requestCount.textContent=String(activity.length);
    requestPanel?.classList.toggle('is-empty',activity.length===0);
    requestToggle?.setAttribute('aria-label','เพลงที่ขอจากมือถือ '+activity.length+' รายการ');
    requestList.replaceChildren();
    if(!activity.length){
      const p=document.createElement('p');
      p.textContent='ยังไม่มีคำขอเพลงจากมือถือ';
      requestList.append(p);
      return;
    }
    for(const item of activity.slice().reverse()){
      const row=document.createElement('div');row.className='request-item';
      const info=document.createElement('div');info.className='request-info';
      const title=document.createElement('strong');title.textContent=item.title;
      const by=document.createElement('small');by.textContent=item.singer+' · '+item.result+(item.note?' · '+item.note:'');
      info.append(title,by);row.append(info);requestList.append(row);
    }
  }
  function setRequestPanelOpen(open){
    if(!requestPanel)return;
    requestPanel.hidden=!open;
    requestToggle?.setAttribute('aria-expanded',String(open));
  }
  requestToggle?.addEventListener('click',()=>setRequestPanelOpen(requestPanel?.hidden));
  requestClose?.addEventListener('click',()=>setRequestPanelOpen(false));
  // Do not leave an empty or populated request card floating over the stage
  // after the owner returns to search, transport, or another mobile menu.
  document.addEventListener('pointerdown',event=>{
    if(requestPanel?.hidden||requestPanel?.contains(event.target)||
       requestToggle?.contains(event.target))return;
    setRequestPanelOpen(false);
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&requestPanel&&!requestPanel.hidden){
      setRequestPanelOpen(false);
      event.preventDefault();
    }
  });
  redrawActivity();

  function acceptRequest(conn,msg,limits){
    const requestId=Number.isSafeInteger(msg?.requestId)?msg.requestId:null;
    const reply=(type,message)=>send(conn,{type,requestId,message});
    if(!state.token){reply('request-error','จอ TV ยังไม่เปิดคลังเพลง');return;}
    if(state.queue.length>=150){reply('request-error','คิวเต็มแล้ว กรุณารอ');return;}
    if(!Number.isSafeInteger(msg.index)||msg.index<0){reply('request-error','ไม่พบเพลงที่เลือก กรุณาค้นหาใหม่');return;}
    let song;
    if(state.nativeCatalog){
      const saved=conn.xstageNativeResults;
      if(saved?.capability!==state.nativeCatalog.capability){reply('request-error','ฐานเพลงเปลี่ยน กรุณาค้นหาใหม่');return;}
      const id=saved.items.get(msg.index);
      if(id)song=catalogSongById(id);
    }else song=state.songs[msg.index];
    if(!song||!playable(song)){reply('request-error','ไม่พบเพลงที่เลือกหรือเพลงยังเล่นไม่ได้ กรุณาค้นหาใหม่');return;}
    const now=Date.now();while(limits.length&&now-limits[0]>60_000)limits.shift();
    if(limits.length>=8){reply('request-error','ขอเพลงบ่อยเกินไป กรุณารอสักครู่');return;}
    limits.push(now);
    const singerName=String(msg.singer||'ไม่ระบุชื่อ').trim().slice(0,45)||'ไม่ระบุชื่อ';
    const noteText=String(msg.note||'').trim().slice(0,90);
    const receiptId=++sequence;
    const queued={...song,queueSinger:singerName,remoteReceiptId:receiptId};
    const wasEmpty=state.queue.length===0;
    // A stalled, paused or temporarily source-less track still owns the stage.
    // Only a truly idle/finished or explicitly stopped transport may auto-start.
    const transport=typeof player!=='undefined'?player:ui.player;
    const inactive=!state.loading&&!state.preparingSong&&(!state.current||transport.ended||state.userStopped===true);
    addToQueue(queued);const playImmediately=wasEmpty&&inactive;
    activity.push({receiptId,title:song.title||song.code,singer:singerName,note:noteText,result:playImmediately?'กำลังเริ่มเล่น':'เพิ่มเข้าคิว',playbackState:playImmediately?'loading':'queued'});
    if(activity.length>30)activity.shift();redrawActivity();
    // Do not claim that the audio is playing until HTMLAudioElement.play() succeeds.
    send(conn,{type:'request-received',id:receiptId,requestId,title:String(song.title||''),result:playImmediately?'starting':'queued'});
    if(playImmediately)playNext();
    broadcastStatus();
  }

  function handleControl(conn,msg,entry){
    const now=Date.now();if(now-entry.lastControl<120)return;entry.lastControl=now;
    const action=String(msg.action||''),permissions=entryPermissions(entry);
    if(!permissions[action])return;
    const audio=typeof player!=='undefined'?player:ui.player;
    const tvVolume=routeTvVolume(action);
    if(tvVolume!==null){
      if(!tvVolume)send(conn,{type:'error',message:'Android TV ไม่อนุญาตให้ปรับระดับเสียงระบบ'});
      broadcastStatus();return;
    }
    if(action==='playpause')togglePlayback();
    else if(action==='cancel-current')cancelCurrentSong();
    else if(action==='next')playNext();
    else if(action==='volume-up'||action==='volume-down'){
      const next=Math.max(0,Math.min(100,Math.round(Number(ui.volume.value)||0)+(action==='volume-up'?5:-5)));
      audio.muted=false;ui.volume.value=String(next);ui.volume.dispatchEvent(new Event('input',{bubbles:true}));
    }else if(action==='mute')audio.muted=!audio.muted;
    else if(action==='fullscreen-on')void setHostFullscreen(true,conn);
    else if(action==='fullscreen-off')void setHostFullscreen(false,conn);
    else if(action==='medley')setMedleyMode(!state.medley);
    else return;
    broadcastStatus();
  }

  function clickHost(id){const el=byId(id);if(!el||el.disabled)return false;el.click();return true;}
  function adminResult(entry,action,ok,message,data){send(entry.conn,{type:'admin-result',action,ok,message,data});}
  function findSongForImport(item){
    const code=String(item?.code||'').trim(),title=String(item?.title||'').trim().toLocaleLowerCase('th'),artist=String(item?.artist||'').trim().toLocaleLowerCase('th');
    if(state.nativeCatalog)return catalogFindSong('',code,title,artist);
    if(code){const hit=state.songs.find(song=>String(song.code||'').trim()===code&&playable(song));if(hit)return hit;}
    if(title)return state.songs.find(song=>String(song.title||'').trim().toLocaleLowerCase('th')===title&&(!artist||String(song.artist||'').trim().toLocaleLowerCase('th')===artist)&&playable(song))||null;
    return null;
  }
  async function handleAdmin(entry,msg){
    if(entry.role!=='owner'){adminResult(entry,String(msg.action||''),false,'คำสั่งนี้ต้องยืนยันบัญชี Owner');return;}
    const action=String(msg.action||''),value=msg.value;
    try{
      if(action==='browse-catalog'){
        const request=Number(value?.request);
        if(!Number.isSafeInteger(request)||request<1)return;
        const account=String(state.accountSub||'');
        try{
          if(!nativeTvMode||!account||entry.ownerSub!==account||!state.token||state.tokenExpiresAt<=Date.now())throw Error('ต้องยืนยันบัญชี Owner เดิมอีกครั้ง');
          if(typeof window.XStageBrowseNativeCatalog!=='function')throw Error('จอหลักยังไม่รองรับการอ่านคลังโดยตรง');
          const result=await window.XStageBrowseNativeCatalog(account);
          if(entry.role!=='owner'||entry.ownerSub!==account||state.accountSub!==account||!entry.conn?.open)return;
          adminResult(entry,action,true,result.message,{...result,request});
        }catch(error){if(entry.role==='owner'&&entry.ownerSub===account&&state.accountSub===account&&entry.conn?.open)adminResult(entry,action,false,String(error.message||'อ่านคลังไม่สำเร็จ'),{request});}
        return;
      }
      if(action==='select-library'){
        if(!nativeTvMode||!state.accountSub||entry.ownerSub!==String(state.accountSub)||!state.token||state.tokenExpiresAt<=Date.now())throw Error('ต้องยืนยันบัญชี Owner เดิมอีกครั้ง');
        if(typeof window.XStageSelectNativeLibrary!=='function')throw Error('จอหลักยังไม่รองรับการเลือกคลัง');
        const name=await window.XStageSelectNativeLibrary(value,entry.ownerSub);
        adminResult(entry,action,true,'เลือกคลัง '+name+' แล้ว · กำลังตรวจฐานเพลง');return;
      }
      if(action==='retry-catalog'){
        if(!state.accountSub||entry.ownerSub!==String(state.accountSub)||!state.token||state.tokenExpiresAt<=Date.now())throw Error('ต้องยืนยันบัญชี Owner เดิมอีกครั้ง');
        const fileId=typeof value==='string'?value:'';
        if(fileId&&!/^[A-Za-z0-9_-]{5,256}$/.test(fileId))throw Error('รหัสไฟล์ DB ไม่ถูกต้อง');
        if(!window.XStageRetryNativeCatalog?.(fileId))throw Error('จอหลักกำลังตรวจคลัง หรือยังไม่พร้อม');
        adminResult(entry,action,true,'กำลังตรวจคลังเพลงบนจอหลัก');return;
      }
      if(action==='previous')clickHost('previous');
      else if(action==='restart')clickHost('restart-current');
      else if(action==='next')clickHost('next');
      else if(action==='cancel-current')clickHost('cancel-current');
      else if(action==='medley')setMedleyMode(!state.medley);
      else if(action==='repeat-toggle'){ui.repeat.checked=!ui.repeat.checked;ui.repeat.dispatchEvent(new Event('change',{bubbles:true}));}
      else if(action==='speed'){
        const allowed=['0.75','0.9','1','1.1','1.25','1.5'],next=String(value||'1');
        if(!allowed.includes(next))throw Error('ค่าความเร็วไม่ถูกต้อง');
        ui.speed.value=next;ui.speed.dispatchEvent(new Event('change',{bubbles:true}));
      }else if(action==='midi-key-down'||action==='midi-key-up'){
        if(!clickHost(action))throw Error('เพลงปัจจุบันยังไม่รองรับปรับคีย์ MIDI');
      }else if(action==='loop-a')clickHost('pc-loop-a');
      else if(action==='loop-b')clickHost('pc-loop-b');
      else if(action==='loop-clear')clickHost('pc-loop-clear');
      else if(action==='fullscreen-toggle'){
        await setHostFullscreen(document.fullscreenElement!==stage,entry.conn);
      }else if(action==='shuffle')clickHost('stage-shuffle');
      else if(action==='clear-queue'){state.queue.length=0;renderQueue();}
      else if(action==='keyboard'){
        if(value!==undefined&&typeof value!=='boolean')throw Error('สถานะแป้นพิมพ์ไม่ถูกต้อง');
        const open=typeof value==='boolean'?value:keyboard.hidden;
        if(open===keyboard.hidden){if(open)showKeyboard();else hideKeyboard();}
        adminResult(entry,action,true,open?'แสดงแป้นพิมพ์บนเวทีแล้ว':'ซ่อนแป้นพิมพ์บนเวทีแล้ว');broadcastStatus();return;
      }else if(action==='tv-performance'){
        if(!['auto','audio'].includes(value)||!window.XStageTvPerformance?.setMode?.(value))throw Error('โหมดประสิทธิภาพ TV ไม่พร้อม');
        adminResult(entry,action,true,value==='audio'?'เน้นเสียง · ปิดกราฟิกเสริม':'ปรับประสิทธิภาพอัตโนมัติ');broadcastStatus();return;
      }else if(action==='midi-keyboard-visible'){
        if(typeof value!=='boolean')throw Error('สถานะ MIDI ไม่ถูกต้อง');
        const panel=byId('midi-keyboard-panel'),trigger=byId('midi-keyboard-toggle');
        if(!panel||!trigger)throw Error('ระบบคีย์บอร์ด MIDI ไม่พร้อม');
        if(typeof window.XStageMIDIPiano?.setVisible==='function'){
          if(!window.XStageMIDIPiano.setVisible(value))throw Error('ไม่สามารถเปลี่ยนสถานะคีย์บอร์ด MIDI');
        }else{
          if(value&&trigger.hidden)throw Error('ยังไม่มีเพลง MIDI พร้อมใช้งาน');
          if(value===panel.hidden){if(value)trigger.click();else window.XStageMIDIPiano?.close();}
          if(value===panel.hidden)throw Error('ไม่สามารถเปลี่ยนสถานะคีย์บอร์ด MIDI');
        }
        adminResult(entry,action,true,value?'แสดงคีย์บอร์ด MIDI แล้ว':'ซ่อนคีย์บอร์ด MIDI แล้ว');broadcastStatus();return;
      }
      else if(action==='stage-pop')clickHost('pc-stage-pop');
      else if(action==='update'){
        if(nativeTvMode&&typeof window.XStageAndroid?.installAvailableUpdate==='function'){
          window.XStageAndroid.installAvailableUpdate();
        }else{
          if(typeof triggerImmediateVersionUpdate!=='function')throw Error('ระบบอัปเดตยังไม่พร้อม');
          await triggerImmediateVersionUpdate();
        }
      }else if(action==='queue-move'){
        const index=Number(value?.index),delta=Number(value?.delta);
        if(!Number.isInteger(index)||![-1,1].includes(delta)||index<0||index>=state.queue.length)throw Error('ตำแหน่งคิวไม่ถูกต้อง');
        const target=index+delta;if(target<0||target>=state.queue.length)throw Error('เลื่อนคิวต่อไม่ได้');
        [state.queue[index],state.queue[target]]=[state.queue[target],state.queue[index]];renderQueue();
      }else if(action==='queue-remove'){
        const index=Number(value?.index);
        if(!Number.isInteger(index)||index<0||index>=state.queue.length)throw Error('ตำแหน่งคิวไม่ถูกต้อง');
        state.queue.splice(index,1);renderQueue();
      }else if(action==='queue-play'){
        const index=Number(value?.index);
        if(!Number.isInteger(index)||index<0||index>=state.queue.length)throw Error('ตำแหน่งคิวไม่ถูกต้อง');
        const song=state.queue.splice(index,1)[0];renderQueue();if(song)await playSong(song);
      }
      else if(action==='clear-cache'){
        if(typeof window.XStageClearCache!=='function')throw Error('ระบบล้างแคชยังไม่พร้อม');
        await window.XStageClearCache();
      }
      else if(action==='logout')ui.logout?.click();
      else if(['eq-preset','eq-reset','eq-bypass'].includes(action)){
        // These controls must not report success for a visual-only meter.
        throw Error('เสียงลำโพงไม่ผ่าน EQ · ระบบแสดงระดับเสียงเท่านั้น');
      }
      else if(action==='export-queue'){
        adminResult(entry,action,true,'ส่งออกคิวไปยังมือถือแล้ว',state.queue.slice(0,150).map(songSummary));return;
      }else if(action==='import-queue'){
        const items=Array.isArray(value)?value.slice(0,150):[];let added=0,missing=0;
        for(const item of items){const song=findSongForImport(item);if(song){addToQueue({...song,queueSinger:'นำเข้าจาก Owner'});added++;}else missing++;}
        adminResult(entry,action,true,'นำเข้าคิว '+added+' เพลง'+(missing?' · ไม่พบ '+missing+' เพลง':''));broadcastStatus();return;
      }else if(action==='visual-background'||action==='visual-brand-theme'||action==='visual-lyric-scale'||action==='visual-lyric-color'){
        if(typeof window.XStageRemoteVisualSettings!=='function')throw Error('ระบบตั้งค่าเวทียังไม่พร้อม');
        const map={
          'visual-background':'background',
          'visual-brand-theme':'brand-theme',
          'visual-lyric-scale':'lyric-scale',
          'visual-lyric-color':'lyric-color'
        };
        const ok=window.XStageRemoteVisualSettings(map[action],value);
        if(ok===false)throw Error('ค่าที่ส่งมาไม่ถูกต้อง');
      }else if(action==='history'){
        const data=typeof window.XStageRemoteHistory==='function'?window.XStageRemoteHistory():[];
        adminResult(entry,action,true,'โหลดประวัติแล้ว',data);return;
      }else if(action==='favorite-current'){
        const result=typeof window.XStageToggleCurrentFavorite==='function'?window.XStageToggleCurrentFavorite():{ok:false,message:'ระบบเพลงโปรดยังไม่พร้อม'};
        adminResult(entry,action,result?.ok!==false,String(result?.message||'อัปเดตเพลงโปรดแล้ว'),result);return;
      }else if(['open-user-invite','open-user-permissions','switch-google-account'].includes(action)){
        if(!state.accountSub||entry.ownerSub!==String(state.accountSub)||!state.token||state.tokenExpiresAt<=Date.now())throw Error('ต้องยืนยันบัญชี Owner เดิมอีกครั้ง');
        if(action==='switch-google-account'){
          const button=byId('mobile-switch-google');if(!button)throw Error('จอหลักยังไม่รองรับการสลับบัญชี');
          adminResult(entry,action,true,'เปิดขั้นตอนสลับบัญชีบนจอหลักแล้ว');button.click();return;
        }
        if(typeof canManageLibraryUsers!=='function'||!canManageLibraryUsers())throw Error('เฉพาะเจ้าของคลังที่มีสิทธิ์แชร์เท่านั้น');
        openShareLibraryDialog(action==='open-user-permissions'?'manage':'invite');
        adminResult(entry,action,true,'เปิดหน้าต่างบนจอหลักแล้ว');return;
      }else if(action==='share-library'){
        const email=String(value||'').trim();
        if(typeof shareLibraryWithEmail!=='function')throw Error('ระบบแชร์คลังยังไม่พร้อม');
        const result=await shareLibraryWithEmail(email);adminResult(entry,action,true,result?.alreadyShared?'ผู้ใช้งานมีสิทธิ์โฟลเดอร์หลักอยู่แล้ว':'ให้สิทธิ์โฟลเดอร์หลักสำเร็จ · ผู้รับเข้าสู่ระบบด้วย Gmail ที่ระบุ');return;
      }else if(action==='qr-pause'){pausePairing();adminResult(entry,action,true,'พัก QR แล้ว · ผู้ใช้เดิมยังเชื่อมต่ออยู่');return;}
      else if(action==='qr-resume'){await resumePairing();adminResult(entry,action,true,'เปิด QR ใหม่แล้ว');return;}
      else {const message=applyOwnerSetting(action,value);if(!message)throw Error('ไม่รู้จักคำสั่งผู้ดูแล');adminResult(entry,action,true,message);broadcastStatus();return;}
      adminResult(entry,action,true,'ดำเนินการแล้ว');broadcastStatus();
    }catch(error){adminResult(entry,action,false,String(error?.message||'ดำเนินการไม่สำเร็จ'));}
  }

  async function verifyOwner(entry,accessToken){
    if(!entry?.approved||!entry.conn?.open)return;
    const authGeneration=(entry.ownerAuthGeneration||0)+1;
    entry.ownerAuthGeneration=authGeneration;
    const activeSession=session;
    if(!state.accountSub){send(entry.conn,{type:'role',role:'guest',message:'จอ TV ยังไม่ได้ล็อกอิน Google'});return;}
    const token=String(accessToken||'');
    if(!token||token.length>4096){send(entry.conn,{type:'role',role:'guest',message:'Google token ไม่ถูกต้อง'});return;}
    try{
      const response=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{
        headers:{Authorization:'Bearer '+token},cache:'no-store'
      });
      if(!response.ok)throw Error('Google ไม่ยืนยัน token');
      const profile=await response.json();
      // Owner logout invalidates an in-flight Google verification response.
      if(!entry.approved||!entry.conn?.open||session!==activeSession||
         entry.ownerAuthGeneration!==authGeneration)return;
      if(!profile?.sub||profile.email_verified!==true||String(profile.sub)!==String(state.accountSub)){
        entry.role='guest';send(entry.conn,{type:'role',role:'guest',message:'บัญชี Google นี้ไม่ตรงกับบัญชีบนจอ TV'});send(entry.conn,snapshot(entry));return;
      }
      entry.ownerSub=String(profile.sub);
      entry.role='owner';
      send(entry.conn,{type:'role',role:'owner',email:String(profile.email||ui.account?.textContent||''),resumeKey:issueOwnerResume(entry)});
      send(entry.conn,snapshot(entry));status('Owner ยืนยันบัญชีเดียวกับจอแล้ว');
    }catch{if(session!==activeSession||!entry.conn?.open||entry.ownerAuthGeneration!==authGeneration)return;entry.role='guest';send(entry.conn,{type:'role',role:'guest',message:'ตรวจบัญชี Google ไม่สำเร็จ กรุณาลองใหม่'});}
  }

  function approveEntry(entry){
    if(!entry?.conn?.open||!session)return;
    if(session.pending===entry)session.pending=null;
    entry.approved=true;entry.role='guest';qrApprove.hidden=true;qrReject.hidden=true;
    send(entry.conn,{type:'ready'});send(entry.conn,snapshot(entry));
    status('เชื่อมต่อมือถือ Guest แล้ว · Owner ต้องยืนยัน Google บนมือถือ');
  }

  function redirectAccountReady(){
    return !!(state.token&&state.accountSub&&state.nativeVerifiedAccountSub===state.accountSub&&state.tokenExpiresAt>Date.now());
  }
  function promoteRedirectOwner(entry,claim){
    if(!session?.webLogin||!session.loginClaim||Date.now()>session.loginExpires||
       claim!==session.loginClaim||!redirectAccountReady())return;
    // Consume the one-time proof; subsequent connections use ordinary Owner OAuth.
    session.loginClaim='';
    entry.ownerSub=String(state.accountSub);entry.role='owner';
    send(entry.conn,{type:'role',role:'owner',email:String(ui.account?.textContent||''),resumeKey:issueOwnerResume(entry)});
    send(entry.conn,snapshot(entry));
  }
  function prepareRedirectLogin(callback){
    if(!nativeTvMode||state.token)return callback('');
    void createSession(true,callback);
  }
  function cancelRedirectLogin(){if(session?.webLogin&&!redirectAccountReady())clearPeerSession();}
  async function renderSessionQr(active){
    if(!active||session!==active||pairingPaused||!active.peerId)return;
    const url=new URL('remote.html',location.href);url.search='';url.searchParams.set('v',String(window.XSTAGE_RELEASE?.build||0));url.hash='p='+encodeURIComponent(active.peerId)+'&k='+encodeURIComponent(active.secret);
    qrLink.textContent='เปิดรีโมท X-Stage บนมือถือ';qrLink.href=url.href;
    try{
      const paint=++qrPaintGeneration;
      if(nativeTvMode){
        // Render off-screen; a lost WebView canvas backing surface must
        // not erase the QR. Keep the previous image until the new one exists.
        const target=document.createElement('canvas');
        target.width=232;target.height=232;
        await QRCode.toCanvas(target,url.href,{width:232,margin:2,errorCorrectionLevel:'M'});
        if(session!==active||pairingPaused||paint!==qrPaintGeneration)return;
        const data=target.toDataURL('image/png');
        if(qrCanvas.tagName!=='IMG'){
          const image=document.createElement('img');
          image.id='remote-qr';image.alt='QR สำหรับเชื่อมต่อรีโมทมือถือ';
          image.width=232;image.height=232;image.src=data;
          qrCanvas.replaceWith(image);qrCanvas=image;
        }else if(qrCanvas.src!==data)qrCanvas.src=data;
      }else{
        qrCanvas.width=232;qrCanvas.height=232;
        await QRCode.toCanvas(qrCanvas,url.href,{width:232,margin:2,errorCorrectionLevel:'M'});
      }
      if(session!==active||pairingPaused||paint!==qrPaintGeneration)return;
      qrCanvas.hidden=false;status(nativeTvMode?'รีโมทมือถือ':'สแกน QR แล้วรออนุมัติบนจอ');
    }catch{status('สร้าง QR ไม่สำเร็จ ใช้ลิงก์รีโมทแทน');}
  }
  function pausePairing(){
    pairingPaused=true;
    qrPanel.classList.add('pairing-paused');
    status(nativeTvMode?'รีโมทมือถือ · พัก':'QR แสดงอยู่ · พักรับผู้ใช้ใหม่ชั่วคราว · ผู้ใช้เดิมยังควบคุมได้');
    broadcastStatus();
  }
  async function resumePairing(){
    if(!session){pairingPaused=false;qrPanel.classList.remove('pairing-paused');await createSession();return;}
    pairingPaused=false;qrPanel.classList.remove('pairing-paused');
    session.secret=randomSecret();session.owners?.clear();persistTvPair();await renderSessionQr(session);broadcastStatus();
  }

  function scheduleHostReconnect(active){
    if(session!==active||active.peer?.destroyed||!active.peer?.disconnected||active.reconnectTimer)return;
    if(navigator.onLine===false){status('เครือข่ายขาด · จะเชื่อมต่อรีโมทใหม่เมื่อออนไลน์');return;}
    const delays=[1000,2000,4000,8000,15000,30000];
    const wait=delays[Math.min(active.reconnectAttempts++,delays.length-1)];
    status('เซิร์ฟเวอร์จับคู่หลุด · กำลังเชื่อมต่อใหม่');
    active.reconnectTimer=setTimeout(()=>{
      active.reconnectTimer=0;
      if(session!==active||active.peer?.destroyed||!active.peer?.disconnected)return;
      if(navigator.onLine===false)return;
      try{active.peer.reconnect();}catch{scheduleHostReconnect(active);}
    },wait);
  }
  window.addEventListener('online',()=>{
    if(session?.peer?.disconnected){session.reconnectAttempts=0;scheduleHostReconnect(session);}
  });

  async function createSession(preauth=false,loginCallback=null,restore=false){
    const webLogin=preauth===true&&nativeTvMode&&!state.token;
    if(nativeTvMode&&!webLogin&&(!state.token||!state.accountSub))return;
    clearPeerSession();const generation=sessionGeneration;
    pairingPaused=false;qrPanel.classList.remove('pairing-paused');status('กำลังเตรียมระบบรีโมท…');
    try{await ensureRemoteLibraries();}catch(error){if(generation===sessionGeneration)status(error?.message||'โหลดระบบรีโมทไม่ได้ กรุณาตรวจอินเทอร์เน็ต');return;}
    if(generation!==sessionGeneration)return;
    if(typeof Peer!=='function'||typeof QRCode==='undefined'){status('ระบบรีโมทยังไม่พร้อม กรุณาตรวจอินเทอร์เน็ต');return;}
    if(!window.crypto?.getRandomValues){status('เบราว์เซอร์ไม่รองรับการเชื่อมต่ออย่างปลอดภัย');return;}
    const saved=restore&&!webLogin?readTvPair():null;
    const active={peer:null,peerId:'',secret:saved?.secret||randomSecret(),owners:new Map(saved?.owners||[]),connections:new Map(),pending:null,webLogin,loginClaim:'',loginStarted:false,loginExpires:Date.now()+300000};
    session=active;qrEnd.textContent='เปลี่ยน QR';status('กำลังติดต่อเซิร์ฟเวอร์รีโมท…');
    const peer=saved?new Peer(saved.id):new Peer();active.peer=peer;
    active.reconnectAttempts=0;active.reconnectTimer=0;
    const peerOpenTimer=active.openTimer=setTimeout(()=>{
      if(session!==active)return;status(nativeTvMode?'สร้าง QR นานเกินไป · กด MENU > สร้าง QR ใหม่':'สร้าง QR นานเกินไป · กดลองใหม่');
      try{peer.destroy();}catch{}session=null;qrEnd.textContent='ลองใหม่';
      if(nativeTvMode&&!webLogin)setTimeout(()=>{if(!session&&generation===sessionGeneration&&state.token&&navigator.onLine!==false)void createSession(false,null,true);},5000);
    },12000);
    peer.on('open',async id=>{clearTimeout(peerOpenTimer);if(session!==active)return;clearTimeout(active.reconnectTimer);active.reconnectTimer=0;active.reconnectAttempts=0;active.peerId=id;persistTvPair(active);if(webLogin&&loginCallback){const url=new URL('remote.html',location.href);url.search='';url.searchParams.set('v',String(window.XSTAGE_RELEASE?.build||0));url.hash=new URLSearchParams({p:id,k:active.secret,setup:'web'}).toString();loginCallback(url.href);}await renderSessionQr(active);});
    peer.on('connection',conn=>{
      if(session!==active||pairingPaused){conn.close();return;}
      pruneRemoteConnections(active);
      if(active.connections.size>=12){conn.close();return;}
      const entry={conn,approved:false,role:'guest',lastSeenAt:Date.now(),lastSearch:0,lastControl:0,requests:[]};
      active.connections.set(conn,entry);
      conn.on('data',msg=>{
        if(session!==active||active.connections.get(conn)!==entry||!msg||typeof msg!=='object')return;
        entry.lastSeenAt=Date.now();
        if(!entry.approved){
          if(active.webLogin&&entry.setupHello&&msg.type==='web-auth-code'){
            if(state.token||active.loginStarted||Date.now()>active.loginExpires||msg.claim!==entry.loginClaim||!/^[a-f0-9]{64}$/.test(String(msg.claim||''))||!/^[A-Za-z0-9._~/-]{10,2048}$/.test(String(msg.code||''))||!/^[a-f0-9]{64}$/.test(String(msg.verifier||''))){send(conn,{type:'setup-error',message:'รหัสเข้าสู่ระบบหมดอายุหรือใช้แล้ว · สร้าง QR ใหม่ที่ทีวี'});return;}
            active.loginClaim=entry.loginClaim;active.loginStarted=true;
            try{window.XStageAndroid.exchangeWebOAuthCode(String(msg.code),String(msg.verifier));send(conn,{type:'setup-verifying'});}catch{active.loginClaim='';send(conn,{type:'setup-error',message:'APK ไม่รองรับระบบเข้าสู่ระบบนี้'});}
            return;
          }
          if(msg.type!=='hello'||msg.key!==active.secret||pairingPaused){conn.close();return;}
          entry.compactStatus=msg.compactStatus===true;
          if(nativeTvMode&&active.webLogin&&!redirectAccountReady()){
            if(Date.now()>active.loginExpires||!/^[a-f0-9]{64}$/.test(String(msg.claim||''))){conn.close();return;}
            entry.setupHello=true;entry.loginClaim=String(msg.claim);
            send(conn,{type:'setup-oauth',accepted:active.loginClaim===entry.loginClaim});return;
          }
          if(nativeTvMode){approveEntry(entry);if(!restoreOwnerResume(entry,msg.resumeKey))promoteRedirectOwner(entry,msg.claim);return;}
          if(active.pending&&active.pending!==entry){send(conn,{type:'error',message:'จอหลักกำลังอนุมัติมือถืออีกเครื่อง'});conn.close();return;}
          active.pending=entry;qrPanel.hidden=false;stage.classList.add('remote-visible');
          qrToggle.setAttribute('aria-expanded','true');qrApprove.hidden=false;qrReject.hidden=false;
          status('มือถือขอเชื่อมต่อ · กด “อนุญาต” หนึ่งครั้ง');send(conn,{type:'pending'});return;
        }
        if(entry.role==='owner'&&entry.ownerSub!==String(state.accountSub||'')){revokeOwnerResume(entry);entry.role='guest';send(conn,{type:'role',role:'guest',message:'บัญชี Google บนจอเปลี่ยนแล้ว'});}
        if(msg.type==='owner-auth'){void verifyOwner(entry,msg.accessToken);return;}
        if(msg.type==='owner-signout'){
          entry.ownerAuthGeneration=(entry.ownerAuthGeneration||0)+1;
          revokeOwnerResume(entry);entry.role='guest';
          send(conn,{type:'role',role:'guest',signedOut:true,message:'ออกจากระบบผู้ดูแลบนมือถือแล้ว'});
          send(conn,snapshot(entry));
          return;
        }
        if(msg.type==='search'){
          const term=String(msg.query||'').trim().slice(0,70).toLocaleLowerCase('th'),items=[];
          const requestSeq=Number.isSafeInteger(msg.querySequence)?msg.querySequence:null;
          const reply=extra=>send(conn,{type:'results',items,query:term,querySequence:requestSeq,...extra});
          if(!entryPermissions(entry).search){reply({searchError:'จอ TV ปิดการค้นหาเพลง'});return;}
          // Never silently discard a query. The phone can retry the latest term.
          const now=Date.now();if(now-entry.lastSearch<100){reply({retryAfter:250});return;}entry.lastSearch=now;
          if(!remoteCatalogReady()){reply({notReady:true});return;}
          const pageNumber=Number.isSafeInteger(msg.page)&&msg.page>=0?msg.page:0;
          // New APKs can fetch each native page without blocking transport/control.
          // Preserve the legacy synchronous path for existing APK and Web.
          if(state.nativeCatalog&&typeof window!=='undefined'&&typeof window.XStageAndroid?.catalogSearchAsync==='function'){
            const catalog=state.nativeCatalog,generation=String(state.catalogGeneration||'');
            let search=entry.remoteSearch;
            if(!search||search.term!==term||search.seq!==requestSeq||search.catalog!==catalog||search.generation!==generation){
              if(pageNumber!==0){reply({page:pageNumber,reset:true});return;}
              search=entry.remoteSearch={term,seq:requestSeq,catalog,generation,page:-1,last:[],mapping:new Map(),offset:0,total:Infinity,busy:false};
              conn.xstageNativeResults={capability:catalog.capability,items:search.mapping};
            }
            if(search.busy){reply({page:pageNumber,retryAfter:250});return;}
            if(pageNumber===search.page){items.push(...search.last);reply({page:pageNumber,hasMore:search.offset<search.total});return;}
            if(pageNumber!==search.page+1){reply({page:pageNumber,reset:true});return;}
            search.busy=true;
            const valid=()=>entry.remoteSearch===search&&state.nativeCatalog===catalog&&String(state.catalogGeneration||'')===generation&&entryPermissions(entry).search&&conn.open!==false;
            // Keep one native query per remote in flight. When typing quickly,
            // wait for the obsolete read to finish rather than fill the worker.
            const previous=entry.nativeSearchWork;
            const work=(async()=>{
              if(previous)await previous.catch(()=>{});
              if(!valid()){search.busy=false;return;}
              try{
                const query=normalizeSearchText(term).slice(0,256);
                while(query&&items.length<5&&search.offset<search.total){
                  const result=await nativeRemoteSearchPage(query,search.offset);
                  if(!valid())return;
                  if(!Array.isArray(result?.songs)||!Number.isSafeInteger(Number(result.total))||Number(result.total)<0)throw Error('Invalid catalog search response');
                  const rows=result.songs;
                  search.total=Number(result.total);
                  if(!rows.length){if(search.offset<search.total)throw Error('Incomplete catalog page');search.offset=search.total;break;}
                  // Native bridge returns no more than five rows. Consume
                  // only rows actually emitted/inspected, preserving paging.
                  for(const song of rows){
                    if(items.length>=5)break;
                    search.offset++;
                    if(!playable(song))continue;
                    const index=(entry.nativeIndexCounter||0)+1;entry.nativeIndexCounter=index;
                    search.mapping.set(index,songIdentity(song));
                    items.push({index,code:String(song.code||''),title:String(song.title||''),artist:String(song.artist||'')});
                  }
                }
                if(!query)search.total=0;
                if(!valid())return;
                search.page=pageNumber;search.last=items.slice();
                reply({page:pageNumber,hasMore:search.offset<search.total,notReady:false});
              }catch(error){
                if(!valid())return;
                entry.remoteSearch=null;conn.xstageNativeResults=null;items.length=0;
                reply({page:pageNumber,searchError:'ค้นหาฐานเพลงไม่สำเร็จ · ลองค้นหาใหม่'});
              }finally{search.busy=false;}
            })();
            entry.nativeSearchWork=work;
            void work.finally(()=>{if(entry.nativeSearchWork===work)entry.nativeSearchWork=null;});
            return;
          }
          try{
            const catalog=state.nativeCatalog||state.songs;
            const generation=String(state.catalogGeneration||'');
            let search=entry.remoteSearch;
            if(!search||search.term!==term||search.seq!==requestSeq||search.catalog!==catalog||search.generation!==generation){
              if(pageNumber!==0){reply({page:pageNumber,reset:true});return;}
              conn.xstageNativeResults=null;
              search=entry.remoteSearch={term,seq:requestSeq,catalog,generation,
                pager:state.nativeCatalog?nativeCatalogPager(term):createSearchPager(state.songs,term),
                buffer:[],page:-1,last:[],mapping:new Map()};
              if(state.nativeCatalog)conn.xstageNativeResults={capability:state.nativeCatalog.capability,items:search.mapping};
            }
            // A lost reply can be retried without advancing the cursor or invalidating song IDs.
            if(pageNumber===search.page){items.push(...search.last);reply({page:pageNumber,hasMore:search.buffer.length>0||search.pager.hasMore});return;}
            if(pageNumber!==search.page+1){reply({page:pageNumber,reset:true});return;}
            if(term){
              while(items.length<5){
                if(!search.buffer.length){
                  if(!search.pager.hasMore)break;
                  search.buffer=search.pager.next();
                  if(!search.buffer.length)continue;
                }
                const song=search.buffer.shift();
                if(!playable(song))continue;
                let index;
                if(state.nativeCatalog){
                  index=(entry.nativeIndexCounter||0)+1;entry.nativeIndexCounter=index;
                  search.mapping.set(index,songIdentity(song));
                }else{index=state.songs.indexOf(song);if(index<0)continue;}
                items.push({index,code:String(song.code||''),title:String(song.title||''),artist:String(song.artist||'')});
              }
            }
            search.page=pageNumber;search.last=items.slice();
            reply({page:pageNumber,hasMore:search.buffer.length>0||search.pager.hasMore,notReady:false});
          }catch(error){
            entry.remoteSearch=null;conn.xstageNativeResults=null;items.length=0;
            console.warn('Remote catalog search failed',error);
            reply({page:pageNumber,searchError:'ค้นหาฐานเพลงไม่สำเร็จ · ตรวจสอบฐานเพลงบนจอ TV'});
          }
        }else if(msg.type==='request')acceptRequest(conn,msg,entry.requests);
        else if(msg.type==='control')handleControl(conn,msg,entry);
        else if(msg.type==='admin')void handleAdmin(entry,msg);
        else if(msg.type==='refresh')send(conn,snapshot(entry));
      });
      const cleanup=()=>{active.connections.delete(conn);if(active.pending===entry){active.pending=null;qrApprove.hidden=true;qrReject.hidden=true;status('มือถือยกเลิกการเชื่อมต่อ');}};
      conn.on('close',cleanup);conn.on('error',()=>{cleanup();try{conn.close();}catch{}});
    });
    peer.on('error',err=>{
      clearTimeout(peerOpenTimer);
      if(session!==active)return;
      status('เชื่อมต่อรีโมทไม่ได้ ('+(err?.type||'เครือข่าย')+') · '+(nativeTvMode?'กด MENU เพื่อสร้าง QR ใหม่':'กด “เปลี่ยน QR” เพื่อลองใหม่'));
      qrEnd.textContent='ลองสร้าง QR ใหม่';
      if(!active.peerId){
        try{peer.destroy();}catch{}
        session=null;
        if(nativeTvMode&&!webLogin)setTimeout(()=>{if(!session&&generation===sessionGeneration&&state.token&&navigator.onLine!==false)void createSession(false,null,true);},5000);
      }else if(peer.disconnected)scheduleHostReconnect(active);
    });
    peer.on('disconnected',()=>{if(session===active)scheduleHostReconnect(active);});
  }

  qrApprove.addEventListener('click',()=>{const entry=session?.pending;if(entry?.conn?.open)approveEntry(entry);});
  qrReject.addEventListener('click',()=>{const entry=session?.pending;if(entry){session.pending=null;entry.conn.close();}qrApprove.hidden=true;qrReject.hidden=true;status('ปฏิเสธการเชื่อมต่อมือถือ');});
  qrEnd.addEventListener('click',()=>{forgetTvPair();void createSession();});
  function showQR(open){
    if(nativeTvMode&&open&&(!state.token||!state.accountSub))return;
    qrPanel.hidden=!open;stage.classList.toggle('remote-visible',open);qrToggle.setAttribute('aria-expanded',String(open));qrToggle.classList.toggle('active',open);
    if(open&&!session)void createSession(false,null,true);
    else if(open&&nativeTvMode&&session?.peerId&&!pairingPaused)void renderSessionQr(session);
  }
  qrToggle.addEventListener('click',()=>showQR(qrPanel.hidden));
  qrClose.addEventListener('click',()=>{if(!nativeTvMode)showQR(false);});
  window.XStageRemoteQr={prepareRedirectLogin,cancelRedirectLogin,show:showQR,retry:createSession,pause:pausePairing,resume:resumePairing,status:()=>({paused:pairingPaused,connected:session?.connections?.size||0,hasQr:!!session?.peerId})};
  window.dispatchEvent(new CustomEvent('xstage:remote-ready'));
  window.addEventListener('xstage:auth-ready',()=>{if(nativeTvMode){if(session?.accountSub&&session.accountSub!==String(state.accountSub)){forgetTvPair();clearPeerSession();}showQR(true);persistTvPair();}});
  window.addEventListener('xstage:auth-cleared',()=>{if(nativeTvMode){forgetTvPair();clearPeerSession();showQR(false);}});
  window.addEventListener('xstage:native-update',broadcastStatus);
  window.addEventListener('xstage:web-update',broadcastStatus);
  window.addEventListener('xstage:native-update-status',broadcastStatus);
  // Real playback result is emitted by app.js after Drive loading and player.play().
  window.addEventListener('xstage:playback-status',event=>{
    if(!session)return;
    const detail=event?.detail||{};
    const payload={type:'playback-status',state:String(detail.state||''),
      receiptId:Number.isSafeInteger(detail.receiptId)?detail.receiptId:null,
      title:String(detail.title||''),message:String(detail.message||'')};
    const record=activity.find(item=>item.receiptId===payload.receiptId);
    const labels={loading:'กำลังเตรียมเพลง',playing:'กำลังเล่น',completed:'เล่นจบแล้ว',skipped:'ข้ามเพลงแล้ว',cancelled:'ยกเลิกแล้ว',blocked:'รอเริ่มเล่น',error:'เล่นไม่สำเร็จ'};
    if(record&&!['completed','skipped','cancelled','error'].includes(record.playbackState)&&labels[payload.state]){
      record.playbackState=payload.state;record.result=labels[payload.state];redrawActivity();
    }
    for(const entry of session.connections.values())
      if(entry.approved)send(entry.conn,payload);
  });
  setInterval(broadcastStatus,1200);
  function recoverTvQr(){
    if(!nativeTvMode||!state.token||!state.accountSub)return;
    if(!session){showQR(true);return;}
    if(session.peer?.disconnected)scheduleHostReconnect(session);
    if(!pairingPaused&&!qrPanel.hidden)void renderSessionQr(session);
    broadcastStatus();
  }
  window.addEventListener('xstage:native-resume',recoverTvQr);
  window.addEventListener('pageshow',recoverTvQr);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)recoverTvQr();});
  window.addEventListener('beforeunload',clearPeerSession);
  ui.logout.addEventListener('click',()=>{forgetTvPair();clearPeerSession();});
  if(nativeTvMode&&state.token&&state.accountSub)setTimeout(()=>showQR(true),0);
})();
