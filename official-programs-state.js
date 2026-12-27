'use strict';
// Thin, non-destructive registration layer for existing independent game engines.
const PROGRAMS=Object.freeze(['field','arena','project']);
const admitted=(v,p)=>PROGRAMS.includes(p)&&(v.programs||['field','project']).includes(p);
function validRegistration(p,people,teams){return Number.isInteger(people)&&people>=2&&people<=200&&Number.isInteger(teams)&&teams>=1&&teams<=people&&(p==='field'?teams<=40:p==='arena'?teams===2:p==='project'?teams>=2&&teams<=12:false)}
function openCheck(items,plan,native){
 if(!plan||!PROGRAMS.includes(plan.program)||plan.status!=='ready')return '등록 대기 행사를 선택하세요.';
 if(items.some(x=>x.id!==plan.id&&x.program===plan.program&&x.status==='running'))return '같은 프로그램의 진행 중인 행사를 먼저 종료하세요.';
 if(['running','paused','waiting-registered','preparing'].includes(native.status)||native.status==='waiting'&&native.devices>0)return '기존 경기 또는 참가 등록을 먼저 종료하세요.';
 return '';
}
function openPlan(plan,native,now){return {...plan,official:true,status:'running',startedAt:new Date(now).toISOString(),baseline:native.key||null,nativeId:null,nativeResult:null}}
function closeCheck(plan,native){if(!plan?.official||plan.status!=='running')return '진행 중인 정식 행사를 선택하세요.';if(['running','paused','waiting-registered','preparing'].includes(native.status))return '정식 운영 화면에서 먼저 경기를 종료하세요.';return ''}
function closePlan(plan,native,now){
 const captured=plan.nativeResult||((native.key&&native.key!==plan.baseline&&native.status==='ended')?native:null);
 return {...plan,status:'ended',endedAt:new Date(now).toISOString(),devices:captured?.devices||0,results:captured?.results||[],resultStatus:captured?.resultStatus||(plan.nativeId?'연결 종료 · 결과 미확인':'경기 결과 미등록')};
}
function fieldSnapshot(d){return {key:d.run||null,status:d.open?'running':d.run?'ended':'waiting',devices:Object.keys(d.teams||{}).length,configured:(d.stations||[]).filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lng)).length,results:Object.values(d.teams||{}).map(t=>({team:t.number,score:t.score||0,completed:(t.done||[]).filter(Boolean).length,finalApproved:!!t.finalApproved})),resultStatus:'트레저헌터 팀 결과'};}
function arenaSnapshot(a){const devices=Object.keys(a.registrations||{}).length;return {key:a.eventId||null,status:a.status==='waiting'&&devices?'waiting-registered':a.status,devices,name:a.eventName,results:(a.teams||[]).map((t,i)=>({team:i+1,name:t.name,score:t.score||0})),resultStatus:'배틀 아레나 팀 결과'};}
function projectSnapshot(r){if(!r)return {key:null,status:'waiting',devices:0,results:[]};const results=r.names.map((name,i)=>({team:i+1,name,score:Number.isFinite(r.totals?.[i])?r.totals[i]:null,individual:Object.fromEntries(['block','color','sky','tetris','memory'].filter(k=>Number.isFinite(r[k]?.teams?.[i]?.score)).map(k=>[k,r[k].teams[i].score]))}));return {key:r.officialEventId||null,status:r.started?'running':Object.keys(r.slots||{}).length?'waiting-registered':'preparing',devices:Object.keys(r.slots||{}).length,results,resultStatus:'프로젝트 X 서버 집계 종목 결과 (미집계 종목 별도 검증)'};}
module.exports={PROGRAMS,admitted,validRegistration,openCheck,openPlan,closeCheck,closePlan,fieldSnapshot,arenaSnapshot,projectSnapshot};
