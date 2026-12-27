/* V109: markerless, screen-space virtual-character interaction.
   The camera is only a backdrop: no human detection, imaging, tracking or targeting. */
'use strict';
(() => {
  const overlay=document.createElement('section');
  overlay.id='pc109';overlay.hidden=true;overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','AR 캐릭터 대결');
  overlay.innerHTML=`<video id="pc109Video" muted autoplay playsinline></video><div class="pc109Backdrop"></div><div class="pc109Vignette"></div>
    <header class="pc109Top">
      <div class="pc109Brand"><button id="pc109Back" aria-label="돌아가기">‹</button><b>POWER <i>CLASH</i></b><button id="pc109Cam" aria-label="카메라 켜기">카메라</button></div>
      <div class="pc109Score"><div class="pc109Red"><small>RED</small><strong id="pc109Red">0</strong></div><div class="pc109Clock" id="pc109Clock">05:00</div><div class="pc109Blue"><small>BLUE</small><strong id="pc109Blue">0</strong></div></div>
      <div class="pc109Status"><span id="pc109CameraLabel">예시 강당 · 카메라 미사용</span><span id="pc109DemoLabel">모의 대결</span></div>
    </header>
    <div id="pc109ViewTabs" hidden><button data-side109="attacker" class="on">아이템 사용 화면</button><button data-side109="defender">상대 화면</button></div>
    <div id="pc109Scene">
      <div class="pc109ArenaGrid"></div><div id="pc114ARPip" aria-label="대형 스크린 화면"><b>대형 스크린 화면</b><div class="pc114MiniMap"></div></div><div class="pc109Ring" id="pc109Ring"></div>
      <div id="pc109Avatar" hidden><div class="pc109AvatarPad"></div><div id="pc109Name"></div><div id="pc109AvatarImage"></div><div id="pc113Core" aria-hidden="true"><i></i></div><div class="pc109Scanlines"></div><div class="pc109Halo"></div><div id="pc109Shield" hidden><div class="pc115ARShieldShell"></div><div class="pc115ARShieldRipple"></div><div class="pc115ARShieldRipple second"></div><div class="pc115ARSparks"></div></div></div>
      <div id="pc109Device" aria-hidden="true"><img src="art/ar-energy-controller-v115.webp" alt=""><div class="pc109Charge"></div></div>
      <div id="pc109Light" aria-hidden="true"></div><div id="pc109Pulse" aria-hidden="true"></div><div id="pc109Flash"></div>
      <div id="pc115ARBlockTitle" hidden><span>SHIELD BLOCK</span><b>방패 발동!</b><small>0점 차감 · 보호 성공</small></div><div id="pc109Banner" hidden></div><div id="pc113Notice" class="pc113Notice" role="status" aria-live="polite" hidden><span class="pc113NoticeIcon" aria-hidden="true"></span><div><strong></strong><small></small></div><b class="pc113NoticeValue"></b></div>
    </div>
    <section id="pc109Panel" aria-live="polite"></section>
    <footer id="pc109Actions"></footer>`;
  document.body.appendChild(overlay);
  const q=id=>document.getElementById(id), part=id=>q('pc109'+id), esc109=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const state={active:false,mode:'idle',demo:false,kind:'freeze',target:null,view:'attacker',round:null,stream:null,owned:false,camEpoch:0,acquireTimer:0,renderKey:'',resultTimer:0,scopedGame:null};
  const names={freeze:'레이저',bomb:'폭탄'},RESUME_MS=2700;
  const teamName=p=>p?.team==='red'?'레드팀':'블루팀';
  const heroName=p=>p?.nick||hero(p).name;
  const remaining=()=>g?.inventory?.[state.kind]||0;
  const safeUse=()=>!!(g?.running&&rem()>5&&!walking()&&self()?.locked<=now()&&!g.pending&&!captureLock);
  const targetById=id=>g?.players.find(p=>pid(p)===id&&p.team!==cfg.team);
  const setBanner=(s='',cls='')=>{part('Banner').hidden=!s;part('Banner').textContent=s;part('Banner').className=cls};
  function setTeam(p=self()){overlay.style.setProperty('--pcTeam',p?.team==='red'?'#ff546a':'#48d7ff');overlay.style.setProperty('--pcTeamRgb',p?.team==='red'?'255,84,106':'72,215,255');overlay.classList.toggle('pc109RedView',p?.team==='red')}
  function setPlayer(p){
    part('Avatar').hidden=!p;part('Avatar').className='';
    if(!p)return;
    part('Avatar').style.setProperty('--avatarColor',p.team==='red'?'#ff7e95':'#65dbff');
    part('AvatarImage').className='pc109FullAvatar avatar-'+hero(p).id;
    part('Name').innerHTML='<small>'+teamName(p)+' · 가상 캐릭터</small><strong>'+esc109(heroName(p))+'</strong>';
    part('Shield').hidden=true;
  }
  function stopOwnCamera(){state.camEpoch++;if(state.owned&&state.stream)state.stream.getTracks().forEach(t=>t.stop());state.stream=null;state.owned=false;part('Video').srcObject=null;overlay.classList.remove('liveCamera');part('CameraLabel').textContent='예시 강당 · 카메라 미사용';}
  function connectExisting(){
    const live=camera&&camera.getVideoTracks?.().some(t=>t.readyState==='live');
    if(live){state.stream=camera;state.owned=false;part('Video').srcObject=camera;part('Video').play().catch(()=>{});overlay.classList.add('liveCamera');part('CameraLabel').textContent='실시간 카메라 · 배경 전용';return true}
    return false
  }
  async function cameraToggle(){
    if(state.stream){stopOwnCamera();return}
    if(connectExisting())return;
    if(!navigator.mediaDevices?.getUserMedia){part('CameraLabel').textContent='카메라 미지원 · 예시 강당';return}
    const token=++state.camEpoch;part('CameraLabel').textContent='카메라 권한 확인 중...';
    try{
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false});
      if(!state.active||token!==state.camEpoch){stream.getTracks().forEach(t=>t.stop());return}
      state.stream=stream;state.owned=true;part('Video').srcObject=stream;await part('Video').play();
      overlay.classList.add('liveCamera');part('CameraLabel').textContent='실시간 카메라 · 배경 전용';
    }catch{if(token===state.camEpoch)part('CameraLabel').textContent='권한 없음 · 예시 강당으로 계속'}
  }
  function open(kind,mode='select'){
    if(!safeUse()||(mode!=='acquire'&&!(g.inventory[kind]>0)))return false;
    if(state.active&&state.round&&!state.round.done)return false;
    state.active=true;state.demo=!!g.pc109Demo;state.scopedGame=g;state.mode=mode;state.kind=kind;state.target=null;state.view='attacker';state.round=null;state.renderKey='';
    clearTimeout(state.resultTimer);rivalOpen=true;g.rivalOpenedAt=now();clearGrip();overlay.hidden=false;document.body.classList.add('pc109Open');q('game').inert=true;overlay.className='';
    setTeam();if(!state.stream)connectExisting();renderPanel();q('pc109Back').focus();return true
  }
  function close({abandon=false,resume=false}={}){
    const completed=resume&&!state.demo&&state.round?.done&&state.scopedGame===g&&g?.running?state.round:null;
    clearTimeout(state.acquireTimer);clearTimeout(state.resultTimer);if(abandon){state.round=null}
    // Leaving a resolved or unused item doesn't spend anything; an ongoing move still resolves via timer.
    state.active=false;hideAcquireNotice();window.PC110FX?.stop();overlay.hidden=true;document.body.classList.remove('pc109Open');q('game').inert=false;stopOwnCamera();rivalOpen=false;
    if(state.demo&&abandon){if(g){g.running=false;publish()}state.demo=false;state.mode='idle';go('home')}
    if(completed&&screen==='game'){if(!resumeZoneSearch(completed.zoneRace)){toast('경기 재개!');announce('경기를 재개합니다.',false);render();publish()}}
  }
  function selectedPlayer(){return targetById(state.target)}
  function select(id){hideAcquireNotice();const p=targetById(id);if(state.mode!=='select'||!p||p.locked>now()||!safeUse())return;state.target=id;state.mode='confirm';state.renderKey='';launch()}
  let acquireNoticeTimer=0;
  function hideAcquireNotice(){clearTimeout(acquireNoticeTimer);const notice=q('pc113Notice');notice.hidden=true;notice.classList.remove('pc113Pop')}
  function acquiredNotice(kind){const notice=q('pc113Notice');clearTimeout(acquireNoticeTimer);fillAcquisitionNotice(notice,kind);notice.hidden=false;notice.classList.remove('pc113Pop');void notice.offsetWidth;notice.classList.add('pc113Pop');acquireNoticeTimer=setTimeout(hideAcquireNotice,2200)}
  function acquire(kind){
    if(!state.demo||state.mode!=='acquire'||!safeUse()||!ITEMS[kind])return;
    g.stats.claims++;
    if(kind==='energy'){self().score+=50;g.stats.energy++;addLog(label(self())+' · 에너지 +50점');audio('collect');renderPanel();setBanner('에너지 +50점','pc109Good');acquiredNotice(kind)}
    else if(kind==='shield'){g.inventory.shield++;addLog(label(self())+' · 방패 획득');audio('collect');renderPanel();setBanner('방패 획득 · 자동 활성','pc109Good');acquiredNotice(kind)}
    else{g.inventory[kind]++;addLog(label(self())+' · '+names[kind]+' 획득');audio('collect');state.kind=kind;state.mode='select';state.renderKey='';renderPanel();setBanner(names[kind]+' 획득! · 바로 사용','pc109Good')}
    render();publish();
  }
  function launch(){
    const p=selectedPlayer();
    if(state.mode!=='confirm'||!p||p.locked>now()||!remaining()||!safeUse()||state.scopedGame!==g)return;
    const from=self(),t=now();g.inventory[state.kind]--;g.stats.attacks++;
    state.round={from:pid(from),to:pid(p),kind:state.kind,until:t+2900,done:false,botAt:0,result:null,zoneRace:!state.demo&&g.phase==='hunt'?g.race:null};
    if(state.round.zoneRace){state.round.zoneRace.revealed=false;state.round.zoneRace.rescanning=true;state.round.zoneRace.scan=null;stageKey='';clearGrip()}
    state.mode='pending';state.renderKey='';audio('attack');addLog(label(from)+' → '+label(p)+' · 에너지 발동 대기');try{navigator.vibrate?.(90)}catch{}
    renderPanel();window.PC110FX?.play(state.kind,'launch',from.team,null,ctxAudio,sound);

  }
  function resolve(block,how='timeout'){
    const r=state.round;
    if(!r||r.done||state.scopedGame!==g||!g?.running)return;
    const from=g.players.find(x=>pid(x)===r.from),to=targetById(r.to);if(!from||!to)return;
    if(block){
      if(!consumeShield(to))return resolve(false);
      r.result='block';g.stats.blocks++;clash(from,to,'BLOCK',r.kind);addLog(heroName(to)+' · 방패 자동 보호 성공');audio('shield')
    }else{r.loss=applyScorePenalty(to,r.kind);r.lockUntil=to.locked;r.result='score';clash(from,to,attackResult(r.kind),r.kind);addLog(heroName(to)+' · −'+r.loss+'점');audio('freeze')}
    r.done=true;r.resumeAt=state.demo?0:now()+RESUME_MS;state.mode='result';state.renderKey='';
    if(state.active){
      renderPanel();window.PC110FX?.play(r.kind,'result',from.team,r.result,ctxAudio,sound);
      if(!state.demo){
        announce(block?'상대편 방어 성공.':'공격 성공.',false);
        clearTimeout(state.resultTimer);state.resultTimer=setTimeout(()=>{if(state.active&&state.round===r&&state.scopedGame===g&&g?.running)close({resume:true})},RESUME_MS);
      }
    }
    render();publish();
  }
  function defenderBlock(){
    if(!state.demo||state.mode!=='pending'||state.view!=='defender'||!state.round||now()>=state.round.until)return;
    const p=selectedPlayer();if(p?.inventory?.shield>0)resolve(true,'manual')
  }
  function side(view){if(!state.demo||!state.round||!['attacker','defender'].includes(view))return;state.view=view;state.renderKey='';renderPanel()}
  function resetDemo(){if(!state.demo)return;window.PC110FX?.stop();const previous=selectedPlayer();if(previous){previous.guard=0;previous.locked=0;previous.lockKind=null}state.round=null;state.target=null;state.mode='acquire';state.view='attacker';state.renderKey='';renderPanel();publish()}
  function btn(id,label,primary=false,disabled=false){return '<button id="'+id+'" class="'+(primary?'pc109Primary':'pc109Secondary')+'" '+(disabled?'disabled':'')+'>'+label+'</button>'}
  function renderPanel(){
    if(!state.active)return;
    const p=selectedPlayer(),r=state.round,isDef=state.view==='defender',target=p?esc109(heroName(p)):'',team=p?teamName(p):'';
    overlay.dataset.mode=state.mode;overlay.dataset.view=state.view;overlay.classList.toggle('pc115BlockResult',state.mode==='result'&&r?.result==='block');q('pc115ARBlockTitle').hidden=state.mode!=='result';setTeam(isDef&&p?p:self());
    part('DemoLabel').textContent=state.demo?'동일 기기 모의 대결':'모의 상대 · 가상 캐릭터';
    part('ViewTabs').hidden=!(state.demo&&r);part('ViewTabs').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.side109===state.view));
    part('Device').hidden=state.mode==='acquire'||isDef;part('Ring').hidden=state.mode==='acquire'||state.mode==='select';
    part('Back').disabled=state.mode==='pending';
    setPlayer(state.mode==='acquire'||state.mode==='select'?null:(isDef&&r&&state.mode==='pending'?g.players.find(x=>pid(x)===r.from):p));
    if(state.mode!=='acquire')hideAcquireNotice();
    if(state.mode==='acquire'){
      setBanner('아이템 체험');part('Panel').innerHTML='<div class="pc109PanelHead"><div><h2>아이템을 선택하세요</h2></div></div><div class="pc109Acquire pc112Four">'+['energy','freeze','bomb','shield'].map(k=>'<button data-acquire109="'+k+'" style="--itemColor:'+ITEMS[k].color+'"><span class="pc109Symbol" style="box-shadow:0 0 18px '+ITEMS[k].color+'55">'+ITEMS[k].icon+'</span><b>'+ITEMS[k].name+'</b><small>'+ITEMS[k].description+'</small><span class="pc113Stock">'+(k==='energy'?'획득 '+g.stats.energy+'개 · '+g.stats.energy*50+'점':k==='shield'&&g.inventory.shield?'활성 · '+g.inventory.shield+'개':'보유 '+(g.inventory[k]||0)+'개')+'</span></button>').join('')+'</div>';part('Actions').innerHTML=btn('pc112DemoFinish','팀 점수 결과 보기',true);
    }else if(state.mode==='select'){
      setBanner(names[state.kind]+' · −'+ITEMS[state.kind].penalty+'점','pc109Good');part('Panel').innerHTML='<div class="pc109PanelHead"><div><small>'+names[state.kind]+' · '+remaining()+'회</small><h2>상대 캐릭터 선택</h2></div></div><div class="pc109Rivals">'+g.players.filter(x=>x.team!==cfg.team).map(x=>'<button data-target109="'+pid(x)+'" '+(x.locked>now()?'disabled':'')+'><span class="pc109Thumb avatar-'+hero(x).id+'"></span><b>'+esc109(heroName(x))+'</b><small>'+(x.locked>now()?'대기 '+Math.ceil((x.locked-now())/1000)+'초':x.inventory?.shield?'방패 활성':'활동 중')+'</small></button>').join('')+'</div><p class="pc109Hint">가상 캐릭터를 선택하면 바로 사용됩니다.</p>';part('Actions').innerHTML=btn('pc109Save',state.demo?'아이템 선택으로':'경기 계속');
    }else if(state.mode==='confirm'){
      setBanner('AR 캐릭터 연결');part('Panel').innerHTML='<div class="pc109Confirm"><small>'+team+' · '+names[state.kind]+'</small><h2>'+target+'에게 '+names[state.kind]+' 사용?</h2><p>방어 기회 5초 · 미방어 시 상대 팀 −'+ITEMS[state.kind].penalty+'점</p></div>';part('Actions').innerHTML=btn('pc109Cancel','다른 캐릭터')+btn('pc109Launch','사용하기',true,!remaining());
    }else if(state.mode==='pending'){
      setBanner(names[r.kind]+' 발동 중','pc109Pending');const source=g.players.find(x=>pid(x)===r.from);part('Panel').innerHTML='<div class="pc109Confirm"><small>'+names[r.kind]+'</small><h2>'+ (isDef?esc109(heroName(source))+' · 아이템 효과':target+' · 효과 확인')+'</h2><div class="pc109Countdown"><span id="pc109Count">3</span><small>초</small></div><p>'+(isDef?(p?.inventory?.shield?'방패 활성 · 자동 보호':'방패 없음 · 가상 효과 적용 예정'):'가상 캐릭터 효과 확인 중')+'</p></div>';part('Actions').innerHTML=isDef?'<div class="pc109Hint">방패는 자동 적용됩니다.</div>':state.demo?btn('pc109Defender','상대 화면 보기',true):'<div class="pc109Hint">효과 확인 중</div>';
    }else if(state.mode==='result'){
      const block=r?.result==='block',loss=block?0:(r?.loss||ITEMS[r.kind].penalty);setBanner('');
      const title=q('pc115ARBlockTitle');title.classList.toggle('pc118Success',!block);title.classList.remove('pc118ResultPop');void title.offsetWidth;title.classList.add('pc118ResultPop');
      title.querySelector('span').textContent=block?'SHIELD BLOCK':'POWER HIT';
      title.querySelector('b').textContent=block?(isDef?'방어 성공!':'상대편 방어 성공!'):(isDef?'게임 효과 피격!':'공격 성공!');
      title.querySelector('small').textContent=block?'0점 차감 · 방패 1개 사용':'−'+loss+'점 · '+ITEMS[r.kind].duration/1000+'초 게임 대기';
      part('Avatar').classList.add(block?'blocked':'pc112Scored');part('Shield').hidden=!block;if(block){const shield=part('Shield');shield.classList.remove('pc115ARShieldPlay');void shield.offsetWidth;shield.classList.add('pc115ARShieldPlay');}
      part('Panel').innerHTML=block?'<div class="pc115BlockResultLine"><span>'+target+' · '+team+'</span><strong>방패 1개 사용</strong><span>점수 보호 완료</span></div>':'<div class="pc109Confirm"><small>'+target+' · '+team+'</small><h2>'+(block?'방패 자동 보호 성공':(r.kind==='bomb'?'폭탄 · 20초 대기':'프리즈 · 10초 대기'))+'</h2><div class="pc112ScoreEffect '+(block?'shielded':'')+'">'+(block?'0':'−'+loss)+'<small>점</small></div>'+(!block?'<div class="pc114ARLock"><b id="pc114ARCount">'+Math.max(0,Math.ceil((r.lockUntil-now())/1000))+'</b>초 · 가상 게임 대기</div>':'')+'<p>'+(block?'점수가 차감되지 않았습니다.':isDef?'주변을 확인하고 제자리에서 대기하세요. 통로는 비워 주세요. 프리즈가 풀리면 경기 재개!':'상대 가상 캐릭터의 게임 조작이 잠시 제한됩니다.')+'</p></div>';part('Actions').innerHTML=state.demo?btn('pc109Done','다른 아이템 체험',true)+btn('pc112DemoFinish','결과 보기'):'<div class="pc118Resume" role="status"><div><strong><b id="pc118ResumeCount">3</b>초 후 자동 경기 재개</strong><small>'+(r.zoneRace?'남은 아이템 재탐색':'경기 화면으로 복귀')+'</small></div><div class="pc118ResumeTrack"><i></i></div></div>'+btn('pc109Return','지금 경기 재개',false);

    }
    if(isDef&&r&&['pending','result'].includes(state.mode)){
      const source=g.players.find(x=>pid(x)===r.from);
      if(source)part('Panel').insertAdjacentHTML('afterbegin','<div class="pc119IncomingIdentity" data-team="'+source.team+'"><div class="pc119IncomingPortrait">'+portrait(source)+'</div><div class="pc119IncomingText"><small>공격한 상대</small><strong>'+esc109(label(source))+'</strong><span>'+names[r.kind]+' 사용</span></div></div>');
    }
    updateClock()
  }
  function updateClock(){
    if(!g)return;
    if(state.active&&(!state.pipAt||now()-state.pipAt>450)){state.pipAt=now();const root=q('pc114ARPip').querySelector('.pc114MiniMap');root.innerHTML=Z.map(z=>'<span class="pc114MiniZone '+(g.zones[z.n]?.state==='open'?'active':'')+'" style="left:'+z.x+'%;top:'+z.y+'%">'+z.n+'</span>').join('')+g.players.map(x=>'<i class="pc114MiniToken '+x.team+(x.locked>now()?' locked':'')+(x.inventory?.shield?' shield':'')+'" style="left:'+x.x+'%;top:'+x.y+'%"></i>').join('');}
    part('Red').textContent=score('red');part('Blue').textContent=score('blue');part('Clock').textContent=time(rem());
    if(state.active&&state.round&&!state.round.done&&part('Count'))part('Count').textContent=Math.max(0,Math.ceil((state.round.until-now())/1000));
    if(state.active&&state.round?.done&&q('pc118ResumeCount'))q('pc118ResumeCount').textContent=Math.max(0,Math.ceil((state.round.resumeAt-now())/1000));
    if(state.active&&state.round?.done&&q('pc114ARCount'))q('pc114ARCount').textContent=Math.max(0,Math.ceil((state.round.lockUntil-now())/1000));

  }
  function onClick(e){
    const el=e.target.closest('button');if(!el||el.disabled)return;
    if(el.dataset.acquire109)return acquire(el.dataset.acquire109);
    if(el.dataset.target109)return select(el.dataset.target109);
    if(el.dataset.side109)return side(el.dataset.side109);
    switch(el.id){
      case 'pc109Back':if(state.mode==='pending')return;close({abandon:state.demo,resume:state.mode==='result'});break;
      case 'pc109Cam':cameraToggle();break;
      case 'pc109Save':if(state.demo){state.mode='acquire';state.target=null;renderPanel()}else close();break;
      case 'pc109Cancel':state.mode='select';state.target=null;renderPanel();break;
      case 'pc109Launch':launch();break;
      case 'pc109Defender':side('defender');break;
      case 'pc109Block':defenderBlock();break;
      case 'pc109Done':resetDemo();break;
      case 'pc109Return':close({resume:true});break;
      case 'pc112DemoFinish':close();finish();break;
    }
  }
  overlay.addEventListener('click',onClick);
  document.addEventListener('keydown',e=>{if(state.active&&e.key==='Escape'&&state.mode!=='pending'){e.preventDefault();close({abandon:state.demo,resume:state.mode==='result'})}});
  // The original game uses the same player inventory, event feed and status records.
  const savedClose=closeRivals;
  closeRivals=function(){savedClose();if(state.active&&state.mode!=='pending'&&!state.demo)close()};
  openRivals=function(){if(!safeUse()||!attackTotal(g.inventory))return toast('에너지 아이템을 먼저 획득하세요.');const ks=availableAttack(g.inventory);if(ks.length===1)return open(ks[0]);const legacy=q('abilityPanel');rivalOpen=true;legacy.classList.add('show');q('panelTitle').textContent='보유 에너지 아이템';q('panelHelp').textContent='사용할 아이템을 선택하세요.';q('rivalList').innerHTML=ks.map(k=>'<button class="utilityChoice" data-open109="'+k+'"><span>'+itemIcon(k)+'</span><b>'+names[k]+'</b><small>'+g.inventory[k]+'개</small></button>').join('');q('rivalList').querySelectorAll('[data-open109]').forEach(b=>b.onclick=()=>{savedClose();open(b.dataset.open109)})};
  const originalIncoming=incoming;incoming=function(){if(state.active){if(g)g.warningAt=now()+2000;return}return originalIncoming()};
  const originalFinish=finish;finish=function(){if(state.active)close();state.round=null;return originalFinish()};
  const originalGo=go;go=function(id){if(id!=='game'&&state.active)close();return originalGo(id)};
  function demo(){
    if(g?.running){g.running=false;stopCamera()}
    quickTraining=true;cfg={...cfg,mode:'demo',format:'battle',mins:5,openCount:2,blueCount:5,redCount:5,team:'red',player:1,hero:'phantom',nick:'에이스'};q('nickname').value='에이스';start(false);g.pc109Demo=true;g.warningAt=now()+3600000;g.botMoveAt=now()+3600000;for(const z of Object.values(g.zones))z.botAt=now()+3600000;g.inventory.freeze=0;g.inventory.bomb=0;g.players.find(x=>x.team==='blue').score=100;self().score=0;g.players.filter(x=>x.team==='blue').forEach((x,i)=>x.inventory.shield=i%2);
    // Expose both sides in the test without claiming live network connectivity.
    open('freeze','acquire')
  }
  q('pc109DemoStart').onclick=demo;
  window.PC109={
    use(kind){return names[kind]&&open(kind)},
    earned(kind){const current=g;clearTimeout(state.acquireTimer);let attempts=0;function launchEarned(){if(g!==current||screen!=='game'||!g.running||!g.inventory[kind])return;if(g.phase==='review'&&!captureLock&&!state.active&&self().locked<=now())nextRoute();if(safeUse()&&!state.active){if(open(kind))setBanner(names[kind]+' 획득! · 바로 사용','pc109Good');return}if(++attempts<10&&!state.active)state.acquireTimer=setTimeout(launchEarned,250)}state.acquireTimer=setTimeout(launchEarned,500)},
    state
  };

  setInterval(()=>{
    if(state.round&&!state.round.done&&state.scopedGame===g&&g?.running){
      const r=state.round;
      if(r.botAt&&now()>=r.botAt)resolve(true,'bot');
      if(!r.done&&now()>=r.until)resolve(!!selectedPlayer()?.inventory?.shield);
    }
    if(state.active){if(g!==state.scopedGame||!g?.running){close();return}updateClock();if(state.stream&&!state.stream.getVideoTracks?.().some(t=>t.readyState==='live'))stopOwnCamera()}
  },100);
  window.addEventListener('pagehide',()=>stopOwnCamera());
})();
