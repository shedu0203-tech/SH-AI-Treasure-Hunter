'use strict';
const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)],now=()=>Date.now(),rand=a=>a[Math.floor(Math.random()*a.length)],clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const Z=[{n:'A',code:'4821',label:'노바',area:'a',place:'무대 왼쪽',x:26,y:32},{n:'B',code:'7352',label:'루미나',area:'b',place:'무대 오른쪽',x:74,y:32},{n:'C',code:'2964',label:'코어',area:'c',place:'강당 중앙',x:50,y:48},{n:'D',code:'8643',label:'펄스',area:'d',place:'뒤쪽 왼쪽',x:22,y:66},{n:'E',code:'5197',label:'오로라',area:'e',place:'뒤쪽 오른쪽',x:78,y:66}];
const ITEMS={energy:{name:'에너지',icon:'💠',color:'#64e3ff',points:100},gold:{name:'골든 코어',icon:'🌟',color:'#ffe16d',points:350},freeze:{name:'프리즈 건',icon:'❄',color:'#73ddff',duration:10000,description:'게임 조작 동결 10초'},bomb:{name:'펄스 폭탄',icon:'💥',color:'#ff9c46',duration:20000,description:'게임 조작 정지 20초'},shield:{name:'보호막',icon:'🛡',color:'#62eaff'},recover:{name:'리커버리',icon:'✚',color:'#80ffb6'},boost:{name:'부스터',icon:'⚡',color:'#ffcf67'}};
const HEROES=[{id:'nova',name:'루키',title:'에너지 전문가',color:'#68dcff',bonus:'에너지 +20%'},{id:'phantom',name:'에이스',title:'시공의 가디언',color:'#b99aff',bonus:'프리즈 건 +1개'},{id:'guardian',name:'레전드',title:'보호막 전문가',color:'#68ffae',bonus:'보호막 +10초'},{id:'solar',name:'마스터',title:'충전 전문가',color:'#ffca73',bonus:'부스터 +10초'},{id:'pulse',name:'써탱',title:'팀의 지원가',color:'#ff7da9',bonus:'회복 아이템 1개'},{id:'axel',name:'리오',title:'에너지 전문가',color:'#d9b799',base:'nova',bonus:'에너지 +20%'},{id:'luna',name:'진',title:'보호막 전문가',color:'#c7b2d8',base:'guardian',bonus:'보호막 +10초'},{id:'jet',name:'유나',title:'충전 전문가',color:'#8fd0ba',base:'solar',bonus:'부스터 +10초'},{id:'mira',name:'미라',title:'팀의 지원가',color:'#deb28b',base:'pulse',bonus:'회복 아이템 1개'},{id:'sky',name:'스카이',title:'시공의 가디언',color:'#a8c7e4',base:'phantom',bonus:'프리즈 건 +1개'}];
const itemIcon=k=>{try{return window.PhantomFX?.iconHTML(k)||ITEMS[k].icon}catch(e){return ITEMS[k].icon}};
const types=['freeze','bomb','shield','recover','boost'],attackTypes=['freeze','bomb'],attackTotal=inv=>attackTypes.reduce((n,k)=>n+(inv?.[k]||0),0),availableAttack=inv=>attackTypes.filter(k=>(inv?.[k]||0)>0),attackResult=k=>k==='bomb'?'STUN':'FREEZE',hero=p=>HEROES.find(h=>h.id===p?.hero)||HEROES[0],portrait=p=>'<span aria-hidden="true" class="heroSprite hero-'+hero(p).id+'" style="--hc:'+hero(p).color+'"></span>';
const ability=p=>hero(p).base||hero(p).id;
const label=p=>((g?.teamLabels?.[p.team]||(p.team==='blue'?'청팀':'홍팀'))+' ')+p.num+'번 '+(p.nick||hero(p).name),format=x=>Math.max(0,x).toLocaleString('ko-KR'),zone=n=>Z.find(z=>z.n===n),pid=p=>p.team+p.num;
let cfg={team:'blue',player:1,mode:'field',mins:2,openCount:2,format:'battle',classes:4,blueCount:5,redCount:5,hero:'nova',nick:''},g=null,screen='home',camera=null,camToken=0,camStatus='카메라 대기',ctxAudio=null,sound=true,lastBoard='home',stageKey='',fxId=0,toastId=0,external=null,inventoryKey='',lastTick=now(),boardKey='';
let trialEntry=true,quickTraining=false,introTimer=0,introEnding=0,introActive=false,musicTimer=0,musicStep=0,spectatePreviousCfg=null;
let tournament=null,handTracker=null,handBusy=false,handPromise=null,handError='',handState='idle',handLoop=0,grip={key:'',open:false,frames:0},captureLock=false,rivalOpen=false,camRequest=false,clashHide=0,energyAnim=null,energyFrame=0,energyHide=0,carry=null,pointerDrag=null,depositFlash=0;
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('energy-crew-v29'):null;
const STORAGE='energy-crew-v29-board';
function time(t){let s=Math.max(0,Math.ceil(t));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
function go(id){if(id==='home'||id==='zones'||id==='board'&&!g?.running)stopMusic();if(id!=='game'&&(camera||camRequest||carry))stopCamera();if(id!=='game')closeRivals();screen=id;all('.screen').forEach(el=>el.classList.toggle('on',el.id===id));if(id==='board'){boardKey='';renderBoard()}if(id==='game'){render();if(cfg.mode==='field'&&g?.running&&g.phase==='hunt'&&!camera)startCamera()}showCamera()}
function setCfg(k,v,selector,attribute){cfg[k]=v;all(selector).forEach(b=>b.classList.toggle('chosen',String(v)===b.dataset[attribute]));syncOptions();if(screen==='setup')audio('click')}
function syncOptions(){const e=$('optionsSummary');if(e)e.textContent=cfg.blueCount+' VS '+cfg.redCount+' · '+cfg.mins+'분 · '+cfg.openCount+'구역';if($('setup'))$('setup').dataset.team=cfg.team}
$('lineup').innerHTML=[0,1,2,6,3,7,4,8,5,9].map(i=>portrait({hero:HEROES[i].id})).join('');
function teamSize(team){return cfg[team+'Count']}
function setupPlayers(){cfg.player=clamp(cfg.player,1,teamSize(cfg.team));$('players').innerHTML=Array.from({length:teamSize(cfg.team)},(_,i)=>'<button data-player="'+(i+1)+'" '+(cfg.player===i+1?'class="chosen"':'')+'>'+(i+1)+'</button>').join('');all('[data-player]').forEach(b=>b.onclick=()=>setCfg('player',Number(b.dataset.player),'[data-player]','player'));$('matchSize').textContent=cfg.blueCount+' VS '+cfg.redCount;syncOptions();}
for(const team of ['blue','red']){const el=$(team+'Count');el.innerHTML=Array.from({length:10},(_,i)=>'<option value="'+(i+1)+'" '+(i===4?'selected':'')+'>'+(i+1)+'명</option>').join('');el.onchange=()=>{cfg[team+'Count']=clamp(Number(el.value)||5,1,10);setupPlayers()}}
setupPlayers();
$('characterGrid').innerHTML=[0,3,2,5,4,1,6,7,8,9].map(i=>HEROES[i]).map(h=>'<button data-hero="'+h.id+'" class="character '+(h.id===cfg.hero?'chosen':'')+'" style="--hc:'+h.color+'">'+portrait({hero:h.id})+'<span><b>'+h.name+'</b><small>'+h.bonus+'</small></span></button>').join('');
function showSelectedHero(){const h=hero({hero:cfg.hero});$('selectedHero').innerHTML='<span class="heroHalo"></span><span class="lobbyAvatar avatar-'+h.id+'" aria-hidden="true"></span>';$('selectedHero').style.setProperty('--hc',h.color);$('selectedHeroName').textContent=h.name;$('heroDescription').textContent=h.title;$('heroBonus').textContent=h.bonus;}showSelectedHero();all('[data-hero]').forEach(b=>b.onclick=()=>{setCfg('hero',b.dataset.hero,'[data-hero]','hero');showSelectedHero()});
all('[data-team]').forEach(b=>b.onclick=()=>{setCfg('team',b.dataset.team,'[data-team]','team');setupPlayers()});

all('[data-format]').forEach(b=>b.onclick=()=>{setCfg('format',b.dataset.format,'[data-format]','format');$('classes').hidden=cfg.format!=='tournament'});
all('[data-classes]').forEach(b=>b.onclick=()=>setCfg('classes',Number(b.dataset.classes),'[data-classes]','classes'));
all('[data-open]').forEach(b=>b.onclick=()=>setCfg('openCount',Number(b.dataset.open),'[data-open]','open'));
all('[data-min]').forEach(b=>b.onclick=()=>setCfg('mins',Number(b.dataset.min),'[data-min]','min'));
all('[data-home]').forEach(b=>b.onclick=()=>{if(g?.running){g.running=false;publish()}stopCamera();go('home')});
function openLobby(quick){trialEntry=quick;cfg.mode='field';if(quick){setCfg('format','battle','[data-format]','format');setCfg('mins',2,'[data-min]','min');$('classes').hidden=true} $('gameOptions').open=!quick;$('nickname').value=cfg.nick||$('nickname').value;$('nickError').textContent='';setupPlayers();showSelectedHero();go('setup')}
$('enterSetup').onclick=()=>openLobby(false);$('quickTrial').onclick=()=>openLobby(true);$('nickname').oninput=()=>{$('nickError').textContent=''};
$('openZones').onclick=()=>go('zones');$('openBoard').onclick=()=>{lastBoard='home';go('board')};
$('miniBoard').onclick=()=>{lastBoard='game';go('board')};$('backBoard').onclick=()=>{if(g?.spectating&&lastBoard==='home'){g.running=false;stopMusic();publish();if(spectatePreviousCfg)cfg=spectatePreviousCfg;spectatePreviousCfg=null}go(lastBoard)};
$('boardDemo').onclick=()=>{if(g?.running)return;quickTraining=false;spectatePreviousCfg=spectatePreviousCfg||{...cfg};cfg={...cfg,mode:'demo',format:'battle',mins:2,openCount:2,blueCount:5,redCount:5,team:'blue',player:1,hero:'nova',nick:''};$('nickname').value='';start(false);g.spectating=true;g.players.forEach(p=>p.me=false);g.botMoveAt=now();g.spectatorAttackAt=now()+6500;for(const n of active())g.zones[n].botAt=now()+3500;lastBoard='home';go('board');addLog('모의 경기 시작 · 10명의 가상 캐릭터');};
$('boardNew').onclick=()=>{let u=new URL(location.href);u.searchParams.set('board','1');window.open(u.href,'phantom-board','noopener')};
$('boardFull').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>{})};
const zoneThemes={A:['#35d4ff','#15486e'],B:['#71e9ac','#174f46'],C:['#927aff','#39306e'],D:['#ff78b5','#70294f'],E:['#ffc36c','#714a17']};
$('zonecards').innerHTML=Z.map(z=>'<article class="zonecard scifiSign" style="--zoneAccent:'+zoneThemes[z.n][0]+';--zoneDark:'+zoneThemes[z.n][1]+'"><header class="signHeader"><div class="signBrand">AI ADVENTURE <b>POWER CLASH</b></div><span class="signRail">ZONE / '+z.n+'</span></header><div class="signID"><div class="signRings"><span></span><h2>'+z.n+'</h2></div><div class="signName"><strong>ZONE '+z.n+'</strong><p>'+z.label+' 구역 · '+z.place+'</p></div></div><div class="zoneCodeSign"><small>도착 코드</small><strong>'+z.code+'</strong></div><div class="radiusSign"><strong>05<span>m</span></strong><div><b>활동 반경</b><small>표지 기준 5m 이내</small></div></div><footer class="signFooter"><b>구역 안에서 멈춘 뒤 코드 입력</b><p>이동할 때는 화면을 보지 마세요.</p></footer></article>').join('');
const physicalZoneXY={A:[22,26],B:[78,26],C:[50,50],D:[22,74],E:[78,74]};
$('placementMap').innerHTML=Z.map(z=>'<span style="left:'+physicalZoneXY[z.n][0]+'%;top:'+physicalZoneXY[z.n][1]+'%;--zoneAccent:'+zoneThemes[z.n][0]+'"><b>'+z.n+'</b><small>'+z.place+'</small></span>').join('');
function score(team){return g.players.filter(p=>p.team===team).reduce((a,p)=>a+p.score,0)}
function self(){return g.players.find(p=>p.team===cfg.team&&p.num===cfg.player)}
function rem(){return Math.max(0,(g.mins*60000-g.elapsed)/1000)}
function active(){return Z.filter(z=>g.zones[z.n].state==='open').map(z=>z.n)}
function walking(){return g?.phase==='walk2'}
function allowUse(){return g?.running&&!walking()&&g.phase!=='review'&&self().locked<=now()&&!g.pending}
function addLog(msg){g.logs.unshift({text:msg,t:time(rem())});g.logs=g.logs.slice(0,12);g.highlight=msg;publish()}
function effect(msg,color){if(screen!=='game'||walking())return;if(msg.startsWith('ZONE ')){toast(msg);return}let orb=document.querySelector('.pickup.captured')||document.querySelector('.pickup.activePickup'),vp=$('cameraViewport'),point=null;if(orb&&vp){let a=orb.getBoundingClientRect(),b=vp.getBoundingClientRect();if(b.width&&b.height)point={x:(a.left+a.width/2-b.left)/b.width,y:(a.top+a.height/2-b.top)/b.height}}if(!g.clash||now()-g.clash.at>180)window.PhantomFX?.burst(msg.startsWith('+')||Object.values(ITEMS).some(i=>i.name===msg)?'capture':'power',color,point);let el=$('effect');el.classList.remove('show');void el.offsetWidth;el.style.setProperty('--fx',color);$('fxText').textContent=msg;el.classList.add('show');clearTimeout(fxId);fxId=setTimeout(()=>el.classList.remove('show'),1250)}
function toast(msg){$('toast').textContent=msg;$('toast').style.display='block';clearTimeout(toastId);toastId=setTimeout(()=>$('toast').style.display='none',2200)}
function resetEnergy(){cancelAnimationFrame(energyFrame);clearTimeout(energyHide);energyAnim=null;$('energyHud').classList.remove('charging');$('energyFill').style.width='0%';$('energyGain').textContent='';}
function chargeEnergy(gain,total){if(screen!=='game')return;const prev=energyAnim?.shown??(total-gain);cancelAnimationFrame(energyFrame);clearTimeout(energyHide);const match=g,started=now(),a={shown:prev};energyAnim=a;const hud=$('energyHud');hud.classList.remove('charging');void hud.offsetWidth;hud.classList.add('charging');$('energyGain').textContent='+'+gain;$('energyFill').style.width='0%';audio('charge');function animate(){if(g!==match||energyAnim!==a)return;const f=clamp((now()-started)/800,0,1),e=1-Math.pow(1-f,2.5);a.shown=Math.round(prev+(total-prev)*e);$('myScore').textContent=format(a.shown);$('energyFill').style.width=(100*e)+'%';if(f<1)energyFrame=requestAnimationFrame(animate);else{energyAnim=null;$('myScore').textContent=format(self().score);energyHide=setTimeout(()=>{hud.classList.remove('charging');$('energyFill').style.width='0%';$('energyGain').textContent=''},750)}}animate()}
function audio(kind){if(!sound)return;try{unlockAudio();window.CrewAudio?.sfx(ctxAudio,kind)}catch{}}
function simpleTone(f, len, volume, type='sine', end=f){
 if(!sound||!ctxAudio||ctxAudio.state!=='running')return;
 try{let t=ctxAudio.currentTime,o=ctxAudio.createOscillator(),a=ctxAudio.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(15,end),t+len);a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(volume,t+.014);a.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(a);a.connect(ctxAudio.destination);o.start(t);o.stop(t+len+.01)}catch{}
}
function unlockAudio(){if(!sound)return;try{ctxAudio=ctxAudio||new (window.AudioContext||window.webkitAudioContext)();if(ctxAudio.state==='suspended')ctxAudio.resume().catch(()=>{})}catch{}}
// Licensed soundtrack is streamed directly from the composer's original MP3.
let musicMode='off',musicActive=false,musicEpoch=0,musicLoading=false,musicFailed=false,trackDuckTimer=0,trackDucked=false,musicAutoRetry=false;
const musicLevels={match:.52,final:.68};
const musicTrack=new Audio();musicTrack.id='matchMusic';musicTrack.preload='none';musicTrack.loop=true;musicTrack.muted=true;musicTrack.src='https://www.scottbuckley.com.au/library/wp-content/uploads/2021/08/sb_goliath.mp3';document.body.appendChild(musicTrack);
function syncMusicButton(){const sb=$('soundBtn');if(sb){sb.title=musicFailed?'음악 연결 실패 · 소리를 껐다 켜 다시 연결':musicActive&&musicMode!=='prime'?'Goliath 재생 중 · 배경음악 및 효과음':'배경음악 및 효과음';sb.dataset.music=musicMode==='prime'?'ready':musicActive&&!musicTrack.paused?'playing':musicLoading?'loading':musicFailed?'failed':'off'}}
function applyTrackLevel(){musicTrack.volume=Math.max(0,Math.min(1,(musicLevels[musicMode]||.52)*(trackDucked?.32:1)))}
function stopMusic(){musicEpoch++;clearTimeout(trackDuckTimer);trackDucked=false;clearInterval(musicTimer);musicTimer=0;musicMode='off';musicActive=false;musicLoading=false;musicTrack.muted=true;musicTrack.pause();try{musicTrack.currentTime=0}catch{}window.CrewAudio?.stop();syncMusicButton()}
function playTrack(){const ticket=++musicEpoch;unlockAudio();window.CrewAudio?.stop();window.CrewAudio?.setMuted(false);if(musicFailed||musicTrack.error)musicTrack.load();musicFailed=false;musicLoading=true;syncMusicButton();Promise.resolve(musicTrack.play()).then(()=>{if(ticket!==musicEpoch)return;musicActive=true;musicLoading=false;syncMusicButton()}).catch(()=>{if(ticket!==musicEpoch)return;musicActive=false;musicLoading=false;musicFailed=true;syncMusicButton();if(screen==='game')toast('배경음악 연결 실패 · 소리를 껐다 켜 다시 연결하세요')})}
// The safety confirmation is the user gesture that unlocks the media element.
// Keep it MUTED during countdown; reset to 0 and unmute ONLY when the match starts.
function primeMusic(){if(!sound)return;stopMusic();musicAutoRetry=false;musicMode='prime';musicTrack.muted=true;applyTrackLevel();playTrack()}
function startMusic(mode='match'){
 if(!sound||!g?.running||!['match','final'].includes(mode))return;
 const fromPrime=musicMode==='prime';musicMode=mode;applyTrackLevel();
 if(fromPrime){try{musicTrack.currentTime=0}catch{}}musicTrack.muted=false;
 if(musicActive&&!musicTrack.paused||musicLoading){syncMusicButton();return}playTrack();
}
function duckTrack(ms){trackDucked=true;applyTrackLevel();clearTimeout(trackDuckTimer);trackDuckTimer=setTimeout(()=>{trackDucked=false;applyTrackLevel()},ms)}
// Mobile browsers that interrupt playback can retry on the next normal game tap.
document.addEventListener('click',e=>{if(screen==='game'&&g?.running&&sound&&!musicLoading&&musicTrack.paused&&!musicAutoRetry&&e.target.closest('button')&&e.target.id!=='soundBtn'){musicAutoRetry=true;startMusic(rem()<=20?'final':'match')}});
function startIntro(next=false,quick=false){
 if(introActive)return;quickTraining=quick;cfg.mode='field';prepareHand().catch(e=>console.warn('Hand engine preload:',e));unlockAudio();introActive=true;primeMusic();
 const intro=$('matchIntro');intro.hidden=false;intro.classList.remove('play');void intro.offsetWidth;intro.classList.add('play');
 const others=makePlayers();let my=others.find(x=>x.team===cfg.team&&x.num===cfg.player);if(my)my.hero=cfg.hero;
 for(const team of ['blue','red']){let list=others.filter(x=>x.team===team);if(list.length>5)list=list.slice(0,5);$('intro'+(team==='blue'?'Blue':'Red')+'Faces').innerHTML=list.map(p=>portrait(p)).join('');}
 $('introBlueLabel').textContent='청팀 · '+cfg.blueCount+'명';$('introRedLabel').textContent='홍팀 · '+cfg.redCount+'명';
 $('introMission').textContent='구역 안에 멈춘 후 코드 입력 · 손으로 아이템 수집';
 let n=3;function display(){const el=$('introNumber');el.textContent=n;el.classList.remove('countBeat');void el.offsetWidth;el.classList.add('countBeat');simpleTone(220+(4-n)*100,.24,.06,'triangle',160)}
 function done(){if(!introActive)return;clearInterval(introTimer);clearTimeout(introEnding);introActive=false;intro.hidden=true;intro.classList.remove('play');start(next)}
 display();introTimer=setInterval(()=>{n--;if(n>0)display();else{clearInterval(introTimer);$('introNumber').textContent='GO!';$('introNumber').classList.add('goBeat');simpleTone(600,.33,.07,'triangle',1000);introEnding=setTimeout(()=>{$('introNumber').classList.remove('goBeat');done()},410)}},900);
 $('skipIntro').onclick=()=>{$('introNumber').classList.remove('goBeat');done()}
}

