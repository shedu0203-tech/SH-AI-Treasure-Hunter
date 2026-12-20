/* 정식판 1차 연결 테스트 — 모든 상태는 현재 브라우저에만 저장됩니다. */
(() => {
'use strict';
const KEY='shOfficialV1:team', PHOTO='shOfficialV1:photo';
const mission1={id:1,category:'협동',title:'인간 조각상',place:'지도자 지정 장소',intro:'팀원들과 커다란 별 모양을 완성하세요!',description:'5~7명이 함께 별 모양을 만든 후, 완성된 자세를 사진으로 제출하세요.',type:'photo',hint:'팀원들이 힘을 합쳐 별 모양을 만들어요.',points:100,locked:false};
const missions=[mission1,...Array.from({length:9},(_,i)=>({id:i+2,category:i===0?'관찰':'미션',title:i===0?'컬러 헌터':'미션 '+String(i+2).padStart(2,'0'),hint:'정식판 연결 준비 중',locked:true}))];
const get=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch{return null}};
const set=t=>{localStorage.setItem(KEY,JSON.stringify(t));return t};
const readPhoto=()=>localStorage.getItem(PHOTO);
const clearPhoto=()=>localStorage.removeItem(PHOTO);
const create=(number,name)=>{clearPhoto();return set({number,name,done:Array(10).fill(false),pending:[],score:0,lightningDone:false,finalApproved:false,finalRequested:false,message:''})};
const submit=(image)=>{const t=get();if(!t)throw Error('먼저 팀을 등록하세요.');if(t.done[0])throw Error('이미 완료한 미션입니다.');if(t.pending.includes(1))throw Error('지도자 승인 대기 중입니다.');if(typeof image!=='string'||!/^data:image\/jpeg;base64,/.test(image)||image.length>1400000)throw Error('사진을 다시 선택해 주세요.');localStorage.setItem(PHOTO,image);t.pending=[1];t.message='사진 제출 완료 · 지도자 승인 대기';return set(t)};
const review=(approved)=>{const t=get();if(!t||!t.pending.includes(1)||!readPhoto())throw Error('검토할 제출이 없습니다.');t.pending=[];if(approved){t.done[0]=true;t.score=t.done.filter(Boolean).length*100;t.message='MISSION 01 승인 완료!'}else{t.message='사진을 다시 제출해 주세요.'}set(t);clearPhoto();return t};
const reset=()=>{clearPhoto();localStorage.removeItem(KEY);localStorage.removeItem('sh_official_test_token:');sessionStorage.removeItem('shOfficialDone::official-local');sessionStorage.removeItem('shOfficialOpeningSeen')};
window.Official={get,set,create,submit,review,reset,missions,readPhoto};
const original=window.fetch.bind(window);
window.fetch=async(url,opt={})=>{
if(typeof url!=='string'||!url.startsWith('/api/'))return original(url,opt);
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
try{
 const b=opt.body?JSON.parse(opt.body):{};
 if(url==='/api/config')return reply({open:true,testMode:true,missions});
 if(url==='/api/join'){const n=Number(b.team);if(!Number.isInteger(n)||n<1||n>40||!String(b.name||'').trim())throw Error('팀 번호와 이름을 확인하세요.');return reply({token:'official-local',team:create(n,String(b.name).trim().slice(0,25))});}
 const t=get();if(!t)return reply({error:'팀 인증이 만료되었습니다.'},403);
 if(url==='/api/me')return reply({team:t,open:true});
 if(url==='/api/submit'){if(Number(b.mission)!==1)throw Error('아직 연결하지 않은 미션입니다.');return reply({success:true,team:submit(b.photo)})}
 if(url==='/api/final-request')throw Error('정식판 테스트에서는 아직 최종 승인을 연결하지 않았습니다.');
 return reply({error:'연결 준비 중입니다.'},403);
}catch(e){return reply({error:e.message||'테스트 요청 실패'},400)}
}
})();
