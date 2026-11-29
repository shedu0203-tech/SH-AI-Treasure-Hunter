
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY;

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = __dirname;
const PORT = process.env.PORT || 3000;
const FILE = process.env.DATA_FILE || path.join(root, 'treasure-data.json');
const missions = JSON.parse(fs.readFileSync(path.join(root, 'missions.json'), 'utf8'));
const COUNT = missions.length;
const MAX_TEAMS = 40;

const send = (res, status, obj) => {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(obj));
};

const read = async req => {
  let s = '';
  for await (const c of req) {
    s += c;
    if (s.length > 20000) throw Error('요청이 너무 큽니다');
  }
  return s ? JSON.parse(s) : {};
};

// Supabase is the authoritative durable store. No silent local fallback.
const storageBase = String(SUPABASE_URL || '').replace(/\/+$/, '');
const storageKey = String(SUPABASE_SERVICE_ROLE_KEY || '');
const storageHeaders = {'apikey':storageKey,'Content-Type':'application/json'};
if (!storageKey.startsWith('sb_secret_')) storageHeaders.Authorization = 'Bearer '+storageKey;
async function storageRequest(query, options={}) {
  const r = await fetch(storageBase+'/rest/v1/sh_ai_storage'+query, {
    ...options, headers:{...storageHeaders,...options.headers}, signal:AbortSignal.timeout(15000)
  });
  if(!r.ok) throw new Error('Supabase storage HTTP '+r.status);
  return r;
}
function storageId(file) { return path.relative(path.dirname(FILE),file).split(path.sep).join('/'); }
function localWrite(file,data) {
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file+'.tmp',JSON.stringify(data)); fs.renameSync(file+'.tmp',file);
}
async function durableWrite(file,data) {
  await storageRequest('?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({id:storageId(file),data,updated_at:new Date().toISOString()})});
  try { localWrite(file,data); } catch { console.warn('Local cache write failed'); }
}
async function restoreStorage() {
  if(!storageBase.startsWith('https://') || !storageKey) throw new Error('Supabase environment variables missing');
  const rows=[];
  for(let offset=0;;offset+=100){
    const r=await storageRequest('?select=id,data&order=id&limit=100&offset='+offset);
    const batch=await r.json(); rows.push(...batch); if(batch.length<100)break;
  }
  const remote=new Set();
  for(const row of rows){
    if(!/^(venues\.json|venues\/(?:[a-f0-9]{12}|public)\/(?:field\.json|project-x-data\.json))$/.test(row.id))continue;
    localWrite(path.join(path.dirname(FILE),row.id),row.data); remote.add(row.id);
  }
  const registry=path.join(path.dirname(FILE),'venues.json');
  let existing={}; try{existing=JSON.parse(fs.readFileSync(registry,'utf8'))}catch{}
  for(const file of [registry,...Object.keys(existing).filter(id=>/^[a-f0-9]{12}$/.test(id)).flatMap(id=>['field.json','project-x-data.json'].map(n=>path.join(path.dirname(FILE),'venues',id,n)))]){
    if(!remote.has(storageId(file))&&fs.existsSync(file))await durableWrite(file,JSON.parse(fs.readFileSync(file,'utf8')));
  }
  return existing;
}

const registryFile=path.join(path.dirname(FILE),'venues.json');
let venues={};
const handlers=new Map();
const equal=(a,b)=>{a=Buffer.from(String(a||''));b=Buffer.from(String(b||''));return b.length>0&&a.length===b.length&&crypto.timingSafeEqual(a,b)};
const master=req=>equal(req.headers['x-admin-pin'],process.env.ADMIN_PIN);
const today=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
const active=v=>v.enabled&&v.start<=today()&&today()<=v.end;
async function persist(){await durableWrite(registryFile,venues)}
function makeVenue(v){
const FILE=path.join(path.dirname(registryFile),'venues',v.id,'field.json');
const auth=req=>master(req)||equal(req.headers['x-admin-pin'],v.pin);
let db = {
  teams: {},
  places: missions.map(m => m.place),


open: false,
gps: Array.from({length: COUNT}, () => null),
testMode: false


};

try {
  db = {...db, ...JSON.parse(fs.readFileSync(FILE, 'utf8'))};
} catch {}

if (!Array.isArray(db.places) || db.places.length !== COUNT) {
  db.places = missions.map((m, i) => db.places?.[i] || m.place);
}

if (!Array.isArray(db.gps) || db.gps.length !== COUNT) {
  db.gps = Array.from({length: COUNT}, (_, i) => db.gps?.[i] || null);
}

for (const t of Object.values(db.teams)) {
  t.done = Array.from({length: COUNT}, (_, i) => Boolean(t.done?.[i]));
  t.pending = (t.pending || []).filter(i => Number.isInteger(i) && i >= 1 && i <= COUNT && !t.done[i - 1]);
}

function normalize(t) {
  t.hintLevels = Array.from({length: COUNT}, (_,i)=>Math.max(0,Math.min(3,Math.floor(Number(t.hintLevels?.[i])||0))));
  t.scores = Array.from({length: COUNT}, (_,i)=>t.done[i] ? (Number.isFinite(t.scores?.[i]) ? Math.max(0,Math.min(100,t.scores[i])) : 100) : 0);
  if(t.done.every(Boolean)){t.finalApproved=true;t.finalRequested=false;}
}
Object.values(db.teams).forEach(normalize);
let committedDb=JSON.stringify(db);
const save = async () => {
  try { await durableWrite(FILE,db); committedDb=JSON.stringify(db); }
  catch(e){db=JSON.parse(committedDb);throw e;}
};

const validId = id => Number.isInteger(Number(id)) &&
  Number(id) >= 1 && Number(id) <= MAX_TEAMS &&
  String(Number(id)) === String(id);

const token = req => String(req.headers['x-team-token'] || '');

const team = req => {
  const tk = token(req);
  if (!tk) return undefined;
  return Object.entries(db.teams).find(([id, t]) => t.token === tk);
};

const publicTeam = (id, t) => {
  const completed = t.done.filter(Boolean).length;
  return {
    id,
    name: t.name,
    done: t.done,
    pending: t.pending,
    score: t.scores.reduce((a,b)=>a+b,0),
    scores: t.scores,
    hintLevels: t.hintLevels,
    pieces: completed,
    lightningDone: !!t.lightningDone,
    total: COUNT,
    unlocked: completed === COUNT,
    finalRequested: !!t.finalRequested,
finalApproved: !!t.finalApproved,
updated: t.updated
  };
};

const summary = () => Array.from({length: MAX_TEAMS}, (_, i) => {
  const id = String(i + 1);
  const t = db.teams[id];
  return t ? publicTeam(id, t) : {
    id,
    name: '',
    done: Array(COUNT).fill(false),
    pending: [],
    score: 0,
    pieces: 0,
    total: COUNT,
    unlocked: false
  };
});

const homeAttempts = new Map();
const homeSecret = crypto.randomBytes(32);
function homeCookie(){return crypto.createHmac('sha256',homeSecret).update('home-access').digest('hex');}

const projectFile = path.join(path.dirname(FILE), 'project-x-data.json');
const newProject = () => ({mode:'team', status:'waiting', code:crypto.randomBytes(4).toString('hex').toUpperCase(), limit:40, players:{}});
let project = newProject();
try { project = {...project,...JSON.parse(fs.readFileSync(projectFile,'utf8'))}; } catch {}
async function saveProject(next){await durableWrite(projectFile,next);project=next;}
const liveFrames=new Map();
function projectState(){return {...project,players:Object.values(project.players).map(({token,...p})=>p)};}

return {initialize:async()=>{if(!fs.existsSync(FILE))await save();if(!fs.existsSync(projectFile))await saveProject(project);},status:()=>({fieldOpen:db.open,teams:Object.keys(db.teams).length,projectStatus:project.status,players:Object.keys(project.players).length}),handle:async(req,res)=>{

  try {
    const u = new URL(req.url, 'http://localhost');

    if(u.pathname.startsWith('/api/project-x/')){
      if(req.method!=='POST')return send(res,405,{error:'POST만 허용'});
      const b=await read(req), op=u.pathname.split('/').pop();
      if(String(b.code||'').toUpperCase()!==project.code)return send(res,404,{error:'행사 코드가 일치하지 않습니다'});
      if(op==='join'){
        if(project.status!=='waiting')return send(res,409,{error:'대기 중인 행사에서만 등록 가능합니다'});
        const id=String(b.id||''), name=String(b.name||'').trim().slice(0,40);
        if(!/^\d{1,3}$/.test(id)||Number(id)<1||Number(id)>project.limit||!name)return send(res,400,{error:'번호와 이름을 확인하세요'});
        if(project.players[id])return send(res,409,{error:'이미 등록된 번호입니다'});
        const player={id,name,token:crypto.randomBytes(24).toString('hex'),done:[],mapped:false,level:null};
        await saveProject({...project,players:{...project.players,[id]:player}});
        return send(res,200,{token:player.token,status:project.status,mode:project.mode});
      }
      const player=Object.values(project.players).find(p=>p.token===b.token);
      if(!player)return send(res,401,{error:'참가 인증 오류'});
      if(op==='live'){
        if(project.status!=='running')return send(res,409,{error:'중계 중지'});
        const f=b.frame||{}, key=player.token, old=liveFrames.get(key), now=Date.now();
        if(old&&now-old.at<400)return send(res,200,{ok:true});
        const screen=['setup','hub','play','intro'].includes(f.screen)?f.screen:'intro';
        const cells=Array.isArray(f.cells)?f.cells.slice(0,100).map(v=>String(v).slice(0,12)):[];
        liveFrames.set(key,{screen,mission:Number.isInteger(f.mission)?Math.max(-1,Math.min(9,f.mission)):-1,kind:['board','cave','other'].includes(f.kind)?f.kind:'other',cols:Math.max(1,Math.min(10,Number(f.cols)||4)),cells,at:now});
        return send(res,200,{ok:true});
      }
      if(op==='progress'){
        if(project.status!=='running')return send(res,409,{error:'게임 진행 중에만 기록할 수 있습니다'});
        if(!Array.isArray(b.done)||b.done.length>10||!b.done.every((v,i)=>v===i)||b.done.length<player.done.length||![0,1,2].includes(b.level))return send(res,400,{error:'진행 기록 오류'});
        const updated={...player,done:b.done,mapped:!!b.mapped,level:b.level,updated:Date.now()};
        await saveProject({...project,players:{...project.players,[player.id]:updated}});
      }else if(op!=='state')return send(res,404,{error:'없는 API'});
      return send(res,200,{status:project.status,mode:project.mode});
    }
    if(u.pathname.startsWith('/api/admin/project-x/')){
      if(!auth(req)) return send(res,401,{error:'관리자 인증이 필요합니다'});
      const op=u.pathname.split('/').pop();
      if(op==='live' && req.method==='GET') return send(res,200,{code:project.code,status:project.status,players:Object.values(project.players).map(p=>({id:p.id,done:p.done,level:p.level,frame:liveFrames.get(p.token)||null}))});
       if(op==='state' && req.method==='GET') return send(res,200,projectState());
      if(req.method!=='POST') return send(res,405,{error:'POST만 허용'});
      const b=await read(req); let next={...project};
      if(op==='settings'){
        if(project.status!=='waiting' || Object.keys(project.players).length) return send(res,409,{error:'새 행사에서만 설정할 수 있습니다'});
        if(!['team','solo'].includes(b.mode)||!Number.isInteger(b.limit)||b.limit<1||b.limit>200) return send(res,400,{error:'운영 설정 오류'});
        next.mode=b.mode; next.limit=b.limit;
      }else if(op==='control'){
        const allowed={waiting:['running'],running:['paused','ended'],paused:['running','ended'],ended:[]};
        if(!allowed[project.status]?.includes(b.status))return send(res,409,{error:'현재 상태에서 변경할 수 없습니다'});
        next.status=b.status;
      }else if(op==='new'){
        if(b.confirm!=='새 행사')return send(res,400,{error:'확인 문구 오류'});
        if(['running','paused'].includes(project.status))return send(res,409,{error:'먼저 행사를 종료하세요'});
        next=newProject(); liveFrames.clear();
      }else return send(res,404,{error:'없는 API'});
      await saveProject(next); return send(res,200,projectState());
    }
    if (u.pathname === '/api/home/login' && req.method === 'POST') {
      const pin = process.env.HOME_PIN;
      if (!pin) return send(res,503,{error:'HOME_PIN 미설정'});
      const ip = req.socket.remoteAddress || 'unknown', now=Date.now();
      if(homeAttempts.size>10000) for(const [k,v] of homeAttempts) if(now-v.start>600000)homeAttempts.delete(k);
      let a=homeAttempts.get(ip); if(!a||now-a.start>600000)a={start:now,count:0};
      if(a.count>=10)return send(res,429,{error:'잠시 후 다시 시도하세요'});
      const b=await read(req), x=Buffer.from(String(b.pin||'')), y=Buffer.from(pin);
      if(x.length!==y.length||!crypto.timingSafeEqual(x,y)){a.count++;homeAttempts.set(ip,a);return send(res,401,{error:'비밀번호 오류'});}
      homeAttempts.delete(ip);
      res.setHeader('Set-Cookie','home_access='+homeCookie()+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800');
      return send(res,200,{ok:true});
    }
    if (u.pathname === '/student-icon-192.png' ||
    u.pathname === '/student-icon-512.png') {
  res.writeHead(200, {'Content-Type': 'image/png'});
  return res.end(fs.readFileSync(path.join(root, u.pathname.slice(1))));
    }
if (u.pathname === '/file_000000008074821191bedefe1bb6bb49.png') {
  res.writeHead(200, {'Content-Type': 'image/png'});
  return res.end(fs.readFileSync(path.join(root, 'file_000000008074821191bedefe1bb6bb49.png')));
}
    if (u.pathname === '/admin-manifest.json') {
  res.writeHead(200, {'Content-Type': 'application/manifest+json'});
  return res.end(fs.readFileSync(path.join(root, 'admin-manifest.json')));
    }
    if (u.pathname === '/api/config' && req.method === 'GET') {
      return send(res, 200, {
        missions: missions.map((m, i) => ({
          id: i + 1,
          title: m.title,
          category: m.category,
          place: db.places[i],
          description: m.description,
          type: m.type,
          points: m.points || 100,
          gps: db.gps?.[i] || null
        })),
        
open: db.open,
testMode: db.testMode === true

      });
    }

    if (u.pathname === '/api/join' && req.method === 'POST') {
      const b = await read(req);
      const id = String(Number(b.team));

      if (!validId(id)) return send(res, 400, {error: '1~40팀만 가능합니다'});
      if (db.teams[id]) return send(res, 409, {
        error: '이미 등록된 팀입니다. 관리자에게 초기화를 요청하세요.'
      });

      const t = {
        name: String(b.name || id + '팀').slice(0, 25),
        token: crypto.randomBytes(24).toString('hex'),
        done: Array(COUNT).fill(false),
        pending: [],
        updated: Date.now()
      };

      normalize(t);
      db.teams[id] = t;
      await save();
      return send(res, 200, {token: t.token, team: publicTeam(id, t)});
    }

    if (u.pathname === '/api/me' && req.method === 'GET') {
      const x = team(req);
      return x
        ? send(res, 200, {team: publicTeam(...x), open: db.open})
        : send(res, 401, {error: '팀 인증 실패'});
    }

    if (u.pathname === '/api/hint' && req.method === 'POST') {
      const x=team(req); if(!x)return send(res,401,{error:'팀 인증 실패'});
      if(!db.open)return send(res,403,{error:'행사가 종료되었습니다'});
      const b=await read(req), i=Number(b.mission)-1, level=Number(b.level), t=x[1];
      if(!Number.isInteger(i)||i<0||i>=COUNT||!Number.isInteger(level)||level<1||level>3)return send(res,400,{error:'힌트 번호 오류'});
      if(t.done[i])return send(res,409,{error:'이미 완료한 미션입니다'});
      if(level>t.hintLevels[i]+1)return send(res,400,{error:'힌트를 순서대로 열어주세요'});
      const hint=missions[i].hints?.[level-1]; if(!hint)return send(res,404,{error:'힌트 없음'});
      t.hintLevels[i]=Math.max(t.hintLevels[i],level);t.updated=Date.now();await save();
      return send(res,200,{hint,level, deduction:t.hintLevels[i]*10,team:publicTeam(...x)});
    }
    if (u.pathname === '/api/submit' && req.method === 'POST') {
      const x = team(req);
      if (!x) return send(res, 401, {error: '팀 인증 실패'});
      if (!db.open) return send(res, 403, {error: '행사가 종료되었습니다'});

      const [id, t] = x;
      const b = await read(req);
      const i = Number(b.mission) - 1;

      if (!Number.isInteger(i) || i < 0 || i >= COUNT) {
        return send(res, 400, {error: '미션 번호 오류'});
      }
      if (t.done[i]) return send(res, 409, {error: '이미 완료한 미션입니다'});

     
const answer = String(missions[i].answer || '').trim().toUpperCase();
const submitted = String(b.answer || '').trim().toUpperCase();

if (!answer || submitted !== answer) {
  return send(res, 400, {error: '미션 정답을 다시 확인해주세요.'});
}

t.done[i] = true;
 t.scores[i] = Math.max(0, (missions[i].points || 100) - t.hintLevels[i]*10);
 normalize(t);
 

      t.updated = Date.now();
      await save();
      return send(res, 200, {team: publicTeam(id, t), earned: t.scores[i]});
    }

// 10개 미션 완료 시 최종 승인 요청
if (u.pathname === '/api/final-request' && req.method === 'POST') {
  const x = team(req);
  if (!x) return send(res, 401, {error: '팀 인증 실패'});

  const [id, t] = x;
  if (!t.done || t.done.filter(Boolean).length !== COUNT) {
    return send(res, 400, {error: '10개 미션을 먼저 완료해주세요.'});
  }

  if (t.finalApproved) {
    return send(res, 200, {approved: true});
  }

  t.finalRequested = true;
  t.updated = Date.now();
  await save();

  return send(res, 200, {
    requested: true,
    message: '관리자 최종 승인을 기다리고 있습니다.'
  });
}


    if (u.pathname.startsWith('/api/admin/')) {
      if (!auth(req)) return send(res, 401, {
        error: '관리자 인증이 필요합니다'
      });

      if (u.pathname === '/api/admin/state' && req.method === 'GET') {
        return send(res, 200, {
          teams: summary(),
          places: db.places,
          open: db.open,
          testMode: db.testMode === true,
          gps: db.gps,
          missions: missions.map(m => ({
            title: m.title,
            type: m.type,
            category: m.category
          }))
        });
      }

      if (req.method !== 'POST') {
        return send(res, 405, {error: 'POST만 허용합니다'});
      }

      const b = await read(req);

if (u.pathname === '/api/admin/lightning-approve') { const t=db.teams[String(Number(b.team))]; if(!t || t.done.filter(Boolean).length<6) return send(res,400,{error:'일반 미션 6개 완료 필요'}); t.lightningDone=true; await save(); return send(res,200,{ok:true}); }
if (u.pathname === '/api/admin/final-approve') {
  const id = String(Number(b.team));
  const t = db.teams[id];

  if (!t) {
    return send(res, 404, {error:'팀을 찾을 수 없습니다.'});
  }

  if (!t.finalRequested) {
    return send(res, 400, {error:'최종 승인 요청이 없습니다.'});
  }

  if (!Array.isArray(t.done) || t.done.filter(Boolean).length !== COUNT) {
    return send(res, 400, {error:'10개 미션을 모두 완료해야 합니다.'});
  }

  t.finalApproved = true;
  t.updated = Date.now();
  await save();

  return send(res, 200, {approved:true});
}

      if (u.pathname === '/api/admin/approve') {
        const id = String(Number(b.team));
        const i = Number(b.mission);
        const t = db.teams[id];

        if (!t || !Number.isInteger(i) || i < 1 || i > COUNT ||
            !t.pending.includes(i)) {
          return send(res, 400, {error: '승인 대기 기록이 없습니다'});
        }

        t.pending = t.pending.filter(x => x !== i);
        t.done[i - 1] = true;
         t.scores[i-1] = Math.max(0,100-t.hintLevels[i-1]*10);
         normalize(t);
        t.updated = Date.now();
        await save();
        return send(res, 200, {ok: true, team: publicTeam(id, t)});
      }

      if (u.pathname === '/api/admin/reset-team') {
        const id = String(Number(b.team));
        if (!validId(id)) return send(res, 400, {error: '팀 번호 오류'});
        delete db.teams[id];
        await save();
        return send(res, 200, {ok: true});
      }

      if (u.pathname === '/api/admin/reset-all') {
        if (b.confirm !== '전체 초기화') {
          return send(res, 400, {error: '확인 문구 오류'});
        }
        db.teams = {};
        await save();
        return send(res, 200, {ok: true});
      }

      if (u.pathname === '/api/admin/settings') {
        if (Array.isArray(b.places) && b.places.length === COUNT) {
          db.places = b.places.map(x => String(x).slice(0, 100));
        }
        if (typeof b.open === 'boolean') db.open = b.open;
        
if (typeof b.testMode === 'boolean') db.testMode = b.testMode;

        
if (Array.isArray(b.gps) && b.gps.length === COUNT) {
  db.gps = b.gps.map(p => {
    if (p === null) return null;
    const lat = Number(p.lat);
    const lng = Number(p.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) ||
        lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return null;
    }
    return {lat, lng};
  });
}

        await save();
        return send(res, 200, {ok: true});
      }

      return send(res, 404, {error: '없는 API'});
    }

    if (req.method !== 'GET') {
      return send(res, 405, {error: 'GET만 허용'});
    }

   const name = decodeURIComponent(
  u.pathname === '/' || u.pathname === '/student/'
    ? 'index.html'
    : u.pathname === '/admin/'
      ? 'admin.html'
      : u.pathname.slice(1)
);

    

if (![
  'index.html',
  'admin.html',
  'ar-test.html',
'atlasaudio-adventure-522409(3).mp3',
  'sh-character.glb',
  'sh_idle.glb',
  'manifest.json',
  'home.html',
   'live.html',
    'cave-test.html',
  '✨ NEW MISSION_ 팀워크 암호 도전.png',
  'file_0000000066c4820993aec93e7bd3b30c.png',
  'file_00000000dbc082099d276aefb3cb784a.png',
'file_000000001b3c8209947a524674a358aa.png'
].includes(name)) {

      return send(res, 404, {error: '없음'});
    }

    if(name==='home.html' && !(req.headers.cookie||'').split(';').some(c=>c.trim()==='home_access='+homeCookie())){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
      return res.end(`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>황금섬의 비밀</title><style>body{margin:0;background:radial-gradient(#24465a,#080e20);color:#ffe1a0;font:16px system-ui;display:grid;place-items:center;min-height:100dvh}form{width:min(80vw,340px);text-align:center}input,button{box-sizing:border-box;width:100%;padding:15px;margin:8px 0;border-radius:12px;font:inherit}button{background:#e5bc65;color:#172039;border:0;font-weight:bold}</style><form><h1>황금섬의 비밀</h1><p>탐험 접속 비밀번호</p><input type="password" required aria-label="비밀번호"><button>탐험 입장</button><p id="msg"></p></form><script>document.querySelector('form').onsubmit=async e=>{e.preventDefault();try{let r=await fetch('/api/home/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pin:document.querySelector('input').value})});if(r.ok)location.reload();else document.getElementById('msg').textContent=r.status===503?'서버 비밀번호 설정 필요':'비밀번호 오류 또는 접속 제한'}catch{document.getElementById('msg').textContent='연결 오류'}}</script></html>`);
    }
    const file = path.join(root, name);
    fs.readFile(file, (err, data) => {
      if (err) return send(res, 404, {error: '파일 없음'});
      res.writeHead(200, {
      'Content-Type': name.endsWith('.html')
  ? 'text/html; charset=utf-8'
  : name.endsWith('.png')
    ? 'image/png'
    : name.endsWith('.glb')
? 'model/gltf-binary'
: name.endsWith('.mp3')
? 'audio/mpeg'
: 'application/json',
        'Cache-Control': 'no-store'
      });
      res.end(data);
    });
  } catch (e) {
    send(res, 400, {error: e.message || '서버 오류'});
  }
}}}
function get(v){if(!handlers.has(v.id))handlers.set(v.id,makeVenue(v));return handlers.get(v.id)}
async function route(req,res){try{
const u=new URL(req.url,'http://localhost');
if(u.pathname==='/master.html'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});return res.end(fs.readFileSync(path.join(root,'master.html')))}
if(u.pathname==='/api/master/venues'){
if(!master(req))return send(res,401,{error:'통합 관리자 인증 필요'});
if(req.method==='POST'){const b=await read(req);const validDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!isNaN(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;if(!validDate(b.start)||!validDate(b.end)||b.start>b.end||!String(b.name||'').trim())return send(res,400,{error:'기관명 및 계약 기간 확인'});const id=b.id||crypto.randomBytes(6).toString('hex');if(b.id&&!Object.hasOwn(venues,id))return send(res,404,{error:'기관 없음'});const old=venues[id];const v={id,name:String(b.name).slice(0,80),start:b.start,end:b.end,enabled:b.enabled!==false,pin:old?.pin||crypto.randomBytes(8).toString('hex')};const previous=venues;venues={...venues,[id]:v};try{await persist();}catch(e){venues=previous;throw e;}}
else if(req.method!=='GET')return send(res,405,{error:'GET/POST'});
for(const v of Object.values(venues))await get(v).initialize();
 return send(res,200,{venues:Object.values(venues).map(v=>({...v,active:active(v),...get(v).status()}))});}
const id=String(req.headers['x-venue']||u.searchParams.get('venue')||'');
const v=Object.hasOwn(venues,id)?venues[id]:null;
if(u.pathname.startsWith('/api/')&&u.pathname!='/api/home/login'&&(!v||!active(v)))return send(res,403,{error:'수련원 코드 또는 계약 기간 확인'});
if(v){const h=get(v);if(u.pathname.startsWith('/api/'))await h.initialize();return h.handle(req,res);}
return get({id:'public',pin:crypto.randomBytes(24).toString('hex')}).handle(req,res);
}catch(e){return send(res,503,{error:'요청 처리 실패'})}}
let queue=Promise.resolve();
async function start(){venues=await restoreStorage();http.createServer((req,res)=>{if(!new URL(req.url,'http://localhost').pathname.startsWith('/api/'))return route(req,res);const task=queue.then(()=>route(req,res));queue=task.catch(()=>{});}).listen(PORT,()=>console.log('Supabase storage ready; listening on '+PORT));}
start().catch(e=>{console.error('Storage startup failed:',e.message);process.exit(1)});
