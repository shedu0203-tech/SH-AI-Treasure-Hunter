// Official Power Clash: server-authoritative virtual arena, isolated per registered event.
'use strict';
const crypto=require('crypto'),fs=require('fs'),path=require('path');
const ZONES=['A','B','C','D','E'], CODES={A:'4821',B:'7352',C:'2964',D:'8146',E:'5639'};
const NAMES={energy:'에너지',freeze:'레이저',bomb:'폭탄',shield:'방패'};
const HEROES=['nova','phantom','guardian','solar','pulse'];
const id=()=>crypto.randomBytes(12).toString('hex');
const clone=x=>structuredClone(x);
function createOfficial(deps){
 const {send,read,durableWrite,registryFile,active,equal,master,usageRecord}=deps;
 const rooms=new Map(),queues=new Map(),attempts=new Map();
 const file=(v,e)=>path.join(path.dirname(registryFile),'venues',v.id,'power-clash-'+e+'.json');
 const key=(v,e)=>v.id+':'+e;
 const error=(msg,status=409)=>Object.assign(new Error(msg),{status});
 function load(v,e){const k=key(v,e);if(!rooms.has(k)){try{rooms.set(k,JSON.parse(fs.readFileSync(file(v,e),'utf8')))}catch{return null}}return rooms.get(k)}
 async function save(v,e,r){await durableWrite(file(v,e),r);rooms.set(key(v,e),r)}
 function serial(k,job){const p=(queues.get(k)||Promise.resolve()).then(job);queues.set(k,p.catch(()=>{}));return p}
 function fill(r,z,t){const q=r.zones[z];q.epoch++;q.open=true;q.items=['energy','energy',...['freeze','bomb','shield'].sort(()=>Math.random()-.5).slice(0,2)].map(kind=>({id:id(),kind,x:12+Math.random()*76,y:17+Math.random()*54,claimed:false}));q.opened=t}
 function refill(r,t){let current=ZONES.filter(z=>r.zones[z].open);const choices=ZONES.filter(z=>!r.zones[z].open).sort((a,b)=>r.zones[a].opened-r.zones[b].opened||Math.random()-.5);while(current.length<r.openCount&&choices.length){const z=choices.shift();fill(r,z,t);current.push(z)}}
 const log=(r,text,t)=>{r.logs.unshift({id:id(),text,t});r.logs=r.logs.slice(0,12)};
 const scores=r=>Object.fromEntries(['blue','red'].map(team=>[team,Object.values(r.players).filter(p=>p.team===team).reduce((s,p)=>s+p.score,0)]));
 const status=(r,t)=>r.status==='running'&&t>=r.end?'ended':r.status;
 const info=(p,t)=>({id:p.id,team:p.team,num:p.num,hero:p.hero,score:p.score,energy:p.energy,zone:p.zone,lockedUntil:p.lockedUntil>t?p.lockedUntil:0,shield:p.shield>0});
 function publicState(r,t,token,admin){const p=Object.values(r.players).find(p=>equal(token,p.token));const state={name:r.name,status:status(r,t),now:t,end:r.end,minutes:r.minutes,openCount:r.openCount,capacity:r.capacity,scores:scores(r),players:Object.values(r.players).map(p=>info(p,t)),zones:ZONES.map(z=>({name:z,code:CODES[z],open:r.zones[z].open,epoch:r.zones[z].epoch,left:r.zones[z].items.filter(i=>!i.claimed).length})),logs:r.logs};if(p){const q=r.zones[p.zone];state.me={...info(p,t),shieldCount:p.shield,pending:p.pending,notice:p.notice,epoch:p.epoch,revealAt:p.revealAt,items:p.zone&&q?.open&&p.epoch===q.epoch&&p.revealAt<=t&&!p.pending&&p.lockedUntil<=t?q.items.filter(i=>!i.claimed).map(({id,kind,x,y})=>({id,kind,x,y})):[]}}if(admin){state.joinCode=r.joinCode;state.joined=Object.keys(r.players).length}return state}
 async function prepare(v,e){return serial(key(v,e.id),async()=>{const existing=load(v,e.id);if(existing)return existing;const r={name:e.name,capacity:e.people,joinCode:String(crypto.randomInt(100000,1000000)),status:'waiting',minutes:3,openCount:2,end:0,players:{},zones:Object.fromEntries(ZONES.map(z=>[z,{epoch:0,open:false,opened:0,items:[]}])),logs:[]};await save(v,e.id,r);return r})}
 async function finish(v,e){return serial(key(v,e),async()=>{const old=load(v,e);if(!old)throw error('경기 준비 정보 없음');const r=clone(old);r.status='ended';r.end=Math.min(r.end||Date.now(),Date.now());await save(v,e,r);return {devices:Object.keys(r.players).length,results:Object.entries(scores(r)).map(([team,score])=>({team,score})),winner:scores(r).blue===scores(r).red?'draw':scores(r).blue>scores(r).red?'blue':'red'}})}
 async function handle(req,res,u,v){try{
  if(!v||!active(v)||!(v.programs||[]).includes('power-clash'))throw error('파워 클래시 이용 권한 확인',403);
  const e=String(u.searchParams.get('event')||'');if(!/^[0-9a-f-]{36}$/.test(e))throw error('행사 접속 링크 확인',400);
  const op=u.pathname.split('/').pop(),admin=master(req)||equal(req.headers['x-admin-pin'],v.pin),token=String(req.headers['x-player-token']||'');
  let r=load(v,e);if(!r)throw error('아직 경기장이 준비되지 않았습니다.',404);
  if(op==='state'&&req.method==='GET')return send(res,200,publicState(r,Date.now(),token,admin));
  if(req.method!=='POST')throw error('POST만 허용',405);
  const b=await read(req);const k=key(v,e);
  return await serial(k,async()=>{r=clone(load(v,e));const t=Date.now();const s=status(r,t);
   let p=Object.values(r.players).find(x=>equal(token,x.token));let result={};
   if(op==='join'){
    if(s!=='waiting')throw error('참가 등록은 경기 시작 전에 가능합니다.');
    if(!equal(b.code,r.joinCode)){const ak=k+':'+req.socket.remoteAddress,prev=attempts.get(ak);const a=prev&&prev.until>t?prev:{count:0,until:t+60000};a.count++;attempts.set(ak,a);if(attempts.size>5000)for(const [x,y] of attempts)if(y.until<t)attempts.delete(x);if(a.count>20)throw error('잠시 후 다시 시도하세요.',429);throw error('참가 코드가 맞지 않습니다.',403)}
    if(p)return send(res,200,{...publicState(r,t,token,false),token:p.token});
    const team=b.team;if(!['blue','red'].includes(team))throw error('팀을 선택하세요.',400);
    const same=Object.values(r.players).filter(p=>p.team===team),cap=team==='blue'?Math.ceil(r.capacity/2):Math.floor(r.capacity/2);
    if(same.length>=cap)throw error('해당 팀 정원이 찼습니다.');
    p={id:id(),token:crypto.randomBytes(24).toString('hex'),team,num:same.length+1,hero:HEROES.includes(b.hero)?b.hero:HEROES[same.length%HEROES.length],score:0,energy:0,shield:0,pending:null,notice:null,zone:null,epoch:0,revealAt:0,lockedUntil:0};r.players[p.id]=p;result.token=p.token;
   }else if(op==='start'){
    if(!admin)throw error('관리자 인증 필요',403);if(s!=='waiting')throw error('이미 시작된 경기입니다.');
    if(!['blue','red'].every(team=>Object.values(r.players).some(p=>p.team===team)))throw error('양 팀에 한 명 이상 등록하세요.');
    if(!Number.isInteger(b.minutes)||b.minutes<1||b.minutes>30||![1,2,3].includes(b.openCount))throw error('시간과 활성 구역 설정 확인',400);
    r.minutes=b.minutes;r.openCount=b.openCount;r.status='running';r.end=t+b.minutes*60000;refill(r,t);log(r,'경기 시작!',t);
   }else{
    if(!p)throw error('학생 참가 등록 필요',403);if(s!=='running')throw error('경기 진행 중에만 사용할 수 있습니다.');
    if(p.lockedUntil>t)throw error('프리즘 대기 중입니다.');
    if(op==='zone'){
     const z=b.zone,q=r.zones[z];if(!ZONES.includes(z)||!q?.open||b.code!==CODES[z])throw error('활성 구역과 코드를 확인하세요.');
     if(p.pending)throw error('먼저 획득한 아이템을 사용하세요.');
     p.zone=z;p.epoch=q.epoch;p.revealAt=t+3000+crypto.randomInt(2001);
    }else if(op==='claim'){
     const q=r.zones[p.zone];if(!q?.open||p.epoch!==q.epoch||p.revealAt>t||p.pending)throw error('다시 구역을 탐색하세요.');
     const item=q.items.find(i=>i.id===b.item&&!i.claimed);if(!item)throw error('다른 참가자가 먼저 획득했습니다.');
     item.claimed=true;p.notice={id:id(),text:NAMES[item.kind]+' 획득!',kind:item.kind};if(item.kind==='energy'){p.score+=50;p.energy++}else if(item.kind==='shield')p.shield++;else p.pending=item.kind;
     log(r,(p.team==='blue'?'청팀 ':'홍팀 ')+p.num+'번 '+NAMES[item.kind]+' 획득!',t);
     if(q.items.every(i=>i.claimed)){q.open=false;refill(r,t)}
    }else if(op==='use'){
     if(!['freeze','bomb'].includes(p.pending))throw error('사용할 아이템이 없습니다.');
     const target=Object.hasOwn(r.players,b.target)?r.players[b.target]:null;if(!target||target.team===p.team||target.lockedUntil>t)throw error('다른 가상 캐릭터를 선택하세요.');
     const kind=p.pending;p.pending=null;p.revealAt=t+3000+crypto.randomInt(2001);const sender=(p.team==='blue'?'청팀 ':'홍팀 ')+p.num+'번';
     const defender=(target.team==='blue'?'청팀 ':'홍팀 ')+target.num+'번';
     if(target.shield>0){target.shield--;target.notice={id:id(),kind:'shield',text:sender+' 아이템 방패 방어 성공!'};p.notice={id:id(),kind:'shield',text:defender+' 방패 방어 성공!'};log(r,defender+' 방패 방어 성공!',t)}
     else{const loss=kind==='bomb'?20:10;target.score-=loss;target.lockedUntil=t+(kind==='bomb'?20000:10000);target.notice={id:id(),kind,text:sender+'의 '+NAMES[kind]+' · −'+loss+'점'};target.revealAt=target.lockedUntil+3000;p.notice={id:id(),kind,text:defender+' 아이템 사용 성공!'};log(r,sender+' → '+defender+' '+NAMES[kind]+' · −'+loss+'점',t)}
    }else throw error('존재하지 않는 기능',404);
   }
   await save(v,e,r);if(op==='join')usageRecord(v.id,'power-clash');
   return send(res,200,{...publicState(r,t,result.token||token,admin),...result});
  })
 }catch(err){return send(res,err.status||503,{error:err.status?err.message:'경기 저장소 연결을 확인하세요.'})}}
 return {prepare,finish,handle};
}
module.exports={createOfficial,CODES};