function announce(text,cue=true){if(!sound)return;duckTrack(Math.min(4000,900+text.length*80));if(cue)audio('start');try{window.speechSynthesis?.cancel();let u=new SpeechSynthesisUtterance(text);u.lang='ko-KR';u.rate=1.02;window.speechSynthesis?.speak(u)}catch{}}
$('soundBtn').textContent='소리 끄기';$('soundBtn').onclick=()=>{sound=!sound;$('soundBtn').textContent=sound?'소리 끄기':'소리 켜기';window.CrewAudio?.setMuted(!sound);if(!sound){window.speechSynthesis?.cancel();stopMusic()}else if(g?.running)startMusic(rem()<=20?'final':'match');audio('start')};
function showCamera(){let game=$('game');game.classList.remove('demoHunt');game.classList.toggle('camera',!!(camera&&screen==='game'));game.classList.toggle('travel',!!(g?.running&&g.phase==='walk2'));game.dataset.phase=g?.phase||'select';$('cameraState').textContent=camStatus}
// The printed code identifies a zone; it does not measure physical distance.
function cameraReady(){return !!camera&&$('cam').readyState>=2}
function stopTracks(stream){try{stream?.getTracks().forEach(track=>track.stop())}catch{}}
function requestCamera(){return new Promise((resolve,reject)=>{if(!navigator.mediaDevices?.getUserMedia){reject(Error('unsupported'));return}let expired=false;const timer=setTimeout(()=>{expired=true;reject(Error('timeout'))},15000);navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:960},height:{ideal:720}},audio:false}).then(stream=>{clearTimeout(timer);if(expired)stopTracks(stream);else resolve(stream)},e=>{clearTimeout(timer);if(!expired)reject(e)})})}
function waitVideo(v){return new Promise((resolve,reject)=>{let timer=setTimeout(()=>done(Error('video timeout')),7000);function done(err){clearTimeout(timer);v.removeEventListener?.('loadeddata',ready);v.removeEventListener?.('playing',ready);err?reject(err):resolve()}function ready(){if(v.readyState>=2&&v.videoWidth)done()}v.addEventListener?.('loadeddata',ready);v.addEventListener?.('playing',ready);Promise.resolve(v.play()).then(ready,e=>done(e));ready()})}
function cameraFailed(token){if(token!==camToken)return;stopCamera();camStatus='카메라 연결 실패';handState='failed';stageKey='';showCamera();render();toast('카메라를 다시 연결해야 아이템을 획득할 수 있습니다.')}
async function startCamera(){if(cfg.mode!=='field'||camera||camRequest||!g?.running||g.phase!=='hunt'||screen!=='game')return;const token=++camToken;camRequest=true;camStatus='카메라 연결 중';handState='loading';stageKey='';showCamera();render();try{let stream=await requestCamera();if(token!==camToken||!g?.running||cfg.mode!=='field'||g.phase!=='hunt'||screen!=='game'){stopTracks(stream);return}camera=stream;const v=$('cam');v.srcObject=stream;await waitVideo(v);if(token!==camToken)return;camStatus='● 카메라 ON';showCamera();lastVideoTime=-1;lastHandFrame=0;for(const track of stream.getTracks())track.addEventListener?.('ended',()=>cameraFailed(token),{once:true});initHand()}catch(e){cameraFailed(token)}finally{if(token===camToken)camRequest=false}}
function stopCamera(){cancelCarry(false);camToken++;camRequest=false;cancelAnimationFrame(handLoop);handLoop=0;clearGrip();stopTracks(camera);camera=null;$('cam').srcObject=null;camStatus='구역 도착 시 카메라';showCamera()}
function makePlayers(){return ['blue','red'].flatMap(team=>Array.from({length:teamSize(team)},(_,i)=>{let order=team==='blue'?[0,1,3,7,8,2,4,5,6,9]:[2,4,5,6,9,0,1,3,7,8],h=HEROES[order[i]];return{team,num:i+1,hero:h.id,nick:h.name,score:0,locked:0,boost:0,guard:0,x:team==='blue'?13:87,y:teamSize(team)===1?50:28+i*46/(teamSize(team)-1),motion:null,target:null,me:false,inventory:{freeze:1,bomb:1,shield:1,recover:0,boost:0}}}))}
function remainingItems(q){return (q?.items||[]).filter(i=>!i.by)}
function supply(q,n){let keys=n==='A'&&g.cycle===1?['freeze','bomb']:n==='C'&&g.cycle===1?['shield','recover']:[...types].sort(()=>Math.random()-.5).slice(0,2);q.items=['energy','energy',...keys].map((kind,i)=>({id:n+'-'+q.epoch+'-'+i,kind,by:null}));}
function openZone(n,initial=false){let q=g.zones[n];if(q.state!=='standby')return false;q.state='open';q.epoch++;supply(q,n);q.opened=now();q.winner=null;q.closedAt=0;q.lastClaimAt=0;q.botAt=now()+(initial?20000:11000)+Math.random()*3000;g.round++;if(!initial){addLog('ZONE '+n+' OPEN · 에너지 2 / 아이템 2');effect('ZONE '+n+' OPEN','#b9ff6a');audio('open')}return true}
function makePairs(names){let pairs=[];for(let i=0;i<names.length;i+=2)pairs.push([names[i],names[i+1]]);return pairs}
function newTournament(){return{round:1,pairs:makePairs(Array.from({length:cfg.classes},(_,i)=>(i+1)+'반')),index:0,winners:[],champion:null}}
function start(next=false){clearTimeout(collectTimer);$('collectionToast').hidden=true;if(cfg.format==='tournament'){if(!next||!tournament)tournament=newTournament()}else tournament=null;cfg.nick=$('nickname').value.trim().replace(/[^가-힣a-zA-Z0-9 _-]/g,'').slice(0,12);stopCamera();resetEnergy();closeRivals();$('clashCard').classList.remove('show');$('result').classList.remove('show');external=null;captureLock=false;clearGrip();handState=handTracker?'ready':'idle';g={running:true,teamLabels:tournament?{blue:tournament.pairs[tournament.index][0],red:tournament.pairs[tournament.index][1]}:{blue:'청팀',red:'홍팀'},format:cfg.format,openCount:cfg.openCount,cycle:1,mins:cfg.mins,startedAt:now(),elapsed:0,players:makePlayers(),inventory:{freeze:1,bomb:1,shield:1,recover:0,boost:0},pending:null,zones:Object.fromEntries(Z.map(z=>[z.n,{state:'standby',items:[],winner:null,epoch:0,closedAt:0}])),round:0,phase:'select',route:null,pad:null,race:null,review:null,logs:[],highlight:'경기 시작!',training:quickTraining,stats:{claims:0,energy:0,attacks:0,blocks:0},botMoveAt:now()+1000,warningAt:now()+30000,clash:null,recentClaims:[]};let p=self();const old=p.hero,duplicate=g.players.find(other=>other!==p&&other.hero===cfg.hero);if(duplicate){duplicate.hero=old;duplicate.nick=hero(duplicate).name}p.hero=cfg.hero;p.nick=cfg.nick||hero(p).name;p.me=true;p.inventory=g.inventory;if(ability(p)==='pulse')g.inventory.recover=1;if(ability(p)==='phantom')g.inventory.freeze++;openZone('A',true);if(cfg.openCount===2)openZone('C',true);stageKey='';inventoryKey='';lastTick=now();camStatus='구역 도착 시 카메라';go('game');startMusic();audio('start');addLog('경기 시작 · '+active().join(' / ')+' 활성화');render()}
let safetyNext=false,safetyQuick=false;
function showSafety(next=false,quick=false){if(introActive||$('safetyBrief').open)return;safetyNext=next;safetyQuick=quick;stopMusic();$('safetyBrief').showModal();$('safetyAccept').focus()}
function dismissSafety(){if(!$('safetyBrief').open)return;$('safetyBrief').close();}
$('safetyBack').onclick=dismissSafety;
$('safetyBrief').addEventListener('cancel',e=>{e.preventDefault();dismissSafety()});
$('safetyAccept').onclick=()=>{if(!$('safetyBrief').open)return;$('safetyBrief').close();startIntro(safetyNext,safetyQuick)};
$('startGame').onclick=()=>{const nick=$('nickname').value.trim().replace(/[^가-힣a-zA-Z0-9 _-]/g,'').slice(0,12);if(!nick){$('nickError').textContent='게임 닉네임을 입력하세요.';$('nickname').focus();audio('warning');return}cfg.nick=nick;$('nickname').value=nick;showSafety(false,trialEntry)};$('nextMatch').onclick=()=>showSafety(true,false);$('replay').onclick=()=>{tournament=null;stopCamera();go('setup')};
function exit(){closeRivals();if(!g?.running||confirm('경기를 종료할까요?')){if(g)g.running=false;stopMusic();stopCamera();publish();go('home')}}
$('exitGame').onclick=exit;$('lockExit').onclick=exit;
function moveTo(p,x,y,duration=3400){p.facing=x>=p.x?1:-1;p.motion={fromX:p.x,fromY:p.y,toX:clamp(x,4,96),toY:clamp(y,5,95),start:now(),duration};}
function updatePositions(t){for(const p of g.players){if(!p.motion)continue;let m=p.motion,v=clamp((t-m.start)/m.duration,0,1);p.x=m.fromX+(m.toX-m.fromX)*v;p.y=m.fromY+(m.toY-m.fromY)*v;if(v===1)p.motion=null}}
function near(z,p){let angle=((p.num-1)*360/teamSize(p.team)+(p.team==='blue'?180:0))*Math.PI/180;return{x:z.x+Math.cos(angle)*11,y:z.y+Math.sin(angle)*13}}
function beginRoute(n){if(!g?.running||g.phase!=='select'||g.zones[n]?.state!=='open'||!allowUse())return;const p=self(),z=zone(n),q=g.zones[n];g.nextGuide=false;stopCamera();g.route={n,epoch:q.epoch,startX:p.x,startY:p.y};audio('open');p.target=n;g.phase='walk2';g.pad=null;g.race=null;g.review=null;let pos=near(z,p);moveTo(p,pos.x,pos.y,4200);stageKey='';addLog(label(p)+' · ZONE '+n+' 이동');if(cfg.mode==='field')announce('선택한 구역까지 앞을 보며 천천히 걸으세요. 정지 후 도착을 확인하세요.');render()}

