/* 정식판 1차 연결 테스트 — 모든 상태는 현재 브라우저에만 저장됩니다. */
(() => {
'use strict';
const params=new URLSearchParams(location.search),flowTest=params.get('flowtest')==='1',venue=params.get('venue')||'',live=!flowTest&&params.get('mode')==='live'&&!!venue;
const liveTokenKey='sh_official_live_token'+venue+':';
const link=url=>{const u=new URL(url,location.href);if(live){u.searchParams.set('mode','live');u.searchParams.set('venue',venue)}else if(flowTest){u.searchParams.set('flowtest','1');if(venue)u.searchParams.set('venue',venue);}return u.href};
const KEY=live?'shOfficialLive:'+venue:flowTest?'shOfficialV21:flowTeam'+(venue?':'+venue:''):'shOfficialV1:team', PHOTO=flowTest?'shOfficialV21:flowPhoto'+(venue?':'+venue:''):'shOfficialV1:photo';
const flowToken=flowTest?'official-flowtest':'official-local', safetyKey=live?'shOfficialLiveSafety:'+venue:flowTest?'treasureOfficialFlowSafetyAccepted'+(venue?':'+venue:''):'treasureOfficialSafetyAccepted';
const mission1={id:1,category:'협동',title:'인간 조각상',place:'지도자 지정 장소',intro:'팀원들과 커다란 별 모양을 완성하세요!',description:'5~7명이 함께 별 모양을 만든 후, 완성된 자세를 사진으로 제출하세요.',type:'photo',hint:'팀원들이 힘을 합쳐 별 모양을 만들어요.',points:100,locked:false};
const missions=[mission1,
{id:2,category:'관찰',title:'컬러 헌터',hint:'주변에서 지정된 색상의 물건을 찾아보세요.',description:'파란색 물건 세 종류를 한 장에 담습니다.',type:'photo',points:100,locked:false},
{id:3,category:'도전',title:'댄스 외우기',hint:'16박자, 8개의 동작을 기억하세요.',description:'동작 순서를 익히고 팀원들과 함께 재현합니다.',type:'pose',points:100,locked:false},
{id:4,category:'탐험',title:'자연 탐험대',hint:'자연물의 특징을 관찰하세요.',description:'안전하게 관찰한 자연물의 사진과 특징을 제출합니다.',type:'photo',points:100,locked:false},
{id:5,category:'추리',title:'비밀암호',hint:'팀원들이 단서를 나누어 기억하세요.',description:'공개되는 단서를 기억해 네 단서로 계산한 네 자리 암호를 해독합니다.',type:'code',points:100,locked:false},
{id:6,category:'협동',title:'인간 알파벳',hint:'팀원들과 하나의 글자를 표현하세요.',description:'지정된 알파벳을 팀원들과 함께 만들고 촬영합니다.',type:'photo',points:100,locked:false},
{id:7,category:'협동',title:'하나의 목소리',hint:'편안한 목소리로 리듬과 선율을 맞추세요.',description:'동요 선율을 듣고 팀원들과 함께 따라 부릅니다.',type:'audio',points:100,locked:false},
{id:8,category:'관찰',title:'관찰의 달인',hint:'작은 특징을 놓치지 마세요.',description:'주변 물건을 관찰해 색과 모양에 관한 설명을 제출합니다.',type:'photo',points:100,locked:false},
{id:9,category:'협동',title:'팀워크 싱크로',hint:'같은 순간에 같은 동작!',description:'네 번의 동작 신호에 팀원들이 동시에 움직입니다.',type:'pose',points:100,locked:false},
{id:10,category:'창의',title:'원근법의 비밀',hint:'카메라 위치를 활용해 재미있는 착시 사진을 만드세요.',description:'안전한 평지에서 원근법을 활용한 협동 사진을 촬영합니다.',type:'photo',points:100,locked:false}];
const get=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch{return null}};
const set=t=>{localStorage.setItem(KEY,JSON.stringify(t));return t};
const readPhoto=()=>localStorage.getItem(PHOTO);
const clearPhoto=()=>localStorage.removeItem(PHOTO);
const create=(number,name)=>{clearPhoto();return set({number,name,done:Array(10).fill(false),pending:[],score:0,lightningDone:false,lightningAcknowledged:false,finalApproved:false,finishAcknowledged:false,finalRequested:false,message:''})};
const applyAIResult=(result)=>{const t=get();if(!t)throw Error('먼저 메인 화면에서 팀을 등록하세요.');if(result?.passed!==true||result?.checks?.clear!==true||result?.checks?.group!==true||result?.checks?.star!==true)throw Error('AI 합격 기준을 충족하지 않았습니다.');if(!t.done[0]){t.done[0]=true;t.score=t.done.filter(Boolean).length*100;}t.pending=(t.pending||[]).filter(x=>x!==1);t.message='MISSION 01 AI 자동 승인 완료!';if(t.done.every(Boolean)&&t.lightningDone)t.finalApproved=true;clearPhoto();return set(t)};
const completeMission=(id,result)=>{
 
 const t=get();if(!t)throw Error('팀 등록이 필요합니다.');if(!Number.isInteger(id)||id<2||id>10||result?.mission!==id||result?.passed!==true)throw Error('미션 합격 결과를 확인할 수 없습니다.');
 const kind=missions[id-1].type;if(kind==='photo'||kind==='pose'){if(result.source!=='vision'||result.clear!==true||result.matched!==true)throw Error('이미지 판정 결과를 확인할 수 없습니다.')}
 else if(kind==='code'){if(result.source!=='code'||result.correct!==true)throw Error('암호를 확인해 주세요.')}
 else if(kind==='audio'){if(result.source!=='voice-local'||!Number.isInteger(result.matchedRounds)||result.matchedRounds<4||result.matchedRounds>4)throw Error('참여 구간을 확인해 주세요.')}
 if(!t.done[id-1]){t.done[id-1]=true;t.score=t.done.filter(Boolean).length*100;}
 t.pending=(t.pending||[]).filter(x=>x!==id);t.message='MISSION '+String(id).padStart(2,'0')+' 자동 승인 완료!';
 if(t.done.every(Boolean)&&t.lightningDone)t.finalApproved=true;return set(t);
};
const completeFlowTest=id=>{
 if(!flowTest)throw Error('진행 흐름 테스트 전용 기능입니다.');
 const t=get();if(!t||!Number.isInteger(id)||id<1||id>10)throw Error('먼저 테스트 팀을 등록하세요.');
 if(t.done[id-1])return t;
 t.done[id-1]=true;t.score=t.done.filter(Boolean).length*100;t.pending=(t.pending||[]).filter(x=>x!==id);t.message='MISSION '+String(id).padStart(2,'0')+' 테스트 성공';
 if(t.done.every(Boolean)&&t.lightningDone)t.finalApproved=true;return set(t);
};
const mountFlowTest=(actions,id,back,onSkip=()=>{})=>{
 if(!flowTest)return false;
 const extra=document.createElement('div');extra.className='flowSkip';extra.innerHTML='<button type="button" id="flowPass">테스트 성공 · 보석 받기</button><p role="status">실제 미션을 체험하거나, 해결하지 않고 진행할 수 있습니다.</p>';
 actions.parentElement.append(extra);const b=extra.querySelector('button'),msg=extra.querySelector('[role=status]');
 if(get()?.done?.[id-1]){b.disabled=true;msg.textContent='이미 완료한 미션입니다.';return true}
 b.onclick=()=>{if(b.disabled)return;if(get()?.done?.[id-1]){b.disabled=true;return}b.disabled=true;try{onSkip();completeFlowTest(id);msg.textContent='💎 테스트 성공 · +100점 · 메인으로 돌아갑니다.';setTimeout(()=>location.replace(back),1200)}catch(e){msg.textContent=e.message;b.disabled=false}};
 return true;
};
const acknowledgeLightning=()=>{const t=get();if(!t||t.done.filter(Boolean).length<6)throw Error('일반 미션 6개 완료 후 발동합니다.');t.lightningAcknowledged=true;return set(t)};
const finishExpedition=()=>{const t=get();if(!t||!t.finalApproved||!t.lightningDone||!t.done.every(Boolean))throw Error('모든 미션을 완료하세요.');t.finishAcknowledged=true;return set(t)};
const approveLightning=()=>{const t=get();if(!t||t.done.filter(Boolean).length<6||!t.lightningAcknowledged)throw Error('번개 미션 안내 확인 후 승인 가능합니다.');t.lightningAcknowledged=true;t.lightningDone=true;t.message='번개 미션 완료';if(t.done.every(Boolean))t.finalApproved=true;return set(t)};
const reset=()=>{clearPhoto();localStorage.removeItem(KEY);localStorage.removeItem(flowTest?'sh_official_flow_token'+venue+':':'sh_official_test_token:');sessionStorage.removeItem('shOfficialDone::'+flowToken);sessionStorage.removeItem('shOfficialLightning::'+flowToken);sessionStorage.removeItem('shOfficialOpeningSeen')};
window.Official={get,set,create,applyAIResult,completeMission,completeFlowTest,mountFlowTest,acknowledgeLightning,approveLightning,finishExpedition,reset,missions,flowTest,flowToken,safetyKey};
// Remove any photo retained by the previous teacher-review pilot.
try{clearPhoto();const old=get();if(old?.pending?.includes(1)){old.pending=old.pending.filter(x=>x!==1);old.message='1번 미션을 AI 자동 판정으로 다시 진행해 주세요.';set(old)}}catch{}
// Remove legacy raw AI test secrets from browser storage. Staff use their authorized remembered session.
try{localStorage.removeItem('treasureAiPilotCodeRemembered');sessionStorage.removeItem('treasureAiPilotCode')}catch{}
const original=window.fetch.bind(window);
const entry=new URLSearchParams(location.hash.slice(1)).get('entry')||'';
function teacherHeaders(){try{const master=localStorage.getItem('sh_master_remember');if(master)return {'x-admin-pin':master};const saved=JSON.parse(localStorage.getItem('sh_venue_remember')||'null');const code=venue||saved?.code;if(code&&saved?.code===code&&saved.token)return {'x-venue':code,'x-admin-pin':saved.token};const old=code&&sessionStorage.getItem('sh_admin_pin'+code+':');if(old)return {'x-venue':code,'x-admin-pin':old}}catch{}return {}}

const ops=async(action,body)=>{const headers={'Content-Type':'application/json','x-venue':venue,'x-team-token':localStorage.getItem(liveTokenKey)||''};const r=await original('/api/official-field/'+action,{method:body===undefined?'GET':'POST',headers,...(body===undefined?{}:{body:JSON.stringify(body)})});const j=await r.json();if(!r.ok)throw Error(j.error||'운영 서버 오류');if(j.team)set(j.team);return j};
const arrive=async id=>ops('arrive',{id});
const liveGet=async()=> (await ops('me')).team;
Object.assign(window.Official,{live,venue,entry,link,arrive,cipher:async()=> (await ops('cipher',{})).nums,token:()=>localStorage.getItem(liveTokenKey)||'',canArrive:id=>!live||get()?.arrivals?.includes(id)});
// One-use camera launch ticket, scoped to the chosen mission and current team in this tab.
Object.assign(window.Official,{
 armAutoCamera(id){if(!live||!get()?.arrivals?.includes(id))return;try{sessionStorage.setItem('shOfficialCamera:'+venue,JSON.stringify({id,token:localStorage.getItem(liveTokenKey),time:Date.now()}))}catch{}},
 consumeAutoCamera(id){if(!live)return false;try{const key='shOfficialCamera:'+venue,t=JSON.parse(sessionStorage.getItem(key)||'null');sessionStorage.removeItem(key);return !!(t&&t.id===id&&t.token&&t.token===localStorage.getItem(liveTokenKey)&&Date.now()-t.time<45000&&Date.now()>=t.time&&get()?.arrivals?.includes(id)&&!get()?.done?.[id-1])}catch{return false}}
});
if(live)Object.assign(window.Official,{
 applyAIResult:async result=>{if(!result.team?.done?.[0])throw Error('서버 승인 확인 실패');return set(result.team)},
 completeMission:async(id,result)=>{if([5,7].includes(id)){if(result.passed!==true)throw Error('조건 확인 필요');return (await ops('local-complete',{id,answer:result.answer,matchedRounds:result.matchedRounds})).team}if(!result.team?.done?.[id-1])throw Error('서버 승인 확인 실패');return set(result.team)},
 acknowledgeLightning:async()=> (await ops('lightning',{})).team,
 finishExpedition:async()=> (await ops('finish',{})).team
});
window.fetch=async(url,opt={})=>{
if(!live&&typeof url==='string'&&['ai-status','ai-review','mission-review'].includes(url)){const h=new Headers(opt.headers||{});h.delete('X-Treasure-Test-Code');for(const [k,v] of Object.entries(teacherHeaders()))h.set(k,v);return original(url,{...opt,headers:h})}
if(live&&typeof url==='string'&&['ai-status','ai-review','mission-review'].includes(url)){const h=new Headers(opt.headers||{});h.delete('X-Treasure-Test-Code');h.set('x-official-live','1');h.set('x-venue',venue);h.set('x-team-token',localStorage.getItem(liveTokenKey)||'');return original(url==='ai-status'?'ai-status?live=1':url,{...opt,headers:h})}
if(typeof url!=='string'||!url.startsWith('/api/'))return original(url,opt);
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
try{
 const b=opt.body?JSON.parse(opt.body):{};
 if(live){
 if(url==='/api/config'){const j=await ops('config');try{const runKey='shOfficialLiveRun:'+venue,prev=localStorage.getItem(runKey);if(prev&&prev!==j.run){localStorage.removeItem(KEY);localStorage.removeItem(liveTokenKey);sessionStorage.removeItem(safetyKey)}if(j.run)localStorage.setItem(runKey,j.run)}catch{}return reply({...j,testMode:false,missions:missions.map((m,i)=>({...m,...j.stations[i]}))})}
 if(url==='/api/join'){const j=await ops('join',{...b,entry});localStorage.setItem(liveTokenKey,j.token);return reply(j)}
 if(url==='/api/me'){return reply(await ops('me'))}
 return reply({error:'실제 운영은 지정된 미션 화면에서 진행하세요.'},403);
 }
 if(url==='/api/config'){
 const places=['출발 광장','푸른 정원','야외 무대','숲속 탐방로','비밀 정자','협동 마당','잔디 광장','관찰 쉼터','팀워크 광장','보물 언덕'];
 const virtual=missions.map((m,i)=>({...m,place:'가상 '+places[i],lat:37.5665+Math.floor(i/3)*.0012,lng:126.978+(i%3)*.0015,radius:30,virtual:true}));
 let testConfigNotice='';
 if(flowTest&&venue){
  try{
   // Read only the saved station configuration. Never attach a live token.
   const r=await original('/api/official-field/config',{method:'GET',headers:{'x-venue':venue},cache:'no-store'});
   const j=await r.json();if(!r.ok||!Array.isArray(j.stations))throw Error(j.error||'장소 조회 실패');
   for(let i=0;i<10;i++){const x=j.stations[i];if(x&&Number.isFinite(x.lat)&&Number.isFinite(x.lng))virtual[i]={...missions[i],...x,virtual:false};}
   testConfigNotice='등록 장소 '+virtual.filter(x=>!x.virtual).length+'/10 · 미등록 장소는 가상 장소로 표시';
  }catch(e){testConfigNotice='등록 장소를 불러오지 못해 가상 장소로 표시합니다.'}
 }
 return reply({open:true,testMode:true,missions:virtual,testConfigNotice});
 }
 if(url==='/api/join'){const n=Number(b.team);if(!Number.isInteger(n)||n<1||n>40||!String(b.name||'').trim())throw Error('팀 번호와 이름을 확인하세요.');return reply({token:flowToken,team:create(n,String(b.name).trim().slice(0,25))});}
 const t=get();if(!t)return reply({error:'팀 인증이 만료되었습니다.'},403);
 if(url==='/api/me')return reply({team:t,open:true});
 if(url==='/api/submit')throw Error('이 미션은 AI 자동 판정 화면에서 제출하세요.');
 if(url==='/api/final-request')throw Error('정식판 테스트에서는 아직 최종 승인을 연결하지 않았습니다.');
 return reply({error:'연결 준비 중입니다.'},403);
}catch(e){return reply({error:e.message||'테스트 요청 실패'},400)}
}
})();
