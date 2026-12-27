'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process'),net=require('net');
const source=path.resolve(__dirname,'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'sh-official-test-'));for(const f of ['server.js','official-programs-state.js','official-programs.html','official-programs.js','official-programs.css','master.html','master-official.js','master-official.css','master-project-x-bridge.js','arena-admin.html'])fs.copyFileSync(source+'/'+f,tmp+'/'+f);fs.copyFileSync(source+'/power-clash-official.js',tmp+'/power-clash-official.js');
fs.writeFileSync(tmp+'/project-x.html',"<html><body><script>const pin=venue?prompt('수련원 관리자 비밀번호'):'';</script></body></html>");
fs.writeFileSync(tmp+'/missions.json' ,JSON.stringify(Array.from({length:10},(_,i)=>({place:'test-'+i,title:'Test '+i}))));
const venue='abcdef123456',pin='test-admin',master='test-master',fixture={'venues.json':{[venue]:{id:venue,name:'Synthetic venue',pin,enabled:true,start:'2000-01-01',end:'2099-12-31',programs:['field','arena','project','power-clash'],projectPassword:'1234'}},['venues/'+venue+'/official-field.json']:{run:null,open:false,code:'',stations:Array.from({length:10},(_,i)=>({place:'Test '+i,lat:0,lng:i/10000,radius:30})),teams:{}}};
fs.writeFileSync(tmp+'/mock.cjs',`const realFetch=global.fetch,rows=new Map(Object.entries(${JSON.stringify(fixture)}));global.fetch=async(url,opt={})=>{const u=new URL(url);if(u.hostname!=='unit.invalid')throw Error('Unexpected network');if(opt.method==='POST'){const b=JSON.parse(opt.body);rows.set(b.id,b.data);return new Response('',{status:201})}let rr=[...rows].map(([id,data])=>({id,data}));const id=u.searchParams.get('id');if(id?.startsWith('eq.'))rr=rr.filter(x=>x.id===id.slice(3));if(id?.startsWith('like.'))rr=rr.filter(x=>x.id.endsWith(id.slice(6)));return new Response(JSON.stringify(rr),{status:200,headers:{'Content-Type':'application/json'}})};`);
let child;async function main(){
 const sock=net.createServer();await new Promise(r=>sock.listen(0,'127.0.0.1',r));const port=sock.address().port;await new Promise(r=>sock.close(r));child=cp.spawn(process.execPath,['-r',tmp+'/mock.cjs',tmp+'/server.js'],{cwd:tmp,env:{...process.env,PORT:String(port),ADMIN_PIN:master,SUPABASE_URL:'https://unit.invalid',SUPABASE_SERVICE_ROLE_KEY:'test-secret',DATA_FILE:tmp+'/treasure-data.json'},stdio:['ignore','pipe','pipe']});let errors='';child.stderr.on('data',x=>errors+=x);
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error(errors||'startup timeout')),5000);child.stdout.on('data',s=>{if(String(s).includes('Supabase storage ready')){clearTimeout(timer);resolve()}});child.on('exit',()=>{clearTimeout(timer);reject(Error(errors||'server exit'))})});
 const base='http://127.0.0.1:'+port;
 async function call(url,body,key=pin,expected=200,more={}){const r=await fetch(base+url,{method:body===undefined?'GET':'POST',headers:{'x-venue':venue,'x-admin-pin':key,'Content-Type':'application/json',...more},...(body===undefined?{}:{body:JSON.stringify(body)})});let d=await r.json();assert.equal(r.status,expected,JSON.stringify(d)+' '+url);return d}
 const signed=(await call('/api/master/remember',{},master)).token;
 assert.match(signed,/^remember\./);
 await call('/api/admin/events',undefined,'wrong',403);
 await call('/api/admin/events',undefined,signed);
 const mp=await fetch(base+'/master/');assert.equal(mp.status,200);const mt=await mp.text();assert.match(mt,/data-page="7"/);assert.match(mt,/data-panel="7"/);assert.match(mt,/master-official.js/);assert.equal((mt.match(/data-master-program=/g)||[]).length,4);
 for(const path of ['master-official.js','master-official.css','master-project-x-bridge.js'])assert.equal((await fetch(base+'/'+path)).status,200);
 const masterPx=await fetch(base+'/project-x.html?venue='+venue+'&officialMaster=1');assert.equal(masterPx.status,200);const masterPxHtml=await masterPx.text();assert.match(masterPxHtml,/sh_master_remember/);assert.match(masterPxHtml,/master-project-x-bridge.js/);
 const normalPx=await fetch(base+'/project-x.html?venue='+venue);assert.equal(normalPx.status,200);assert.doesNotMatch(await normalPx.text(),/master-project-x-bridge.js/);
 const event=(b,expected=200)=>call('/api/admin/events',b,signed,expected);
 const reg=async(p,n,people,teams)=>{const x=await event({program:p,name:n,people,teams,ready:true,official:true});return x.item.id};
 await call('/api/admin/official-programs',undefined,'wrong',403);
 let hub=await call('/api/admin/official-programs');assert.deepEqual(hub.programs,['field','arena','project']);
 const page=await fetch(base+'/official-programs.html');assert.equal(page.status,200);assert.match(await page.text(),/정식판 운영/);
 // Field uses existing native GPS and QR runtime; no GPS data from student is sent.
 const fid=await reg('field','Field test',20,4);
 await event({action:'start',id:fid},409);
 await event({action:'official-open',id:fid});
 await call('/api/official-field/admin',{action:'start'},signed);
 const fa=await call('/api/official-field/admin');
 await call('/api/official-field/join',{team:5,name:'alias',code:fa.code},'',400);
 await call('/api/official-field/join',{team:1,name:'team-1',code:fa.code},'');
 await event({action:'official-close',id:fid},409);
 await call('/api/official-field/admin',{action:'close'});
 const f=await event({action:'official-close',id:fid});assert.equal(f.item.devices,1);assert.equal(f.item.results[0].team,1);
 // Arena uses existing MC game engine; only registered event's name and two teams are allowed.
 const aid=await reg('arena','Arena test',10,2);
 await event({action:'official-open',id:aid});
 const teams=[{name:'청팀',color:'#38aaff'},{name:'홍팀',color:'#ff465e'}];
 await call('/api/admin/arena/settings',{eventName:'Wrong',teams},pin,409);
 await call('/api/admin/arena/settings',{eventName:'Arena test',teams},signed);
 await call('/api/arena/join',{team:0,password:'1234'},'');
 await call('/api/arena/join',{team:1,password:'1234'},'');
 await call('/api/admin/arena/control',{status:'running'});
 await event({action:'official-close',id:aid},409);
 await call('/api/admin/arena/control',{status:'ended'});
 await call('/api/admin/arena/new',{confirm:'새 행사'},pin,409);
 const a=await event({action:'official-close',id:aid});assert.equal(a.item.devices,2);assert.equal(a.item.results.length,2);
 // Project X uses existing PX Connect room; link the actual session and save the known server scores.
 const pid=await reg('project','PX test',20,2);
 await event({action:'official-open',id:pid});
 await call('/api/px-connect/create',{event:'Wrong',names:['1반','2반'],pin},pin,409);
 await call('/api/px-connect/create',{event:'PX test',names:['1반','2반'],pin:'bad'},'',403);
 const room=await call('/api/px-connect/create',{event:'PX test',names:['1반','2반'],headcounts:[10,10],pin:signed},'');
 await call('/api/px-connect/create',{event:'PX test',names:['1반','2반'],pin},pin,409);
 await call('/api/px-connect/join',{id:room.id,team:0},'');
 await event({action:'official-close',id:pid},409);
 await call('/api/px-connect/end',{id:room.id,host:room.host});
 const p=await event({action:'official-close',id:pid});assert.equal(p.item.devices,1);assert.equal(p.item.results.length,2);assert.equal(p.item.results[0].score,null);
 hub=await call('/api/admin/official-programs');assert.equal(hub.items.filter(x=>x.status==='ended').length,3);assert.equal(hub.items.some(x=>x.official&&x.status==='running'),false);
 // Power Clash registration/lobby/closing from master without playing a match.
 const pc=(await event({program:'power-clash',name:'PC test',people:10,teams:2,ready:true})).item.id;
 await event({action:'start',id:pc});
 const lobby=await call('/api/power-clash/state?event='+pc,undefined,signed);
 assert.equal(lobby.status,'waiting');
 const ended=await event({action:'end',id:pc});assert.equal(ended.item.status,'ended');
 assert.equal(ended.item.results.length,2);
 const history=await call('/api/master/event-history',undefined,signed);
 assert.equal(history.items.filter(x=>x.status==='ended').length,4);
 console.log('PASS: master signed authentication, master program menu/assets, isolated Project X launch bridge, registration for all four programs, GPS prerequisites and team limits, native Arena settings/joins/end/snapshot, Project X room binding/duplicate prevention/end/snapshot, legacy event isolation, official history.');
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{if(child)child.kill();fs.rmSync(tmp,{recursive:true,force:true})});