function cancelRoute(){if(!g?.running||!walking())return;stopCamera();const p=self();p.motion=null;p.target=null;g.route=null;g.pad=null;g.phase='select';stageKey='';render();publish()}
function arrive(n,code=''){if(!g?.running||!walking()||!g.route||n!==g.route.n)return;if(code!==zone(n).code){$('codeError').textContent='코드가 맞지 않습니다. 선택한 구역 안의 번호를 확인하세요.';return;}let p=self(),z=zone(n),q=g.zones[n];if(q.state!=='open'||q.epoch!==g.route.epoch){stopCamera();g.phase='review';g.review={won:false,n,item:'energy',reason:'이미 구역이 종료되었습니다.',until:now()+1250};g.route=null;p.target=null;stageKey='';render();return}Object.assign(p,near(z,p));p.motion=null;g.phase='hunt';g.race={n,epoch:q.epoch,start:now(),visibleId:null};resetScan();g.zoneEntryCount=remainingItems(q).length;g.zoneMyClaims=0;q.botAt=Math.max(q.botAt,now()+(g.firstArrival?6500:18000));if(!g.firstArrival){g.firstArrival=true;g.warningAt=Math.max(g.warningAt,now()+22000)}stageKey='';audio('open');addLog(label(p)+' · ZONE '+n+' 도착 · '+remainingItems(q).length+'개 남음');clearGrip();captureLock=false;if(cfg.mode==='field'){if(camera){camStatus='● 카메라 ON';showCamera();initHand();render()}else startCamera();announce('구역 안에서 멈춘 상태로 카메라를 천천히 둘러보세요.')}else render()}
function leaveZone(){if(!g?.running||g.phase!=='hunt'||g.pending||captureLock)return;stopCamera();clearGrip();self().target=null;g.route=null;g.race=null;g.phase='select';g.nextGuide=true;stageKey='';render();publish()}
function claim(n,p,epoch,id){const q=g.zones[n];if(!g?.running||q?.state!=='open'||q.epoch!==epoch||p.me&&(!cameraReady()||handState!=='ready'))return false;const pickup=q.items.find(i=>i.id===id&&!i.by);if(!pickup)return false;const k=pickup.kind,it=ITEMS[k],isMe=p.me,t=now();pickup.by=pid(p);pickup.at=t;q.lastClaimAt=t;g.lastClaim={n,by:pid(p),name:p.nick,team:p.team,item:k,at:t};g.recentClaims=[g.lastClaim,...(g.recentClaims||[])].slice(0,8);let remaining=remainingItems(q).length;if(it.points){const gain=Math.round(it.points*(p.boost>t?2:1)*(ability(p)==='nova'?1.2:1));p.score+=gain;addLog(label(p)+' · 에너지 +'+gain);if(isMe){chargeEnergy(gain,p.score);effect('+'+gain,it.color)}}else{p.inventory[k]=(p.inventory[k]||0)+1;addLog(label(p)+' · '+it.name+' 획득');if(isMe)effect(it.name,it.color)}
if(isMe){g.stats.claims++;if(it.points){g.stats.energy++;if(g.training&&g.stats.energy===1){g.warningAt=Math.min(g.warningAt,t+10000);toast('에너지 확보! 공격과 방어도 경험해 보세요.')}}if(g.race?.n===n)g.zoneMyClaims++;}
if(remaining===0){q.state='closed';q.closedAt=t;q.winner={team:p.team,num:p.num,nick:p.nick,hero:p.hero};for(let x of g.players)if(x.target===n)x.target=null;g.lastZoneClosed=t;addLog('ZONE '+n+' CLOSED · 4개 소진');audio('close');if(g.race?.n===n&&g.race.epoch===epoch){stopCamera();g.review={won:g.zoneMyClaims>0,n,item:k,claimCount:g.zoneMyClaims,reason:'4개 모두 획득됨',until:t+1250};g.phase='review';g.race=null;g.route=null;self().target=null}}
else if(g.race?.n===n){g.race.lastPickup=pickup.id;clearGrip();if(g.race.visibleId===pickup.id){g.race.visibleId=null;resetScan();if(!isMe)toast('다른 선수가 먼저 획득했습니다. 다음 아이템을 탐색하세요.')}}
stageKey='';audio(isMe?'collect':'close');render();publish();return true}
function replenish(t=now()){let count=active().length;if(count>=g.openCount)return;if(g.lastZoneClosed&&t-g.lastZoneClosed<850)return;let pool=Z.filter(z=>g.zones[z.n].state==='standby');if(!pool.length&&count===0&&Z.every(z=>g.zones[z.n].state==='closed')){g.cycle++;for(let z of Z){let q=g.zones[z.n];q.state='standby';q.items=[];q.winner=null}pool=[...Z];addLog('새로운 구역 공급 · '+g.cycle+'회차')}
while(count<g.openCount&&pool.length){let i=Math.floor(Math.random()*pool.length),z=pool.splice(i,1)[0];openZone(z.n);count++;stageKey=''}}
function nextRoute(){if(!g?.running||g.phase!=='review')return;g.nextGuide=true;g.phase='select';g.review=null;stageKey='';render();publish()}
function setHint(text,ready=false){
 const hint=$('grabHint');if(hint){if(hint.textContent!==text)hint.textContent=text;hint.classList.toggle('ready',ready)}
}
let handPoint=null,handVisualAt=0,depositTimer=0,collectTimer=0;
const handTuning={sampleMs:65,close:.43,open:.56,release:.57,grabMs:58,releaseMs:70,lostMs:950};
function smoothHand(rawX,rawY,t){
 if(!handPoint||t-handPoint.seen>handTuning.lostMs){
  handPoint={x:rawX,y:rawY,tx:rawX,ty:rawY,seen:t};handVisualAt=t;
 }else{
  const dx=rawX-handPoint.tx,dy=rawY-handPoint.ty,d=Math.hypot(dx,dy);
  const k=d>85?.78:d>35?.64:.46;
  if(d>1.8){handPoint.tx+=dx*k;handPoint.ty+=dy*k}
  handPoint.seen=t
 }
 return handPoint
}
// Compute the *displayed* chest art, including object-fit letterboxing. Only the
// open interior is the target, with a small thumb/hand tracking tolerance.
function chestMouth(){
 const box=$('dropBox'),img=box?.querySelector('img');if(!box||!img)return null;
 const r=img.getBoundingClientRect(),b=box.getBoundingClientRect();
 const aw=img.naturalWidth||800,ah=img.naturalHeight||533,scale=Math.min(r.width/aw,r.height/ah);
 const w=aw*scale,h=ah*scale;if(!w||!h)return null;
 const x=r.left+(r.width-w)/2+w*.51,y=r.top+(r.height-h)/2+h*.535;
 const rx=Math.max(40,w*.46),ry=Math.max(30,h*.41);
 const target=box.querySelector('.chestMouth');
 if(target){target.style.left=(x-b.left)+'px';target.style.top=(y-b.top)+'px';target.style.width=(rx*2)+'px';target.style.height=(ry*2)+'px'}
 return{x,y,rx,ry,w,h};
}
function mouthContains(m,x,y,extra=0){return !!m&&Math.pow((x-m.x)/(m.rx+extra),2)+Math.pow((y-m.y)/(m.ry+extra),2)<=1}
function dropContains(x,y,extra=0){return mouthContains(chestMouth(),x,y,extra)}
function autoDeposit(x,y,rawX=x,rawY=y){if(!carry||carry.depositing)return false;const m=chestMouth();if(!m)return false;const near=mouthContains(m,x,y,22)||mouthContains(m,rawX,rawY,19);if(!near){carry.magnetAt=0;return false}if(!carry.magnetAt)carry.magnetAt=now();if(now()-carry.magnetAt<50&& !mouthContains(m,rawX,rawY,8))return false;return depositItem()}
function syncCarry(){
 const ghost=$('carryGhost'),box=$('dropBox');if(!ghost)return;
 if(!carry){ghost.hidden=true;box?.classList.remove('armed','over','depositing');return}
 const current=document.querySelector('[data-pickup="'+carry.id+'"]');current?.classList.add('heldPickup');
 const mouth=chestMouth(),over=mouthContains(mouth,carry.x,carry.y,6);
 box?.classList.add('armed');box?.classList.toggle('over',over||!!carry.depositing);box?.classList.toggle('depositing',!!carry.depositing);
 if(box){box.disabled=true;const title=box.querySelector('.dropTitle'),txt=carry.depositing?'보석함에 저장 중…':over?'자동 수집!':'보석함에 가까이';if(title&&title.textContent!==txt)title.textContent=txt}
 const discovery=$('discoveryNotice');if(discovery)discovery.classList.add('gripped');
 ghost.hidden=!!carry.depositing;
 if(carry.depositing){setHint('보석함에 넣는 중…',true);return}
 ghost.style.setProperty('--heldColor',ITEMS[carry.kind].color);
 const viewport=$('cameraViewport').getBoundingClientRect();
 ghost.style.left=(carry.x-viewport.left)+'px';ghost.style.top=(carry.y-viewport.top)+'px';
 setHint(over?'보석함에 자동으로 들어갑니다!':'잡은 채 보석함에 가까이 가져가세요.',true);
}
function holdItem(source,id,x,y){
 if(!g?.running||g.phase!=='hunt'||!g.race||!allowUse()||captureLock||rivalOpen||!cameraReady()||source!=='hand'||handState!=='ready'||g.race.visibleId!==id)return false;
 const q=g.zones[g.race.n],p=q.items.find(i=>!i.by&&i.id===id);if(!p)return false;
 carry={id,kind:p.kind,source,x,y,start:now(),lastSeen:now(),match:g,race:g.race,releaseSince:0,depositing:false};captureLock=true;
 const ghost=$('carryGhost');ghost.innerHTML='<span class="carryRing"></span><canvas class="itemModel" data-kind="'+p.kind+'" aria-hidden="true"></canvas><b>'+ITEMS[p.kind].name+'</b>';
 g.holding={n:g.race.n,by:pid(self()),item:p.kind,at:now()};
 syncCarry();audio('grab');try{navigator.vibrate?.(22)}catch{}
 const vp=$('cameraViewport').getBoundingClientRect();if(vp.width&&vp.height)window.PhantomFX?.burst('power',ITEMS[p.kind].color,{x:(x-vp.left)/vp.width,y:(y-vp.top)/vp.height});publish();return true;
}
// Animation is driven at display-frame rate even if inference is slower.
function drawHand(t){
 if(!handPoint||handPoint.seen==null||t-handPoint.seen>handTuning.lostMs)return;
 const dt=clamp(t-(handVisualAt||t-16),5,42);handVisualAt=t;
 const k=1-Math.exp(-dt/34);
 handPoint.x+=(handPoint.tx-handPoint.x)*k;handPoint.y+=(handPoint.ty-handPoint.y)*k;
 const cursor=$('handCursor'),vp=$('cameraViewport').getBoundingClientRect();
 cursor.style.left=(handPoint.x-vp.left)+'px';cursor.style.top=(handPoint.y-vp.top)+'px';
 if(carry&&!carry.depositing){carry.x=handPoint.x;carry.y=handPoint.y;const mouth=chestMouth();const over=mouthContains(mouth,carry.x,carry.y,6);cursor.classList.toggle('ready',over);cursor.classList.toggle('holding',true);
  const ghost=$('carryGhost');ghost.style.left=(carry.x-vp.left)+'px';ghost.style.top=(carry.y-vp.top)+'px';
  if(carry.over!==over){carry.over=over;syncCarry()}
  if(autoDeposit(carry.x,carry.y))return
 }
}
function clearDepositVisual(){
 clearTimeout(depositTimer);depositTimer=0;const fall=$('depositGem');if(fall){fall.hidden=true;fall.classList.remove('fall');fall.innerHTML=''}
}
function cancelCarry(notice=false){
 const old=carry;carry=null;captureLock=false;pointerDrag=null;clearDepositVisual();if(g)g.holding=null;
 const ghost=$('carryGhost');if(ghost){ghost.hidden=true;ghost.innerHTML=''}
 const box=$('dropBox');if(box){box.disabled=true;box.classList.remove('armed','over','depositing');const title=box.querySelector('.dropTitle');if(title)title.textContent='내 보석함'}
 $('handCursor')?.classList.remove('holding');all('.heldPickup').forEach(el=>el.classList.remove('heldPickup'));
 const discovery=$('discoveryNotice');if(discovery)discovery.classList.remove('gripped');
 if(old&&notice){setHint('아이템 가까이에서 다시 잡아 주세요.');audio('warning')}if(old&&g?.running)publish()
}
function showCollected(kind,points){
 const el=$('collectionToast');if(!el)return;clearTimeout(collectTimer);el.hidden=false;el.style.setProperty('--collectColor',ITEMS[kind].color);
 el.querySelector('strong').textContent=points?'에너지 +'+points:ITEMS[kind].name+' 획득!';
 el.querySelector('small').textContent='보석함 저장 완료';
 el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop');
 collectTimer=setTimeout(()=>{el.hidden=true;el.classList.remove('pop')},1050)
}
function depositItem(){
 if(!carry||carry.depositing||carry.source!=='hand'||handState!=='ready'||!g?.running||carry.match!==g||carry.race!==g.race||g.phase!=='hunt'||!allowUse()||!cameraReady())return false;
 const hold=carry,mouth=chestMouth(),vp=$('cameraViewport').getBoundingClientRect(),fall=$('depositGem');
 if(!mouth||!fall||!vp.width||!vp.height)return false;
 hold.depositing=true;hold.depositAt=now();syncCarry();$('handCursor').style.display='none';
 fall.innerHTML='<canvas class="itemModel" data-kind="'+hold.kind+'" aria-hidden="true"></canvas>';fall.hidden=false;
 fall.style.left=(hold.x-vp.left)+'px';fall.style.top=(hold.y-vp.top)+'px';
 fall.style.setProperty('--dropDX',(mouth.x-hold.x)+'px');fall.style.setProperty('--dropDY',(mouth.y-hold.y)+'px');fall.style.setProperty('--dropDepth',Math.max(5,mouth.h*.10)+'px');fall.style.setProperty('--dropColor',ITEMS[hold.kind].color);
 fall.classList.remove('fall');void fall.offsetWidth;fall.classList.add('fall');audio('grab');
 // Hold the reservation until the gem lands. Commit exactly once, on landing.
 depositTimer=setTimeout(()=>{
  if(carry!==hold)return;
  if(!g?.running||g!==hold.match||g.race!==hold.race||!cameraReady()||handState!=='ready'||!allowUse()){cancelCarry(false);return}
  const before=self().score;cancelCarry(false);
  const ok=claim(hold.race.n,self(),hold.race.epoch,hold.id);if(!ok)return;
  showCollected(hold.kind,self().score-before);
  const current=$('dropBox');if(current){current.classList.add('deposited');const title=current.querySelector('.dropTitle');if(title)title.textContent='획득 완료!';clearTimeout(depositFlash);depositFlash=setTimeout(()=>{const b=$('dropBox');b?.classList.remove('deposited');if(b&&!carry)b.querySelector('.dropTitle').textContent='내 보석함'},650)}
  window.PhantomFX?.burst('capture',ITEMS[hold.kind].color,{x:(mouth.x-vp.left)/vp.width,y:(mouth.y-vp.top)/vp.height});
  try{navigator.vibrate?.([35,35,65])}catch{}clearGrip()
 },460);
 return true;
}
function releaseCarry(x,y){
 if(!carry||carry.depositing)return false;
 const mouth=chestMouth();if(mouthContains(mouth,x,y,26)||mouthContains(mouth,carry.x,carry.y,26))return depositItem();
 cancelCarry(true);clearGrip();render();return false
}
function clearGrip(){
 grip={key:'',open:false,frames:0,openAt:0,closeAt:0};handPoint=null;
 const cursor=$('handCursor');if(cursor){cursor.style.display='none';cursor.classList.remove('ready','holding')}
}
// Same-origin explicit model and runtime paths; retry non-SIMD build.
async function prepareHand(){
 if(handTracker)return handTracker;if(handPromise)return handPromise;
 handError='';handPromise=(async()=>{
  const root=new URL('vendor/',location.href);
  const mod=await import(new URL('vision_bundle.js?v=21',root).href);
  const response=await fetch(new URL('hand_landmarker.task',root).href,{cache:'force-cache'});if(!response.ok)throw Error('model HTTP '+response.status);
  const buffer=new Uint8Array(await response.arrayBuffer());if(buffer.length<1000000)throw Error('model invalid size');
  const wasmRoot=new URL('wasm/',root).href.replace(/\/$/,'');
  const preferred=await mod.FilesetResolver.forVisionTasks(wasmRoot);
  const fallback={wasmLoaderPath:wasmRoot+'/vision_wasm_nosimd_internal.js',wasmBinaryPath:wasmRoot+'/vision_wasm_nosimd_internal.wasm'};
  const choices=[preferred];if(preferred.wasmBinaryPath!==fallback.wasmBinaryPath)choices.push(fallback);
  let error;for(const vision of choices){try{
   const engine=await import(vision.wasmLoaderPath+'?v=21b');
   self.ModuleFactory=engine.default;self.Module=undefined;
   const canvas=document.createElement('canvas');canvas.width=320;canvas.height=240;
   handTracker=await mod.HandLandmarker.createFromOptions({...vision,wasmLoaderPath:undefined},{canvas,baseOptions:{modelAssetBuffer:buffer.slice(),delegate:'CPU'},runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.4,minHandPresenceConfidence:.4,minTrackingConfidence:.45});
   return handTracker
  }catch(e){error=e;console.warn('Hand runtime attempt:',e)}}
  throw error||Error('hand runtime unavailable')
 })();
 try{return await handPromise}catch(e){handError=String(e?.message||e).slice(0,160);throw e}finally{handPromise=null}
}
function handReadyForZone(){if(g?.race&&!g.race.handReady){g.race.handReady=true;resetScan();const t=now();let q=g.zones[g.race.n];q.botAt=Math.max(q.botAt,t+(g.stats.claims===0?26000:8500));g.warningAt=Math.max(g.warningAt,t+12000)}}
async function initHand(){if(handTracker){handState='ready';handReadyForZone();stageKey='';if(camera&&!handLoop)handLoop=requestAnimationFrame(trackHand);render();return}if(handBusy)return;handBusy=true;handState='loading';stageKey='';render();try{await prepareHand();handState='ready';handReadyForZone();if(camera&&g?.running&&g.phase==='hunt'&&!handLoop)handLoop=requestAnimationFrame(trackHand)}catch(e){console.warn('Hand recognition unavailable:',e);handState='failed'}finally{handBusy=false;stageKey='';if(g?.running)render()}}
function retryHand(){if(!camera||handBusy||captureLock)return;try{handTracker?.close?.()}catch{}handTracker=null;handError='';lastVideoTime=-1;initHand()}
function pinchRatio(l,aspect=1){let d=(a,b)=>Math.hypot((l[a].x-l[b].x)*aspect,l[a].y-l[b].y);return d(4,8)/Math.max(.025,d(0,9))}
// Exploration uses local orientation changes or coherent visual motion. No video saved.
let cameraOrientation=null,scanCanvas=null,scanCtx=null;
function angleDiff(a,b){return Math.abs(((a-b+540)%360)-180)}
window.addEventListener('deviceorientation',e=>{if([e.alpha,e.beta,e.gamma].some(v=>v!=null&&Number.isFinite(v)))cameraOrientation=[e.alpha,e.beta,e.gamma].map(v=>Number.isFinite(v)?v:0)},{passive:true});
function enableOrientation(){try{if(typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission==='function')DeviceOrientationEvent.requestPermission().catch(()=>{})}catch{}}
function resetScan(){if(g?.race){g.race.scan={origin:cameraOrientation?.slice()||null,prev:null,progress:0,last:0,started:now(),pulse:0};}}
function scanFrame(t){
 const r=g?.race;if(!r||r.visibleId||!cameraReady()||handState!=='ready'||!allowUse()||rivalOpen)return;
 if(!r.scan)resetScan();const scan=r.scan,v=$('cam');if(now()-scan.started<500||t-scan.last<115)return;scan.last=t;
 let orient=0;if(cameraOrientation){if(!scan.origin)scan.origin=cameraOrientation.slice();orient=Math.hypot(...cameraOrientation.map((x,i)=>angleDiff(x,scan.origin[i])));if(orient>105){scan.origin=cameraOrientation.slice();orient=0}}
 let motion=0;try{
  if(!scanCanvas){scanCanvas=document.createElement('canvas');scanCanvas.width=80;scanCanvas.height=60;scanCtx=scanCanvas.getContext('2d',{willReadFrequently:true})}
  scanCtx.drawImage(v,0,0,80,60);const d=scanCtx.getImageData(0,0,80,60).data,gray=new Uint8Array(4800);for(let i=0;i<gray.length;i++)gray[i]=(d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11);
  if(scan.prev){const scores=[0,0,0,0],counts=[0,0,0,0];let mean=0,num=0;
   for(let y=5;y<55;y+=3)for(let x=4;x<76;x+=3){if(x>=20&&x<=60&&y>=15&&y<=45)continue;let k=y*80+x;mean+=gray[k]-scan.prev[k];num++}
   mean/=Math.max(1,num);
   for(let y=5;y<55;y+=3)for(let x=4;x<76;x+=3){if(x>=20&&x<=60&&y>=15&&y<=45)continue;let k=y*80+x,j=(x>=40?1:0)+(y>=30?2:0);scores[j]+=Math.abs(gray[k]-scan.prev[k]-mean);counts[j]++}
   const av=scores.map((n,i)=>n/Math.max(1,counts[i]));if(av.filter(n=>n>7).length>=3)motion=Math.min(.33,av.reduce((a,b)=>a+b,0)/155);
  }scan.prev=gray;
 }catch{}
 scan.progress=Math.min(1,Math.max(scan.progress,orient/15)+motion);
 const gauge=$('scanGauge');if(gauge)gauge.style.setProperty('--scanProgress',Math.round(scan.progress*100)+'%');
 if(scan.progress>.16&&now()-scan.pulse>700){scan.pulse=now();audio('scan')}
 if(scan.progress<1)return;
 const q=g.zones[r.n],left=remainingItems(q);if(!left.length)return;const next=(g.stats.claims===0&&left.find(i=>i.kind==='energy'))||rand(left);
 r.visibleId=next.id;r.discoveredAt=now();clearGrip();stageKey='';audio('discover');window.PhantomFX?.burst('power',ITEMS[next.kind].color,{x:.5,y:.37});try{navigator.vibrate?.(35)}catch{};toast('아이템 발견!');announce('아이템 발견! 손으로 아이템을 잡고 보석함에 넣으세요.',false);addLog(label(self())+' · '+ITEMS[next.kind].name+' 발견');render();
}
let lastHandFrame=0,lastVideoTime=-1;
function trackHand(t){
 handLoop=0;if(!camera||!g?.running||!handTracker)return;handLoop=requestAnimationFrame(trackHand);
 if(screen!=='game'||g.phase!=='hunt'||!g.race||!allowUse()||rivalOpen||!cameraReady()){
  if(carry?.source==='hand')cancelCarry(false);clearGrip();return;
 }
 if(carry?.depositing)return;
 if(!g.race.visibleId){scanFrame(t);clearGrip();return}
 drawHand(t);
 const v=$('cam'),orbs=all('.pickup[data-pickup]:not(.depleted)');
 if(!orbs.length||v.readyState<2||!v.videoWidth||v.currentTime===lastVideoTime||t-lastHandFrame<handTuning.sampleMs)return;
 lastHandFrame=t;lastVideoTime=v.currentTime;let result;
 try{result=handTracker.detectForVideo(v,performance.now())}
 catch(e){console.warn(e);handError=String(e?.message||e).slice(0,160);handState='failed';cancelAnimationFrame(handLoop);handLoop=0;cancelCarry(false);clearGrip();stageKey='';render();return}
 const l=result.landmarks?.[0],cursor=$('handCursor');
 if(!l){
  if(carry?.source==='hand'){
   carry.releaseSince=0;
   if(now()-carry.lastSeen>handTuning.lostMs){cancelCarry(true);clearGrip();render()}
  }else if(!handPoint||t-handPoint.seen>250){clearGrip();orbs.forEach(o=>o.classList.remove('ready','activePickup'));setHint('손으로 아이템을 잡고 보석함에 넣으세요.')}
  return;
 }
 const vr=v.getBoundingClientRect(),scale=Math.max(vr.width/v.videoWidth,vr.height/v.videoHeight);
 const rawX=vr.left+(l[4].x+l[8].x)/2*v.videoWidth*scale-(v.videoWidth*scale-vr.width)/2,
 rawY=vr.top+(l[4].y+l[8].y)/2*v.videoHeight*scale-(v.videoHeight*scale-vr.height)/2;
 const ratio=pinchRatio(l,v.videoWidth/v.videoHeight),point=smoothHand(rawX,rawY,t),x=point.tx,y=point.ty;
 cursor.style.display='block';drawHand(t);
 if(carry?.depositing)return;
 if(carry){
  carry.lastSeen=now();const mouth=chestMouth(),near=mouthContains(mouth,x,y,7)||mouthContains(mouth,carry.x,carry.y,5);
  cursor.classList.toggle('ready',near);cursor.classList.add('holding');if(near)carry.lastMouthAt=now();
  if(autoDeposit(carry.x,carry.y,rawX,rawY))return;
  if(ratio>handTuning.release){
   if(!carry.releaseSince)carry.releaseSince=t;
   const releaseWait=near?handTuning.releaseMs:165;
   if(t-carry.releaseSince>=releaseWait){releaseCarry(x,y);clearGrip()}
  }else if(ratio<.49)carry.releaseSince=0;
  return;
 }
 orbs.forEach(o=>o.classList.remove('ready','activePickup'));
 let target=null,best=Infinity;
 for(const o of orbs){
  const b=o.querySelector('canvas')?.getBoundingClientRect()||o.getBoundingClientRect();
  const d=Math.hypot(x-b.left-b.width/2,y-b.top-b.height/2),radius=Math.max(30,Math.min(b.width,b.height)*.78);
  if(d<radius&&d<best){target=o;best=d}
 }
 const key=target?.dataset.pickup||'';
 if(ratio>handTuning.open){grip.open=true;grip.openAt=t;grip.closeAt=0}
 if(grip.key!==key){grip.key=key;grip.closeAt=0;grip.frames=0}
 cursor.classList.toggle('ready',!!target);cursor.classList.remove('holding');
 if(target){
  target.classList.add('ready','activePickup');
  if(grip.open&&t-grip.openAt<1100&&ratio<handTuning.close){
   if(!grip.closeAt)grip.closeAt=t;
   if(t-grip.closeAt>=handTuning.grabMs){grip.open=false;holdItem('hand',key,point.x,point.y)}
  }else if(ratio>.49)grip.closeAt=0;
 }
 if(!carry)setHint(target?'엄지와 검지를 모아 아이템을 잡으세요.':'손으로 아이템을 잡고 보석함에 넣으세요.',!!target);
}
let selectedAttack='freeze';
function clash(from,to,result,weapon=null){if(from.me||to.me||g.spectating)audio(result==='BLOCK'||result==='SHIELD'?'shield':result==='INCOMING'?'warning':['FREEZE','STUN','COUNTER'].includes(result)?'attack':'open');g.clash={from:{...from,motion:null},to:{...to,motion:null},result,weapon,at:now()};if(!walking()&&(from.me||to.me)&&screen==='game'){window.PhantomFX?.clash(result,!!from.me,!!to.me,weapon);$('clashCard').innerHTML=clashHTML(g.clash);$('clashCard').classList.add('show');clearTimeout(clashHide);clashHide=setTimeout(()=>$('clashCard').classList.remove('show'),result==='BLOCK'?3200:2200)}}
function clashHTML(v){const item=ITEMS[v.weapon],txt=v.result==='BLOCK'?'방어 성공':v.result==='COUNTER'?'반격 성공':v.result==='FREEZE'?'프리즈 10초':v.result==='STUN'?'정지 20초':v.result==='INCOMING'?'공격 경고':v.result==='SHIELD'?'보호막':v.result;if(pid(v.from)===pid(v.to))return '<div class="soloPower">'+portrait(v.from)+'<div><strong>'+txt+'</strong><br><b>'+label(v.from)+'</b></div></div>';return '<div class="clashhero">'+portrait(v.from)+'<b>'+label(v.from)+'</b></div><div class="clashresult"><span style="--weaponColor:'+(item?.color||'#79ffd3')+'">'+itemIcon(v.weapon||'shield')+'</span><strong>'+txt+'</strong>'+(item?'<small>'+item.name+'</small>':'')+'</div><div class="clashhero">'+portrait(v.to)+'<b>'+label(v.to)+'</b></div>'}
function closeRivals(){rivalOpen=false;$('abilityPanel').classList.remove('show')}
function openRivals(){if(!allowUse()||captureLock||!attackTotal(g.inventory)){toast('게임 아이템을 확보한 후 사용하세요.');return}const weapons=availableAttack(g.inventory);rivalOpen=true;g.rivalOpenedAt=now();clearGrip();$('abilityPanel').classList.add('show');if(weapons.length===1){selectedAttack=weapons[0];renderRivals();return} $('panelTitle').textContent='공격 아이템 선택';$('panelHelp').textContent='사용할 아이템을 선택하세요.';$('abilityPanel').setAttribute('aria-label','공격 아이템 선택');$('rivalList').innerHTML=weapons.map(k=>'<button data-weapon="'+k+'" class="utilityChoice weaponChoice" style="--utility:'+ITEMS[k].color+'"><span class="utilityIcon">'+itemIcon(k)+'</span><div><b>'+ITEMS[k].name+'</b><small>'+ITEMS[k].description+'</small></div><span>'+g.inventory[k]+'개</span></button>').join('');all('[data-weapon]').forEach(b=>b.onclick=()=>{selectedAttack=b.dataset.weapon;renderRivals()})}
function renderRivals(){$('panelTitle').textContent=ITEMS[selectedAttack].name+' · 대상 선택';$('panelHelp').textContent=ITEMS[selectedAttack].description+' · 상대 캐릭터에만 적용';$('abilityPanel').setAttribute('aria-label','공격 대상 선택');$('rivalList').innerHTML=g.players.filter(p=>p.team!==cfg.team).map(p=>'<button data-rival="'+p.num+'" '+(p.locked>now()?'disabled':'')+'>'+portrait(p)+'<div><b>'+p.nick+'</b><small>'+hero(p).name+' · '+(p.team==='blue'?'청팀':'홍팀')+' '+p.num+'번</small></div><span>'+(p.locked>now()?'게임 대기':itemIcon(selectedAttack))+'</span></button>').join('');all('[data-rival]').forEach(b=>b.onclick=()=>applyAttack(Number(b.dataset.rival),selectedAttack))}
function openItems(){if(!allowUse()||captureLock)return;const available=['recover','boost'].filter(k=>g.inventory[k]>0);if(!available.length)return;$('panelTitle').textContent='보유 아이템';$('panelHelp').textContent='사용할 아이템을 선택하세요.';$('abilityPanel').setAttribute?.('aria-label','보유 아이템');$('rivalList').innerHTML=available.map(k=>'<button data-utility="'+k+'" class="utilityChoice" style="--utility:'+ITEMS[k].color+'"><span class="utilityIcon">'+itemIcon(k)+'</span><div><b>'+ITEMS[k].name+'</b><small>'+(k==='recover'?'대기 중인 팀원 회복':'에너지 획득 2배')+'</small></div><span>'+g.inventory[k]+'개</span></button>').join('');all('[data-utility]').forEach(b=>b.onclick=()=>{closeRivals();consume(b.dataset.utility)});rivalOpen=true;clearGrip();$('abilityPanel').classList.add('show')}
$('itemButton').onclick=openItems;
function quickAttack(){if(captureLock)return;if(g?.pending){counter();return}if(!allowUse()||!attackTotal(g.inventory))return;openRivals()}
$('powerButton').onclick=quickAttack;$('defenseButton').onclick=()=>consume('shield');$('zoneMove').onclick=()=>{if(!g?.running)return;if(g.phase==='review')nextRoute();else if(walking())cancelRoute();else if(g.phase==='hunt'){leaveZone()}else{stageKey='';render()}};$('closeAbility').onclick=closeRivals;
function lockAvatar(p,k,t=now()){p.locked=t+ITEMS[k].duration;p.lockKind=k;p.motion=null}
function applyAttack(num,k){if(!attackTypes.includes(k)||!allowUse()||!g.inventory[k])return;let p=self(),t=now(),opp=g.players.find(a=>a.team!==p.team&&a.num===num&&a.locked<=t);if(!opp){toast('현재 선택할 수 없는 캐릭터입니다.');renderRivals();return}closeRivals();g.inventory[k]--;g.stats.attacks++;if(opp.guard>t||((opp.inventory?.shield||0)>0&&Math.random()<.25)){if(opp.guard>t)opp.guard=0;else opp.inventory.shield--;clash(p,opp,'BLOCK',k);effect('방어 성공',ITEMS.shield.color);addLog(label(p)+' '+ITEMS[k].name+' · '+label(opp)+' 방어 성공')}else{lockAvatar(opp,k,t);clash(p,opp,attackResult(k),k);effect(ITEMS[k].name+' '+(ITEMS[k].duration/1000)+'초!',ITEMS[k].color);addLog(label(p)+' → '+label(opp)+' · '+ITEMS[k].name+' '+ITEMS[k].duration/1000+'초');audio(k==='bomb'?'attack':'freeze')}render()}
function consume(k){if(captureLock||!g?.running||walking()||g.phase==='review'||!g.inventory[k]||self().locked>now()||g.pending&&!['shield','freeze','bomb'].includes(k))return;const p=self(),t=now();if(k==='shield'&&g.pending){defend();return}if(attackTypes.includes(k)){quickAttack();return}
if(k==='shield'){if(p.guard>t){toast('이미 보호막이 활성화되어 있습니다.');return}g.inventory[k]--;p.guard=t+(ability(p)==='guardian'?25000:15000);clash(p,p,'SHIELD');effect('SHIELD',ITEMS.shield.color);addLog(label(p)+' · 보호막 활성화');audio('shield')}
else if(k==='recover'){let mates=g.players.filter(a=>a.team===p.team&&a.locked>t);if(!mates.length){toast('현재 지원이 필요한 팀원이 없습니다.');return}let mate=rand(mates);g.inventory[k]--;mate.locked=0;clash(p,mate,'RECOVERY');effect('RECOVERY',ITEMS.recover.color);addLog(label(p)+' · '+label(mate)+' 회복')}
else if(k==='boost'){if(p.boost>t){toast('부스터 발동 중입니다.');return}g.inventory[k]--;p.boost=t+(ability(p)==='solar'?35000:25000);clash(p,p,'BOOST ×2');effect('×2 BOOST',ITEMS.boost.color);addLog(label(p)+' · 에너지 부스터 활성화')}
render()}
function incoming(){if(g?.training&&rivalOpen&&now()-(g.rivalOpenedAt||0)<10000){g.warningAt=now()+1500;return}if(!g?.running||captureLock||!['select','hunt'].includes(g.phase)||g.pending||self().locked>now()||screen!=='game')return;let enemy=rand(g.players.filter(p=>p.team!==cfg.team&&p.locked<=now()&&attackTotal(p.inventory)>0));if(!enemy)return;const k=rand(availableAttack(enemy.inventory));enemy.inventory[k]--;if(self().guard>now()){self().guard=0;g.stats.blocks++;clash(enemy,self(),'BLOCK',k);effect('방어 성공',ITEMS.shield.color);addLog(label(enemy)+' '+ITEMS[k].name+' · '+label(self())+' 방어 성공');return}
closeRivals();g.pending={enemy:label(enemy),source:{...enemy},weapon:k,until:now()+6500};clash(enemy,self(),'INCOMING',k);audio('warning');addLog(label(enemy)+' → '+label(self())+' · '+ITEMS[k].name+' 경고');render()}
function defend(){if(!g?.pending||g.inventory.shield<=0||now()>=g.pending.until)return;let {source,weapon}=g.pending;g.pending=null;g.inventory.shield--;g.stats.blocks++;clash(source,self(),'BLOCK',weapon);effect('방어 성공',ITEMS.shield.color);addLog(label(source)+' '+ITEMS[weapon].name+' · '+label(self())+' 방어 성공');audio('shield');render()}
function counter(){if(!g?.running||!g.pending||walking()||!attackTotal(g.inventory)||now()>=g.pending.until)return;const source=g.players.find(p=>pid(p)===pid(g.pending.source));if(!source)return;const k=availableAttack(g.inventory)[0];g.pending=null;g.inventory[k]--;g.stats.attacks++;g.stats.blocks++;lockAvatar(source,k);source.guard=0;clash(self(),source,'COUNTER',k);effect('반격 성공',ITEMS[k].color);addLog(label(self())+' → '+label(source)+' '+ITEMS[k].name+' 반격 성공');audio('freeze');render()}
$('shieldNow').onclick=defend;$('counterNow').onclick=counter;

