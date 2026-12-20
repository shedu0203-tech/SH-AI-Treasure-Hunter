/* V2.0 pilot activities. Photos are held in memory for consented vision review only.
   Audio analysis and memory code are local automatic checks, NOT semantic AI. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const configs={
 2:{title:'컬러 헌터',visual:'<span style="display:inline-block;width:42px;height:42px;background:#2464b4;border:3px solid #fff;border-radius:50%;vertical-align:middle"></span> 파란색',info:'주변에서 파란색 물건을 찾아 사진으로 기록하세요. 물건을 가져가거나 이동시키지 않아도 됩니다.'},
 3:{title:'댄스 외우기',visual:'16 BEATS · 8 MOVES',info:'간단한 8개 동작을 익힌 뒤 팀원들과 16박자에 맞춰 재현합니다. 현재는 예시 동작과 4개의 촬영 구간으로 기본 판정을 진행합니다.'},
 4:{title:'자연 탐험대',visual:'🌿 자연 관찰',info:'안전한 평지에서 주변 자연물의 특징을 관찰하고 사진을 찍으세요. 채집하거나 만지지 않아도 됩니다.',observation:'관찰한 특징 한 가지'},
 5:{title:'비밀암호',visual:'◈ ◈ ◈ ◈',info:'네 개의 단서를 함께 기억하고, 숨겨진 숫자를 순서대로 연결하세요.'},
 6:{title:'인간 알파벳',visual:'A',info:'팀원들과 함께 알파벳 A를 표현하세요. 몸을 들어 올리거나 무리한 자세를 취하지 마세요.'},
 7:{title:'하나의 목소리',visual:'♪ ♫ ♪',info:'반짝반짝 작은 별의 선율을 듣고, 편안한 목소리로 함께 따라 부르세요. 크게 소리칠 필요는 없습니다.'},
 8:{title:'관찰의 달인',visual:'◉ 관찰 노트',info:'주변 물건 하나를 관찰하고 사진에 보이는 색상과 모양을 설명하세요.',observation:'사진 속 물건의 색상과 모양'},
 9:{title:'팀워크 싱크로',visual:'3 SYNC CUES',info:'팀원들과 같은 신호를 보고 동일한 동작을 함께 표현하세요. 현재는 세 개의 촬영 순간을 기본 판정합니다.'},
 10:{title:'원근법의 비밀',visual:'◉  ◇  ●',info:'안전한 평지에서 카메라와 사람·물건의 거리 차이로 재미있는 착시 사진을 만들어 보세요. 높은 곳이나 도로는 이용하지 않습니다.'}
};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function safeStore(k,v){try{sessionStorage.setItem(k,v);localStorage.setItem(k+'Remembered',v)}catch{}}
function readCode(){try{return sessionStorage.getItem('treasureAiPilotCode')||localStorage.getItem('treasureAiPilotCodeRemembered')||''}catch{return ''}}
function forgetCode(){try{sessionStorage.removeItem('treasureAiPilotCode');localStorage.removeItem('treasureAiPilotCodeRemembered')}catch{}}
function jpeg(el,w,h,max=640){
 if(!w||!h)throw Error('화면을 확인할 수 없습니다.');
 const scale=Math.min(1,max/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));
 c.getContext('2d').drawImage(el,0,0,c.width,c.height);let image=c.toDataURL('image/jpeg',.76);
 if(image.length>350000)image=c.toDataURL('image/jpeg',.52);
 if(image.length>350000)throw Error('사진이 너무 큽니다. 다시 촬영하세요.');
 return image;
}
function mount(panel,id,back){
 const m=configs[id];if(!m)return;
 const pad=String(id).padStart(2,'0');
 panel.innerHTML='<div id="missionScroll"><small style="letter-spacing:2px">SECRET MISSION '+pad+'</small><h1>'+m.title+'</h1><div id="taskInstruction"><div class="taskVisual"><div class="large">'+m.visual+'</div></div><p>'+m.info+'</p></div><div id="taskBody"></div></div><div id="missionActions"><div id="taskOptions"></div><button id="taskPrimary" type="button">미션 시작</button><button id="taskRetry" type="button" hidden>다시 시도</button><p id="taskStatus" role="status"></p></div>';
 const body=$('taskBody'),opts=$('taskOptions'),primary=$('taskPrimary'),retry=$('taskRetry'),status=$('taskStatus');
 let running=false,passed=false,disposed=false,media=null,ctx=null,sequence=0,storedImages=[],controller=null,returnTimer=0;
 const still=token=>!disposed&&token===sequence;
 const set=msg=>{status.textContent=msg};
 const stopMedia=()=>{if(media){media.getTracks().forEach(t=>t.stop());media=null}if(ctx){try{ctx.close().catch(()=>{})}catch{}ctx=null}};
 const dispose=()=>{disposed=true;sequence++;clearTimeout(returnTimer);controller?.abort();stopMedia();storedImages=[];body.querySelectorAll('img').forEach(x=>x.removeAttribute('src'))};
 window.addEventListener('pagehide',dispose,{once:true});
 Official.mountFlowTest($('missionActions'),id,back,()=>{dispose();passed=true;primary.disabled=true;retry.hidden=true;opts.hidden=true;body.querySelectorAll('button,input,textarea').forEach(e=>e.disabled=true)});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&running&&!passed){sequence++;controller?.abort();stopMedia();storedImages=[];running=false;body.querySelectorAll('img').forEach(x=>x.removeAttribute('src'));set('화면이 전환되어 미션을 중단했습니다. 다시 시작하세요.');opts.querySelectorAll('input').forEach(e=>e.disabled=false);body.querySelectorAll('video').forEach(e=>{e.srcObject=null;e.hidden=true});primary.disabled=true;primary.hidden=false;retry.hidden=true;if($('listenMelody'))$('listenMelody').disabled=false;const c=opts.querySelector('input[type=checkbox]');if(c)c.dispatchEvent(new Event('change'))}},{passive:true});
 function complete(result){
  if(disposed||passed)return;
  try{Official.completeMission(id,result);passed=true;running=false;stopMedia();storedImages=[];body.innerHTML='<div class="taskVisual"><div class="large">💎</div><h2>MISSION CLEAR</h2><p>보석 1개 · +100점</p></div>';opts.hidden=true;primary.hidden=true;retry.hidden=true;if($('flowPass'))$('flowPass').disabled=true;set('자동 판정 완료 · 메인으로 돌아갑니다.');returnTimer=setTimeout(()=>location.replace(back),1700)}catch(e){running=false;primary.disabled=false;set(e.message)}
 }
 if(Official.get()?.done?.[id-1]){primary.hidden=true;set('이미 완료한 미션입니다.');return}
 function visionControls(previewAvailable=()=>false){
  opts.innerHTML='<label class="consentRow"><input id="taskConsent" type="checkbox"><span>촬영 및 AI 분석에 동의한 팀원만 촬영합니다. 사진은 AI 서비스에 전송되며 이 앱에 저장하지 않습니다. 얼굴은 보이지 않아도 됩니다.</span></label><label id="taskCodeLabel">AI 테스트 코드<input id="taskCode" type="password" maxlength="128" autocomplete="off" placeholder="운영자 설정 코드"></label>';
  const code=$('taskCode'),consent=$('taskConsent');let ready=false;
  code.value=readCode();$('taskCodeLabel').hidden=!!code.value;
  function refresh(){primary.disabled=running||passed||(!previewAvailable()&&(!ready||!consent.checked||!code.value.trim()));retry.disabled=running||!ready||!consent.checked||!code.value.trim()}
  refresh();retry.disabled=true;consent.onchange=()=>{if(!consent.checked){sequence++;controller?.abort();stopMedia();storedImages=[];body.querySelectorAll('img').forEach(x=>x.removeAttribute('src'));retry.hidden=true;running=false;set('동의가 취소되었습니다.')}refresh()};code.oninput=refresh;
  fetch('ai-status',{cache:'no-store'}).then(r=>r.json()).then(j=>{ready=j.ready===true;set(ready?'동의 후 미션을 시작하세요.':'AI 미설정: '+(j.missing||[]).join(', '));refresh()}).catch(()=>set('AI 연결 상태를 확인할 수 없습니다.'));
  const ok=()=>ready&&consent.checked&&!!code.value.trim();
  async function review(images,observation,token){
   if(!ok()||!still(token)||passed)return;
   running=true;refresh();consent.disabled=true;code.disabled=true;retry.hidden=true;set('AI가 미션 자료를 확인 중입니다…');
   controller=new AbortController();
   try{
    const r=await fetch('mission-review',{method:'POST',headers:{'Content-Type':'application/json','X-Treasure-Test-Code':code.value.trim()},body:JSON.stringify({mission:id,images,observation,consent:true}),signal:controller.signal});
    const j=await r.json();if(!still(token))return;
    if(!r.ok){if(r.status===401){forgetCode();code.value='';$('taskCodeLabel').hidden=false}throw Error(j.error||'AI 연결 실패')}
    if(j.mission!==id||typeof j.passed!=='boolean')throw Error('AI 응답을 확인할 수 없습니다.');
    safeStore('treasureAiPilotCode',code.value.trim());$('taskCodeLabel').hidden=true;
    if(j.passed){complete(j);return}
    storedImages=[];body.querySelectorAll('img').forEach(x=>x.removeAttribute('src'));set(j.reason||'미션 조건을 더 잘 보여 주세요.');primary.hidden=false;primary.textContent='다시 도전';
   }catch(e){if(!still(token))return;set(e.message||'AI 판정 오류');retry.hidden=false}
   finally{if(still(token)&&!passed){running=false;consent.disabled=false;code.disabled=false;refresh()}}
  }
  return {ok,review,refresh};
 }
 if([2,4,6,8,10].includes(id)){
  const v=visionControls();primary.textContent='📷 사진 찍기 / 선택';
  body.innerHTML=(m.observation?'<label>'+m.observation+'<textarea id="observation" maxlength="100" placeholder="짧게 적어 주세요"></textarea></label>':'')+'<input id="taskFile" type="file" accept="image/*" capture="environment" hidden><img id="taskPhoto" class="taskPreview" alt="촬영한 미션 자료" hidden>';
  const input=$('taskFile'),preview=$('taskPhoto');
  const obs=()=>($('observation')?.value||'').trim();
  primary.onclick=()=>{if(!v.ok()||running)return;if(m.observation&&!obs()){set('관찰 내용을 먼저 입력하세요.');return}input.value='';input.click()};
  input.onchange=()=>{const file=input.files?.[0];if(!file||!v.ok()||running)return;
   const token=++sequence;running=true;v.refresh();set('사진 준비 중…');const url=URL.createObjectURL(file),img=new Image();
   img.onload=()=>{try{if(!still(token))return;const data=jpeg(img,img.naturalWidth,img.naturalHeight,800);storedImages=[data];preview.src=data;preview.hidden=false;running=false;v.review(storedImages,obs(),token)}catch(e){running=false;v.refresh();set(e.message)}finally{URL.revokeObjectURL(url)}};
   img.onerror=()=>{URL.revokeObjectURL(url);if(still(token)){running=false;v.refresh();set('사진을 열 수 없습니다.')}};img.src=url;
  };
  retry.onclick=()=>{if(storedImages.length&&v.ok())v.review(storedImages,obs(),sequence)};
  retry.textContent='AI 판정 다시 시도';
 }else if(id===5){
  let code='',round=0,timer=0;primary.textContent='단서 공개 (8초)';
  body.innerHTML='<div class="taskVisual"><div id="cipherClues" class="large">? ? ? ?</div><p id="cipherHint">팀원들과 숫자를 기억하세요.</p></div><input id="cipherAnswer" inputmode="numeric" maxlength="4" placeholder="네 자리 비밀암호" hidden>';
  const clues=$('cipherClues'),answer=$('cipherAnswer'),hint=$('cipherHint');
  primary.onclick=()=>{
   if(passed)return;
   if(round===2){
    if(!/^\d{4}$/.test(answer.value.trim())){set('네 자리 숫자를 입력하세요.');return}
    if(answer.value.trim()===code){complete({mission:id,source:'code',passed:true,correct:true});return}
    set('암호가 다릅니다. 새 단서에 도전하세요.');round=0;primary.textContent='새 단서 공개';answer.hidden=true;return;
   }
   if(running)return;running=true;round=1;primary.disabled=true;answer.hidden=true;answer.value='';
   const a=new Uint32Array(4);crypto.getRandomValues(a);code=Array.from(a,x=>String(x%10)).join('');clues.textContent=code.split('').join('  ');hint.textContent='8초 동안 팀원들과 숫자를 기억하세요.';set('단서 공개 중…');
   timer=setTimeout(()=>{if(disposed)return;clues.textContent='? ? ? ?';hint.textContent='기억한 숫자를 순서대로 입력하세요.';answer.hidden=false;primary.disabled=false;primary.textContent='암호 확인';running=false;round=2;set('');},8000);
  };
  window.addEventListener('pagehide',()=>clearTimeout(timer),{once:true});
 }else if(id===3||id===9){
  let demoDone=id===9;const v=visionControls(()=>!demoDone),dance=['가볍게 박수','양손 위로','양손 가슴 앞','양팔 옆으로','손을 어깨에','양손 허리','가볍게 박수','두 팔 앞으로'],sync=['양손 위로','양팔 옆으로','손을 어깨에'];
  const cues=id===3?dance:sync,pickAt=id===3?[1,3,5,7]:[0,1,2],stepMs=id===3?1600:2600;
  body.innerHTML='<div class="taskVisual"><div id="poseFigure" class="poseFigure" aria-hidden="true"><i class="head"></i><i class="torso"></i><i class="arm left"></i><i class="arm right"></i><i class="leg left"></i><i class="leg right"></i></div><div id="poseCue" class="large">준비</div><div id="poseBeats" class="poseBeats" aria-label="박자"><i></i><i></i></div><div id="poseCount" class="tiny">제자리에서 편안하게 동작하세요.</div><div class="taskProgress"><i id="poseBar"></i></div></div><video id="poseVideo" class="taskCam" autoplay muted playsinline hidden></video><div id="poseShots" class="taskPreviewRow"></div>';
  const cue=$('poseCue'),count=$('poseCount'),bar=$('poseBar'),video=$('poseVideo'),shots=$('poseShots');
  primary.textContent=demoDone?'카메라 미션 시작':'8동작 미리 보기';
  const poses={'가볍게 박수':[-130,130],'양손 위로':[158,-158],'양손 가슴 앞':[-65,65],'양팔 옆으로':[90,-90],'손을 어깨에':[126,-126],'양손 허리':[-15,15],'두 팔 앞으로':[-55,55]};
  function showCue(label,i){cue.textContent=label;const angles=poses[label]||[12,-12];$('poseFigure').style.setProperty('--la',angles[0]+'deg');$('poseFigure').style.setProperty('--ra',angles[1]+'deg');count.textContent=(i+1)+' / '+cues.length+' · '+(id===3?'2박자':'동시 동작');bar.style.width=((i+1)/cues.length*100)+'%'}
  function beat(index){Array.from($('poseBeats').children).forEach((e,i)=>e.classList.toggle('active',i===index));if(!ctx||ctx.state!=='running')return;try{const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;o.type='sine';o.frequency.value=index===0?520:390;g.gain.setValueAtTime(.055,t);g.gain.exponentialRampToValueAtTime(.001,t+.11);o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+.12)}catch{}}
  async function runDemo(){
   const token=++sequence;running=true;v.refresh();set('16박자 · 8동작을 익혀 보세요.');
   try{const AC=window.AudioContext||window.webkitAudioContext;if(AC){ctx=new AC();await ctx.resume().catch(()=>{})}for(let i=0;i<cues.length;i++){if(!still(token))return;showCue(cues[i],i);beat(0);await wait(stepMs/2);if(!still(token))return;beat(1);await wait(stepMs/2)}if(!still(token))return;demoDone=true;cue.textContent='기억 완료';count.textContent='팀원들과 동작을 재현할 차례';primary.textContent='카메라 미션 시작';set('동의와 AI 코드 확인 후 촬영을 시작하세요.')}
   catch(e){if(still(token))set('동작 안내 재생 오류: '+e.message)}
   finally{if(still(token)){stopMedia();running=false;v.refresh()}}
  }
  async function runPose(){
   const token=++sequence;running=true;storedImages=[];shots.replaceChildren();v.refresh();retry.hidden=true;
   try{
    if(!navigator.mediaDevices?.getUserMedia)throw Error('카메라를 사용할 수 없습니다.');
    set('카메라 허용 후 팀원 전체가 화면에 들어오게 해 주세요.');
    const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:640},height:{ideal:480}},audio:false});
    if(!still(token)){stream.getTracks().forEach(t=>t.stop());return}media=stream;try{const AC=window.AudioContext||window.webkitAudioContext;if(AC){ctx=new AC();await ctx.resume().catch(()=>{})}}catch{}if(!still(token))return;video.srcObject=media;video.hidden=false;await video.play();
    for(let n=3;n>=1;n--){if(!still(token))return;cue.textContent=String(n);count.textContent='동작 시작 준비';await wait(1000)}
    for(let i=0;i<cues.length;i++){
     if(!still(token))return;showCue(cues[i],i);beat(0);
     await wait(stepMs/2);if(!still(token))return;beat(1);await wait(stepMs/2-300);if(!still(token))return;
     if(pickAt.includes(i)){const data=jpeg(video,video.videoWidth,video.videoHeight,550);storedImages.push(data);const im=document.createElement('img');im.src=data;im.alt='동작 판정용 사진';shots.append(im)}
     await wait(300)
    }
    if(!still(token))return;stopMedia();video.srcObject=null;video.hidden=true;cue.textContent='자동 판정';running=false;v.review(storedImages,'',token)
   }catch(e){if(!still(token))return;stopMedia();video.srcObject=null;video.hidden=true;running=false;v.refresh();set(e.message||'카메라 미션 실패')}
  }
  primary.onclick=()=>{if(running||passed)return;if(!demoDone){runDemo();return}if(v.ok())runPose()};retry.onclick=()=>{if(storedImages.length===pickAt.length&&v.ok())v.review(storedImages,'',sequence)};retry.textContent='AI 판정 다시 시도';
 }else if(id===7){
  // Public-domain melody; response windows use local voice activity only.
  const phrases=[[60,60,67,67,69,69,67],[65,65,64,64,62,62,60],[67,67,65,65,64,64,62],[67,67,65,65,64,64,62]];
  body.innerHTML='<div class="taskVisual"><div id="voiceCue" class="large">♪ 준비</div><button id="listenMelody" type="button">멜로디 먼저 듣기</button><p id="voiceInfo" class="tiny">멜로디를 듣고 라라라 또는 허밍으로 따라 부르세요.</p><div class="taskProgress"><i id="voiceBar"></i></div><div id="voiceRounds" class="taskTiles"><span>1</span><span>2</span><span>3</span><span>4</span></div></div><p class="tiny">음량 경쟁 없이 참여 시간만 확인합니다. 마이크 소리를 녹음하거나 서버로 보내지 않습니다. 노래 정확도나 인원수는 판정하지 않습니다.</p>';
  primary.textContent='🎵 마이크 허용 · 시작';
  opts.innerHTML='<label class="consentRow"><input id="voiceConsent" type="checkbox"><span>동의한 팀원만 참여합니다. 마이크는 이 기기에서 음성 참여 여부만 분석합니다.</span></label>';
  const consent=$('voiceConsent'),cue=$('voiceCue'),info=$('voiceInfo'),bar=$('voiceBar'),tiles=$('voiceRounds').children;
  primary.disabled=true;consent.onchange=()=>{if(!consent.checked&&running){sequence++;stopMedia();running=false;set('마이크 분석을 중단했습니다.');$('listenMelody').disabled=false}primary.disabled=!consent.checked||running||passed};
  const measure=(an,data,frequency,sr)=>{an.getFloatTimeDomainData(data);an.getByteFrequencyData(frequency);let sq=0,band=0,total=0;for(const x of data)sq+=x*x;for(let i=1;i<frequency.length;i++){const hz=i*sr/an.fftSize,v=frequency[i];total+=v;if(hz>=200&&hz<=2400)band+=v}return {rms:Math.sqrt(sq/data.length),voiceRatio:total?band/total:0}};
  function melody(ac,notes){const t=ac.currentTime+.07;notes.forEach((n,i)=>{const o=ac.createOscillator(),g=ac.createGain(),start=t+i*.36;o.type='sine';o.frequency.value=440*Math.pow(2,(n-69)/12);g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(.09,start+.025);g.gain.exponentialRampToValueAtTime(.001,start+.31);o.connect(g).connect(ac.destination);o.start(start);o.stop(start+.34)})}
  $('listenMelody').onclick=async()=>{if(running||passed)return;const token=++sequence;running=true;primary.disabled=true;$('listenMelody').disabled=true;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw Error('오디오 미지원');ctx=new AC();await ctx.resume();cue.textContent='♪ 멜로디 듣기';info.textContent='편안하게 선율을 들어 보세요.';for(const phrase of [...phrases,phrases[0],phrases[1]]){if(!still(token))return;melody(ctx,phrase);await wait(2900)}if(still(token)){cue.textContent='♪ 준비';info.textContent='함께 따라 부를 준비가 되면 시작하세요.'}}catch(e){if(still(token))set(e.message)}finally{if(still(token)){stopMedia();running=false;primary.disabled=!consent.checked;$('listenMelody').disabled=false}}};
  primary.onclick=async()=>{
   if(running||!consent.checked||passed)return;const token=++sequence;running=true;primary.disabled=true;consent.disabled=true;Array.from(tiles).forEach(t=>t.className='');bar.style.width='0%';
   try{
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC||!navigator.mediaDevices?.getUserMedia)throw Error('이 기기는 마이크 분석을 지원하지 않습니다.');
    ctx=new AC();await ctx.resume();if(!still(token))return;
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:false},video:false});if(!still(token)){stream.getTracks().forEach(t=>t.stop());return}media=stream;
    const an=ctx.createAnalyser();an.fftSize=2048;an.smoothingTimeConstant=.15;ctx.createMediaStreamSource(media).connect(an);const data=new Float32Array(an.fftSize),freq=new Uint8Array(an.frequencyBinCount);
    cue.textContent='주변 소리 확인';info.textContent='잠깐 조용히 기다려 주세요.';set('마이크 준비 중…');let samples=[];
    for(let i=0;i<12;i++){if(!still(token))return;samples.push(measure(an,data,freq,ctx.sampleRate).rms);await wait(80)}
    samples.sort((a,b)=>a-b);const ambient=samples[Math.floor(samples.length*.6)];
    if(ambient>.035)throw Error('주변 소리가 큽니다. 조금 더 조용한 곳에서 다시 시작하세요. 소리를 더 크게 내지 않아도 됩니다.');
    const threshold=Math.max(.0045,ambient*1.65+.0025);let matched=0;
    for(let i=0;i<4;i++){
     if(!still(token))return;tiles[i].className='active';cue.textContent='♪ 멜로디 듣기';info.textContent=(i+1)+' / 4 · 선율을 기억하세요.';melody(ctx,phrases[i]);await wait(2900);
     if(!still(token))return;cue.textContent='함께 따라 부르기';info.textContent='평소 대화 정도의 편안한 소리로 라라라 또는 허밍';let hits=0,frames=0;
     for(let k=0;k<32;k++){if(!still(token))return;const f=measure(an,data,freq,ctx.sampleRate);if(f.rms>=threshold&&f.voiceRatio>=.32)hits++;frames++;bar.style.width=((i+Math.min(1,hits/15))/4*100)+'%';await wait(100)}
     const ok=hits>=15;tiles[i].className=ok?'ok':'';tiles[i].textContent=(i+1)+(ok?' ✓':' ·');if(ok)matched++;await wait(350);
    }
    if(!still(token))return;stopMedia();bar.style.width=(matched/4*100)+'%';if(matched>=3){complete({mission:id,source:'voice-local',passed:true,matchedRounds:matched});return}
    cue.textContent='다시 맞춰보기';info.textContent='확인된 참여 구간 '+matched+' / 4';set('크게 부르기보다 여러 사람이 편안하게 함께 참여해 주세요.');
   }catch(e){if(still(token))set(e.message||'마이크 연결 실패')}
   finally{if(still(token)&&!passed){stopMedia();running=false;consent.disabled=false;primary.disabled=!consent.checked}}
  };
 }
}
window.TreasureActivities={mount,configs};
})();