function finish(){if(!g?.running)return;closeRivals();g.running=false;g.pending=null;stopMusic();audio('victory');stopCamera();let b=score('blue'),r=score('red'),winner=b===r?null:g.teamLabels[b>r?'blue':'red'];$('winner').textContent=winner?winner+' 승리':'무승부';$('finalScore').textContent=format(b)+' : '+format(r);const st=g.stats||{};$('matchSummary').innerHTML='<div class="summaryHero">'+portrait(self())+'<div><b>'+label(self())+'</b><strong>'+format(self().score)+' <small>에너지</small></strong></div></div><div class="summaryStats"><div><b>'+Number(st.claims||0)+'</b><small>수집</small></div><div><b>'+Number(st.attacks||0)+'</b><small>공격</small></div><div><b>'+Number(st.blocks||0)+'</b><small>방어 · 반격</small></div></div>';$('nextMatch').hidden=true;$('tournamentResult').textContent='';if(tournament){if(!winner){$('tournamentResult').textContent='무승부 · 동일 경기 재진행';$('nextMatch').textContent='재경기';$('nextMatch').hidden=false}else{tournament.winners.push(winner);tournament.index++;if(tournament.index>=tournament.pairs.length){if(tournament.winners.length===1){tournament.champion=winner;$('tournamentResult').textContent='🏆 최종 우승 · '+winner}else{tournament.pairs=makePairs(tournament.winners);tournament.winners=[];tournament.index=0;tournament.round++}}if(!tournament.champion){$('tournamentResult').textContent=winner+' 다음 라운드 진출 · 다음 경기 '+tournament.pairs[tournament.index].join(' vs ');$('nextMatch').textContent='다음 경기';$('nextMatch').hidden=false}}}$('result').classList.add('show');addLog(winner?'경기 종료 · '+winner+' 승리':'경기 종료 · 무승부');render();publish()}
function zoneMapHTML(z,q){let guide=g?.training&&!g.firstArrival&&z.n==='A';let left=remainingItems(q);let open=q?.state==='open';let en=left.filter(x=>x.kind==='energy').length,items=left.length-en;return '<span aria-hidden="true" class="zoneBoundary '+(q?.state||'standby')+'" style="--zc:'+zoneThemes[z.n][0]+';left:'+z.x+'%;top:'+z.y+'%"></span><button class="phoneZone '+(q?.state||'standby')+(guide?' firstZone':'')+'" data-zone="'+z.n+'" style="--zc:'+zoneThemes[z.n][0]+';left:'+z.x+'%;top:'+z.y+'%" '+(!open?'disabled':'')+' aria-label="구역 '+z.n+' '+z.place+' '+(open?'에너지 '+en+'개 아이템 '+items+'개':'대기 또는 닫힘')+'"><b>'+z.n+'</b><small class="zonePlaceText">'+z.place+'</small><span class="zoneMini">'+(open?'<i class="energyDot"></i>'+en+' <i class="powerDot"></i>'+items:q?.state==='closed'?'소진':'대기')+'</span></button>'}
function phoneTokens(){let root=$('phoneTokens');if(!root||!g)return;for(const p of g.players){let el=root.querySelector('[data-phone-token="'+pid(p)+'"]');if(!el){el=document.createElement('span');el.dataset.phoneToken=pid(p);root.append(el)}el.className='phoneToken '+p.team+(p.me?' me':'')+(p.locked>now()?' frozen':'')+(p.motion?' moving':'');el.style.left=p.x+'%';el.style.top=p.y+'%';el.style.setProperty('--facing',p.facing||1);const k=p.hero+'|'+p.me;if(el.dataset.heroKey!==k){el.dataset.heroKey=k;el.innerHTML='<span class="phoneAvatar avatar-'+hero(p).id+'"></span><b>'+(p.me?'나':p.num)+'</b>'}}}
// The trial renders the same match state in both the spectator screen and student controller.
function drawGamePath(el,container,from,to){
 if(!el||!container||!from||!to){if(el)el.hidden=true;return}
 const rect=container.getBoundingClientRect(),dx=(to.x-from.x)*rect.width/100,dy=(to.y-from.y)*rect.height/100;
 if(!rect.width||!rect.height||Math.hypot(dx,dy)<5){el.hidden=true;return}
 el.hidden=false;el.style.left=from.x+'%';el.style.top=from.y+'%';el.style.width=Math.hypot(dx,dy)+'px';el.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';
}
function renderLiveScreen(){
 if(!g||screen!=='game')return;
 const root=$('liveTokens'),map=$('liveCourt'),zones=$('liveZones'),p=self(),t=now();
 if(!root||!map||!zones)return;
 $('studentMode').textContent=g.phase==='walk2'?'구역 이동':g.phase==='hunt'?'카메라 탐색':g.phase==='review'?'구역 종료':'구역 선택';
 $('liveOpen').textContent=active().length?active().join(' · ')+' OPEN':'다음 구역 준비';
 $('liveEvent').textContent=g.running?(g.holding?((g.players.find(v=>pid(v)===g.holding.by)?.nick||'선수')+' · '+ITEMS[g.holding.item].name+' 수집 중'):g.highlight||'경기 진행 중'):'경기 종료';
 for(const z of Z){
  const q=g.zones[z.n];let el=zones.querySelector('[data-live-zone="'+z.n+'"]');
  if(!el){el=document.createElement('div');el.dataset.liveZone=z.n;el.style.left=z.x+'%';el.style.top=z.y+'%';el.style.setProperty('--zc',zoneThemes[z.n][0]);zones.append(el)}
  const stock=remainingItems(q).length,key=q.state+'|'+stock+'|'+(g.route?.n===z.n||g.race?.n===z.n);
  if(el.dataset.key!==key){el.dataset.key=key;el.className='liveZone '+q.state+((g.route?.n===z.n||g.race?.n===z.n)?' destination':'');el.innerHTML='<span class="liveZoneRing"></span><b>'+z.n+'</b><small>'+(q.state==='open'?'◆ '+stock:q.state==='closed'?'CLOSED':'대기')+'</small>'}
 }
 for(const el of [...root.children])if(!g.players.some(q=>pid(q)===el.dataset.livePlayer))el.remove();
 for(const q of g.players){
  const id=pid(q);let el=root.querySelector('[data-live-player="'+id+'"]');if(!el){el=document.createElement('div');el.dataset.livePlayer=id;root.append(el)}
  const key=q.hero+'|'+q.nick+'|'+q.me;if(el.dataset.key!==key){el.dataset.key=key;el.innerHTML='<span class="liveAvatar avatar-'+hero(q).id+'"></span><b></b>';el.querySelector('b').textContent=q.me?q.nick:q.num}
  el.className='livePlayer '+q.team+(q.me?' me':'')+(q.motion?' moving':'')+(q.locked>t?' frozen':'')+(q.guard>t?' guard':'')+(g.holding?.by===id?' carrying':'');el.style.left=q.x+'%';el.style.top=q.y+'%';el.style.setProperty('--facing',q.facing||1);el.title=label(q);decorateAvatar(el,q,g,t);
 }
 drawGamePath($('liveRoute'),map,g.phase==='walk2'?p:null,g.phase==='walk2'&&g.route?zone(g.route.n):null);
 const claimEvent=g.lastClaim,burst=$('liveBurst');
 if(claimEvent&&t-claimEvent.at<1400){const z=zone(claimEvent.n);if(z){burst.hidden=false;burst.style.left=z.x+'%';burst.style.top=z.y+'%';const key=claimEvent.at+'|'+claimEvent.by;if(burst.dataset.key!==key){burst.dataset.key=key;burst.classList.remove('explode');void burst.offsetWidth;burst.classList.add('explode');burst.textContent=ITEMS[claimEvent.item]?.name||'획득'}}}else burst.hidden=true;
 $('liveAttack').hidden=true;window.PhantomFX?.boardState(snapshot());updateSpectatorFeed('liveCombatFeed',g,t);
 updateTravelGuide();
}
function decorateAvatar(el,p,s,t){
 const locked=p.locked>t,kind=p.lockKind==='bomb'?'bomb':'freeze';el.classList.toggle('stunned',locked&&kind==='bomb');el.classList.toggle('iceLocked',locked&&kind==='freeze');
 let effect=el.querySelector('.avatarEffect');if(!effect){effect=document.createElement('span');effect.className='avatarEffect';el.append(effect)}
 const secs=Math.ceil((p.locked-t)/1000);effect.hidden=!locked;effect.textContent=locked?(kind==='bomb'?'정지 ':'❄ ')+secs+'초':'';
 const event=(s.recentClaims||[]).find(e=>e.by===pid(p)&&t-e.at<3200);let pick=el.querySelector('.avatarPickup');if(!pick){pick=document.createElement('span');pick.className='avatarPickup';el.append(pick)}
 pick.hidden=!event;if(event&&pick.dataset.key!==String(event.at)){pick.dataset.key=event.at;pick.innerHTML=itemIcon(event.item);pick.style.setProperty('--pickupColor',ITEMS[event.item].color)}
}
function updateSpectatorFeed(id,s,t){
 const el=$(id);if(!el)return;const c=s.clash,claim=(s.recentClaims||[]).find(x=>t-x.at<5200);
 const attack=c&&t-c.at<4200&&c.weapon;
 if(!attack&&!claim){el.hidden=true;return}
 el.hidden=false;const key=(attack?c.at+'|'+c.result:'')+'|'+(claim?claim.at+'|'+claim.by:'');
 if(el.dataset.key===key)return;el.dataset.key=key;el.replaceChildren();
 if(attack){const line=document.createElement('div');line.className='combatLine attackLine';line.style.setProperty('--eventColor',ITEMS[c.weapon].color);line.innerHTML=itemIcon(c.weapon)+'<span></span><strong></strong>';line.querySelector('span').textContent=c.from.nick+' → '+c.to.nick;line.querySelector('strong').textContent=c.result==='BLOCK'?'방어 성공!':c.result==='INCOMING'?'공격 경고':ITEMS[c.weapon].name+' · '+ITEMS[c.weapon].duration/1000+'초';el.append(line)}
 if(claim){const line=document.createElement('div');line.className='combatLine claimLine';line.style.setProperty('--eventColor',ITEMS[claim.item].color);line.innerHTML=itemIcon(claim.item)+'<span></span><strong></strong>';line.querySelector('span').textContent=(s.teamLabels?.[claim.team]|| (claim.team==='blue'?'청팀':'홍팀'))+' '+claim.name;line.querySelector('strong').textContent=ITEMS[claim.item].name+' 획득!';el.append(line)}
}
function updateTravelGuide(){
 if(g?.phase!=='walk2'||!g.route)return;const map=$('studentTravelMap'),p=self(),z=zone(g.route.n),avatar=$('travelAvatar');if(!map||!avatar)return;
 const k=p.hero;if(avatar.dataset.hero!==k){avatar.dataset.hero=k;avatar.innerHTML='<span class="phoneAvatar avatar-'+hero(p).id+'"></span><b>나</b>'}
 avatar.style.left=p.x+'%';avatar.style.top=p.y+'%';avatar.style.setProperty('--facing',p.facing||1);avatar.classList.toggle('moving',!!p.motion);drawGamePath($('travelPath'),map,p,z);
}
function stage(){let p=self(),z=g.route&&zone(g.route.n),key=[g.phase,g.route?.n,g.race?.epoch,!!camera,camStatus,g.phase==='select'?Z.map(z=>g.zones[z.n].state+g.zones[z.n].epoch+remainingItems(g.zones[z.n]).length).join():g.phase==='hunt'?g.zones[g.race.n].items.map(i=>i.id+!!i.by).join():'',g.review?.won,g.nextGuide,handState,g.race?.visibleId].join('|');showCamera();if(key===stageKey){if(g.phase==='select')phoneTokens();return}stageKey=key;
if(g.phase==='select'){$('stage').innerHTML='<div class="arenaPhoneHeader"><strong>'+(g.training&&!g.firstArrival?'첫 번째 구역을 선택하세요':'구역 선택')+'</strong><span>활성 '+active().length+' / '+g.openCount+'</span></div><div class="phoneArena" aria-label="강당 구역 지도"><div class="arenaDepth"></div><span class="mapDirection stageDirection">무대</span><span class="mapDirection entryDirection">출입구 방향</span>'+Z.map(z=>zoneMapHTML(z,g.zones[z.n])).join('')+'<div id="phoneTokens"></div></div><div class="arenaPhoneFoot"><span><i class="energyDot"></i> 에너지</span><span><i class="powerDot"></i> 아이템</span><b>'+ (active().length?(g.training&&!g.firstArrival?'빛나는 '+active().join(' 또는 ')+'를 선택하세요':'파동치는 구역을 선택'):'새 구역 준비 중')+'</b></div>';all('[data-zone]').forEach(b=>b.onclick=()=>beginRoute(b.dataset.zone));phoneTokens();return}
if(g.phase==='walk2'){$('stage').innerHTML='<div class="travelMap" id="studentTravelMap" aria-label="선택 구역 위치"><span class="mapDirection stageDirection">무대</span><span class="mapDirection entryDirection">출입구 방향</span>'+Z.map(k=>'<span class="travelPin '+(k.n===z.n?'target':'')+'" style="--zc:'+zoneThemes[k.n][0]+';left:'+k.x+'%;top:'+k.y+'%">'+k.n+'</span>').join('')+'<div id="travelPath" class="liveRoute" hidden></div><div id="travelAvatar" class="phoneToken me travelAvatar"></div></div><div class="travelDestination"><strong>ZONE '+z.n+' · '+z.label+'</strong><p>'+z.place+' 방향으로 이동하세요</p><small>앞을 보며 천천히 걷고, 표지 기준 5m 이내에서 멈춘 뒤 코드를 입력하세요.</small></div><form class="zoneInput" id="codeForm"><label for="zoneCode">도착 코드 <span class="trialCode">체험 코드 <b>'+z.code+'</b></span></label><div><input id="zoneCode" inputmode="numeric" type="text" maxlength="4" pattern="[0-9]{4}" autocomplete="off" aria-label="도착 코드 4자리" aria-describedby="codeError" placeholder="0000" required><button class="action arrivalAction" type="submit">도착 확인</button></div><p id="codeError" role="status"></p></form><button id="cancelRoute">구역 선택으로</button>';$('cancelRoute').onclick=cancelRoute;$('codeForm').onsubmit=e=>{e.preventDefault();const value=$('zoneCode').value.trim();if(value===z.code)enableOrientation();arrive(z.n,value)};$('zoneCode').oninput=()=>{$('zoneCode').value=$('zoneCode').value.replace(/[^0-9]/g,'').slice(0,4);$('codeError').textContent=''};return}
if(g.phase==='hunt'&&g.race){const r=g.race,q=g.zones[r.n],failed=handState==='failed',ready=cameraReady(),found=q.items.find(i=>i.id===r.visibleId&&!i.by),scanReady=ready&&handState==='ready',first=g.training&&!g.stats.claims;
 const index=found?q.items.indexOf(found):0,positions=[[50,28],[64,36],[36,30],[50,49]],pos=positions[index]||positions[0],it=found?ITEMS[found.kind]:null;
 const pickups=found?'<button class="pickup arPickup singlePickup" data-pickup="'+found.id+'" style="--itemColor:'+it.color+';--px:'+pos[0]+'%;--py:'+pos[1]+'%" disabled aria-label="'+it.name+' 발견"><canvas class="itemModel" data-kind="'+found.kind+'" data-index="'+index+'" aria-hidden="true"></canvas><span class="arItemLabel"><b>'+it.name+'</b><small>'+(it.points?' +'+Math.round(it.points*(ability(p)==='nova'?1.2:1)*(p.boost>now()?2:1)):it.duration?' '+it.duration/1000+'초':'')+'</small></span></button>':'';
 const helper=!ready?(failed?'카메라 권한을 확인하고 다시 연결하세요':'카메라 연결 중…'):failed?'손 인식을 다시 연결하세요':!scanReady?'손 인식 준비 중…':found?'손으로 아이템을 잡고 보석함에 넣으세요.':'제자리에서 카메라를 천천히 좌우로 움직이세요';
 const scanHUD=(!found&&scanReady)?'<div class="scanHUD"><div class="scanRadar"><i></i><b></b><span>⌖</span></div><strong>에너지 신호 탐색 중</strong><div id="scanGauge" class="scanGauge" style="--scanProgress:'+Math.round((r.scan?.progress||0)*100)+'%"><i></i></div></div>':'';
 $('stage').innerHTML='<div class="huntHeader arHuntHeader"><b>ZONE '+r.n+' · '+zone(r.n).label+'</b><span>'+remainingItems(q).length+' / 4 남음</span></div>'+(found?'<div id="discoveryNotice" class="discoveryNotice" role="status"><strong>아이템 발견!</strong><span>'+it.name+'</span></div>':'')+'<div class="pickupGrid arField '+(!ready?'cameraBlocked':'')+(found?' foundItem':' searching')+'"><div class="arReticle" aria-hidden="true"></div>'+scanHUD+pickups+'</div><div class="arChestDock'+(first&&found?' firstChest':'')+'"><button id="dropBox" class="dropBox arChest" disabled aria-label="내 보석함"><span class="chestGlow"></span><img src="art/energy-chest-v21.webp" alt="" draggable="false"><span class="chestMouth" aria-hidden="true"><i></i></span><strong class="dropTitle">내 보석함</strong></button></div><div id="grabHint" class="grabHint">'+helper+'</div>'+(failed?'<button id="retryCamera" class="cameraRetry">'+(camera?'손 인식 다시 연결':'카메라 다시 연결')+'</button>':'');
 if(failed)$('retryCamera').onclick=()=>{if(g.running&&!captureLock){if(camera)retryHand();else startCamera()}};
 syncCarry();return}
if(g.phase==='review'&&g.review){let v=g.review;$('stage').innerHTML='<div class="reviewQuick"><div class="captureStamp">ZONE '+v.n+' CLOSED</div><div class="quickDetail">'+(v.claimCount?'나의 획득 '+v.claimCount+'개':'구역 아이템 소진')+'</div><div class="quickHint">4개 소진 · 다음 구역 확인 중</div><div class="quickBar"></div></div>';return}}
function render(){if(!g)return;$('game').classList.toggle('criticalTime',g.running&&rem()<=15);$('game').classList.toggle('incomingPower',!!g.pending);$('game').classList.toggle('trainingCapture',!!(g.training&&g.stats?.claims===0&&g.phase==='hunt'));if(rivalOpen&&!allowUse())closeRivals();const p=self(),t=now(),b=score('blue'),r=score('red');$('bs').textContent=format(b);$('rs').textContent=format(r);$('blueLabel').textContent=g.teamLabels.blue;$('redLabel').textContent=g.teamLabels.red;$('clock').innerHTML=time(rem())+'<small>'+(walking()?'구역 이동 중':g.phase==='hunt'?'ZONE '+g.race?.n:'POWER CLASH')+'</small>';$('blueBar').style.width=(b+r?b/(b+r)*100:50)+'%';$('redBar').style.width=(b+r?r/(b+r)*100:50)+'%';$('myTag').innerHTML=portrait(p)+'<span>'+label(p)+'<small>'+(p.locked>t?'가상 효과 중':'ACTIVE')+'</small></span>';$('myTag').style.borderColor=p.team==='blue'?'#63e3ff':'#ff557e';$('myScore').textContent=format(energyAnim?.shown??p.score);$('powerButton').disabled=captureLock||!(allowUse()||g.pending&&g.running&&!walking()&&p.locked<=t)||!attackTotal(g.inventory);$('powerCount').textContent=attackTotal(g.inventory);$('powerLabel').textContent=g.pending?'반격':'공격';$('powerButton').classList.toggle('alert',!!g.pending);$('defenseCount').textContent=g.inventory.shield;$('defenseButton').disabled=captureLock||!g.running||walking()||g.phase==='review'||p.locked>t||!g.inventory.shield;$('defenseButton').classList.toggle('alert',!!g.pending);$('zoneMove').disabled=!g.running||p.locked>t||!!g.pending||captureLock;$('boostStatus').textContent=p.boost>t?'⚡ 2배 '+Math.ceil((p.boost-t)/1000)+'초':p.guard>t?'🛡 보호막 '+Math.ceil((p.guard-t)/1000)+'초':'ENERGY';
$('zoneState').textContent='활성 '+active().join(' · ');const util=g.inventory.recover+g.inventory.boost;$('utilityCount').textContent=util;$('itemButton').disabled=!allowUse()||!util||captureLock;$('lastFeed').textContent=g.highlight;
$('warning').classList.toggle('show',!!g.pending&&g.running&&!walking());if(g.pending){$('fromPlayer').textContent=g.pending.enemy+' · '+ITEMS[g.pending.weapon].name;if($('warnPortrait').dataset.hero!==g.pending.source.hero){$('warnPortrait').dataset.hero=g.pending.source.hero;$('warnPortrait').innerHTML=portrait(g.pending.source)}$('warnCount').textContent=Math.max(0,Math.ceil((g.pending.until-t)/1000));$('shieldNow').disabled=!g.inventory.shield;$('counterNow').disabled=!attackTotal(g.inventory);$('warnHint').textContent='방어 또는 반격 아이템을 선택하세요.'}
$('locked').classList.toggle('show',p.locked>t&&g.running&&!walking());$('lockCount').textContent=Math.max(0,Math.ceil((p.locked-t)/1000));$('locked').querySelector('h2').textContent=p.lockKind==='bomb'?'PULSE STUN':'FROZEN';if(screen==='game'&&g.running){if(carry&&(!allowUse()||g.phase!=='hunt'||carry.race!==g.race||now()-carry.start>25000)){cancelCarry(true);clearGrip()}stage();if(g.phase==='hunt'){all('.pickup:not(.depleted)').forEach(b=>{b.disabled=true});syncCarry()}}if(screen==='game')renderLiveScreen();if(screen==='board')renderBoard()}
function snapshot(){if(!g)return null;return{running:g.running,spectating:!!g.spectating,remain:rem(),phase:g.phase,teamLabels:g.teamLabels,format:g.format,openCount:g.openCount,cycle:g.cycle,tournament:tournament?{round:tournament.round,index:tournament.index,total:tournament.pairs.length}:null,players:g.players.map(p=>({...p,moving:!!p.motion,motion:null})),active:active(),zones:g.zones,logs:g.logs,highlight:g.highlight,blue:score('blue'),red:score('red'),round:g.round,clash:g.clash,lastClaim:g.lastClaim,recentClaims:g.recentClaims,holding:g.holding,at:now()}}
function publish(){let s=snapshot();if(!s)return;try{localStorage.setItem(STORAGE,JSON.stringify(s))}catch(e){}channel?.postMessage(s)}
channel&&(channel.onmessage=e=>{external=e.data;if(screen==='board'&&!g)renderBoard()});window.addEventListener('storage',e=>{if(e.key===STORAGE){try{external=JSON.parse(e.newValue)}catch(e){}if(screen==='board'&&!g)renderBoard()}});
try{external=JSON.parse(localStorage.getItem(STORAGE))}catch(e){}
function mapFor(s){let mapZones=$('mapZones'),tokens=$('mapTokens');for(const z of Z){let el=mapZones.querySelector('[data-map-zone="'+z.n+'"]');if(!el){el=document.createElement('div');el.dataset.mapZone=z.n;mapZones.append(el)}let q=s.zones?.[z.n]||{state:'standby',items:[]},left=remainingItems(q),k=[q.state,q.epoch,left.map(i=>i.id).join()].join('|');el.className='map-zone '+q.state;el.style.left=z.x+'%';el.style.top=z.y+'%';el.style.setProperty('--zc',zoneThemes[z.n][0]);if(el.dataset.key!==k){el.dataset.key=k;el.innerHTML='<b>ZONE '+z.n+'</b><span class="boardZonePlace">'+z.place+'</span><div class="boardStock">'+(q.state==='open'?q.items.map(i=>'<span class="'+(i.by?'spent':'live')+'">'+itemIcon(i.kind)+'</span>').join(''):q.state==='closed'?'소진':'대기')+'</div><small>'+(q.state==='open'?left.length+' / 4 남음':q.state==='closed'?'CLOSED':'STANDBY')+'</small>'}}
for(const el of [...tokens.querySelectorAll('[data-token]')])if(!s.players.some(p=>pid(p)===el.dataset.token))el.remove();
for(const p of s.players){const key=pid(p);let el=tokens.querySelector('[data-token="'+key+'"]');if(!el){el=document.createElement('div');el.dataset.token=key;tokens.append(el)}const tk=hero(p).id+'|'+p.nick+'|'+p.num;if(el.dataset.key!==tk){el.dataset.key=tk;el.innerHTML='<span aria-hidden="true" class="boardAvatar avatar-'+hero(p).id+'"></span>';const name=document.createElement('span');name.className='token-label';name.textContent=p.nick;const num=document.createElement('span');num.className='num';num.textContent=p.num;el.append(name,num)}el.className='map-token'+(p.moving?' moving':'')+(p.me?' me':'')+(p.locked>now()?' frozen':'')+(p.guard>now()?' guard':'')+(s.holding?.by===key?' carrying':'');el.style.setProperty('--x',(p.x??50)+'%');el.style.setProperty('--y',(p.y??50)+'%');el.style.setProperty('--team',p.team==='blue'?'#63e3ff':'#ff618a');el.style.setProperty('--facing',p.facing||1);el.title=label(p);decorateAvatar(el,p,s,now())}
let fx=$('mapEffects'),layers=[],me=s.players.find(p=>p.me);if(me?.target&&s.phase==='walk2'){const d=zone(me.target);layers.push('<path d="M'+me.x*10+' '+me.y*6+' L'+d.x*10+' '+d.y*6+'" stroke="#b9ff6a" stroke-width="4" stroke-dasharray="10 8" opacity=".75" fill="none" />')}window.PhantomFX?.boardState(s);fx.innerHTML=layers.join('')}
function renderBoard(){let s=snapshot()||external||{running:false,remain:600,phase:'select',players:makePlayers(),zones:{},active:[],logs:[],highlight:'선수 참가 대기 중',blue:0,red:0};$('boardBlueLabel').textContent=s.teamLabels?.blue||'청팀';$('boardRedLabel').textContent=s.teamLabels?.red||'홍팀';$('boardBlue').textContent=format(s.blue);$('boardRed').textContent=format(s.red);$('boardClock').textContent=time(s.remain);const sum=s.blue+s.red;$('momentumBlue').style.width=(sum?s.blue/sum*100:50)+'%';$('momentumRed').style.width=(sum?s.red/sum*100:50)+'%';$('board').classList.toggle('boardLive',!!s.running);$('boardDemo').hidden=!!s.running;$('boardPhase').textContent=s.running?(s.spectating?'모의 경기':s.tournament?'토너먼트 '+s.tournament.round+'R · '+(s.tournament.index+1)+'경기':'두 팀 대결')+' · '+(s.blue===s.red?'동점':(s.teamLabels?.[s.blue>s.red?'blue':'red']||(s.blue>s.red?'청팀':'홍팀'))+' '+format(Math.abs(s.blue-s.red))+'점 리드')+' · 모의 위치':'경기 대기 / 종료';$('boardHighlight').textContent=s.holding?((s.players.find(p=>pid(p)===s.holding.by)?.nick||'선수')+' · '+ITEMS[s.holding.item].name+' 보관함 이동 중'):s.highlight;$('boardClash').innerHTML=s.clash&&now()-s.clash.at<4000?clashHTML(s.clash):s.holding?'<div class="boardDeposit">'+itemIcon(s.holding.item)+'<strong>'+ITEMS[s.holding.item].name+' 수집 중</strong></div>':'<div class="liveTitle">'+(s.running&&s.active.length?'OPEN · '+s.active.join(' / '):s.remain===0?(s.blue===s.red?'무승부':(s.teamLabels?.[s.blue>s.red?'blue':'red']||(s.blue>s.red?'청팀':'홍팀'))+' 승리'):'POWER CLASH')+'</div>';
let key=s.players.map(p=>[pid(p),p.nick,p.hero,p.score,p.locked>now(),p.guard>now()].join(':')).join('|')+'|'+s.logs.map(l=>l.t+l.text).join('|');if(key!==boardKey){boardKey=key;['blue','red'].forEach(team=>{$(team+'Roster').innerHTML='<h3>'+(s.teamLabels?.[team]||(team==='blue'?'청팀':'홍팀'))+' · '+s.players.filter(p=>p.team===team).length+'명</h3>'+s.players.filter(p=>p.team===team).map(p=>'<div class="participant '+(p.locked>now()?'locked':'')+'">'+portrait(p)+'<b>'+p.num+' '+(p.nick||hero(p).name)+'</b><span>'+(p.locked>now()?'❄ 대기':format(p.score)+'점')+'</span></div>').join('')});$('ticker').replaceChildren(...s.logs.map(l=>{let a=document.createElement('div'),t=document.createElement('time'),x=document.createElement('span');t.textContent=l.t;x.textContent=l.text;a.append(t,x);return a}))}mapFor(s);updateSpectatorFeed('boardCombatFeed',s,now())}
function botMove(t){let available=active();if(!available.length)return;let candidates=g.players.filter(a=>!a.me&&a.locked<=t);if(!candidates.length)return;let bot=rand(candidates),n=rand(available),z=zone(n),pos=near(z,bot);bot.target=n;moveTo(bot,pos.x,pos.y,2800+Math.random()*2200)}
function botCollect(t){for(let n of active()){let q=g.zones[n];if(t<q.botAt||(!g.spectating&&!g.firstArrival&&walking()&&g.route?.n===n)||g.race?.n===n&&cfg.mode==='field'&&(!cameraReady()||handState!=='ready'))continue;let left=remainingItems(q).filter(i=>!(g.race?.n===n&&carry?.id===i.id)),pool=g.players.filter(p=>!p.me&&p.locked<=t);if(!left.length||!pool.length)continue;let candidates=pool.filter(p=>p.target===n),p=rand(candidates.length?candidates:pool),pickup=rand(left);Object.assign(p,near(zone(n),p));p.motion=null;p.target=n;q.botAt=t+8000+Math.random()*6500;claim(n,p,q.epoch,pickup.id)}}
function spectatorClash(t){if(!g.spectating||t<g.spectatorAttackAt)return;g.spectatorAttackAt=t+6500+Math.random()*3500;const candidates=g.players.filter(p=>attackTotal(p.inventory)>0&&p.locked<=t);const from=rand(candidates);if(!from)return;const to=rand(g.players.filter(p=>p.team!==from.team&&p.locked<=t));if(!to)return;const k=availableAttack(from.inventory).includes('bomb')&&(!g.demoBomb||Math.random()<.5)?'bomb':rand(availableAttack(from.inventory));g.demoBomb=g.demoBomb||k==='bomb';from.inventory[k]--;if(to.guard>t||(to.inventory.shield>0&&Math.random()<.45)){if(to.guard>t)to.guard=0;else to.inventory.shield--;clash(from,to,'BLOCK',k);addLog(label(from)+' '+ITEMS[k].name+' · '+label(to)+' 방어 성공')}else{lockAvatar(to,k,t);clash(from,to,attackResult(k),k);addLog(label(from)+' → '+label(to)+' · '+ITEMS[k].name+' '+ITEMS[k].duration/1000+'초');audio(k==='bomb'?'attack':'freeze')}}
function tick(){let t=now();lastTick=t;if(!g?.running){if(screen==='board')renderBoard();return}let p=self();updatePositions(t);g.elapsed=Math.max(0,t-g.startedAt);if(rem()<=0){finish();return}const seconds=Math.ceil(rem());if(sound&&musicActive&&seconds<=20&&musicMode!=='final')startMusic('final');if(seconds<=10&&g.lastWarnSecond!==seconds){g.lastWarnSecond=seconds;audio('scan')}
if(g.pending&&t>=g.pending.until){let {source:e,weapon:k}=g.pending;g.pending=null;lockAvatar(p,k,t);clash(e,p,attackResult(k),k);addLog(label(p)+' · '+ITEMS[k].name+' '+ITEMS[k].duration/1000+'초 게임 대기');audio(k==='bomb'?'attack':'freeze')}
if(t>=g.botMoveAt){g.botMoveAt=t+(g.spectating?600:1200)+Math.random()*1000;botMove(t)}
replenish(t);if(walking()&&g.route&&g.zones[g.route.n].state!=='open'){const n=g.route.n;stopCamera();self().target=null;self().motion=null;g.phase='review';g.review={won:false,n,item:'energy',reason:'이미 구역이 종료되었습니다.',until:t+1250};g.route=null;stageKey=''}if(g.phase==='review'&&g.review?.until<=t)nextRoute();
botCollect(t);spectatorClash(t);
if(!walking()&&screen==='game'&&(g.phase!=='hunt'||cameraReady()&&handState==='ready')&&t>=g.warningAt){g.warningAt=t+20000+Math.random()*9000;incoming()}
render();publish()}
setInterval(tick,500);
const canvas=$('scene'),c=canvas.getContext('2d');let stars=Array.from({length:54},()=>({x:Math.random(),y:Math.random(),v:Math.random()*.5+.1,r:Math.random()*1.7+.4}));
function draw(t){if(c&&screen==='game'&&(!camera||walking())){let w=canvas.clientWidth,h=canvas.clientHeight;if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}c.clearRect(0,0,w,h);let vanX=w*.5,vanY=h*.45;c.strokeStyle='#6cd9ff20';c.lineWidth=1;for(let i=-12;i<=12;i++){c.beginPath();c.moveTo(vanX+i*8,vanY);c.lineTo(vanX+i*w*.19,h);c.stroke()}for(let j=0;j<12;j++){let v=((j+(t/1800)%1)/12)**2;let y=vanY+(h-vanY)*v;c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}for(let s of stars){let y=(s.y+(t/40000)*s.v)%1*h;c.fillStyle='rgba(125,216,255,'+(.15+.4*s.r/2)+')';c.beginPath();c.arc(s.x*w,y,s.r,0,Math.PI*2);c.fill()}}requestAnimationFrame(draw)}requestAnimationFrame(draw);
document.addEventListener?.('visibilitychange',()=>{if(document.hidden&&camera&&g?.running&&g.phase==='hunt'){stopCamera();stageKey='';render()}else if(!document.hidden&&cfg.mode==='field'&&g?.running&&g.phase==='hunt'&&screen==='game'&&!camera)startCamera()});
window.addEventListener('pagehide',()=>{stopMusic();stopCamera();if(g?.running){g.running=false;publish()}});
if(new URLSearchParams(location.search).get('board')==='1'){lastBoard='home';go('board')}
