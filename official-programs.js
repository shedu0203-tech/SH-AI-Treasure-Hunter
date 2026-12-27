'use strict';
const $=id=>document.getElementById(id),q=new URLSearchParams(location.search);
const programs={field:{name:'트레저헌터',en:'TREASURE HUNTER',icon:'◇',hint:'GPS 미션 운영 · 학생 팀 QR · 지도자 승인',url:'/treasure-official-v1/operations.html',test:'/treasure-official-v1/index.html?flowtest=1'},arena:{name:'배틀 아레나',en:'BATTLE ARENA',icon:'⚡',hint:'청팀·홍팀 · MC 운영 · 학생 대표 및 대형 스크린',url:'/arena-admin.html',test:'/trial-arena.html'},project:{name:'프로젝트 X',en:'PROJECT X',icon:'✦',hint:'반별 대항전 · 대표 학생 QR · 대형 스크린 경기',url:'/project-x.html',test:'/trial-project-x.html'}};
let venue=q.get('venue')||'',selected=Object.hasOwn(programs,q.get('program'))?q.get('program'):'field',requested=q.get('event')||'',pin='',data=null,busy=false;
function msg(t){$('status').textContent=t||''}
function node(tag,text,cls){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e}
function button(t,fn,cls){const e=node('button',t,cls);e.type='button';e.onclick=fn;return e}
function link(t,url,cls='btn'){const a=node('a',t,cls);a.href=url;a.target='_blank';a.rel='noopener';return a}
function withVenue(path){const u=new URL(path,location.origin);u.searchParams.set('venue',venue);return u.href}
async function api(path,body){const r=await fetch(path,{method:body===undefined?'GET':'POST',cache:'no-store',headers:{'Content-Type':'application/json','x-venue':venue,'x-admin-pin':pin},...(body===undefined?{}:{body:JSON.stringify(body)})});const d=await r.json();if(!r.ok)throw Error(d.error||'연결 상태 확인');return d}
async function refresh(){data=await api('/api/admin/official-programs');if(!data.programs.includes(selected))selected=data.programs[0]||'';$('login').hidden=true;$('hub').hidden=false;$('logout').hidden=false;$('venueName').textContent=data.venue;$('back').href='/venue-admin-test.html?venue='+encodeURIComponent(venue);render()}
function setProgram(p){selected=p;requested='';history.replaceState(null,'','?program='+p+'&venue='+encodeURIComponent(venue));$('register').reset();render()}
function openNative(p){sessionStorage.setItem('sh_admin_pin'+venue+':',pin);window.open(withVenue(programs[p].url),'_blank','noopener')}
function statusLabel(s){return ({waiting:'설정 대기',running:'경기 진행 중',paused:'일시 정지',ended:'종료',preparing:'경기장 개설', 'waiting-registered':'참가 등록 중',lost:'연결 만료 · 결과 확인 필요'})[s]||'확인 필요'}
function render(){
 $('tabs').replaceChildren(...data.programs.map(p=>button(programs[p].name,()=>setProgram(p),p===selected?'on':'')));
 if(!selected){$('hub').hidden=true;msg('이용 가능한 정식 프로그램이 없습니다. 마스터앱에서 계약 프로그램을 확인하세요.');return}
 const p=programs[selected],n=data.status[selected]||{},active=data.items.find(i=>i.program===selected&&i.status==='running'&&i.official);
 $('hero').className='hero '+selected;$('english').textContent=p.en+' · OFFICIAL V1';$('programName').textContent=p.name;$('programHint').textContent=p.hint;$('heroIcon').textContent=p.icon;
 $('teamLabel').textContent=selected==='project'?'학급 수':'팀 수';$('teams').min=selected==='project'?2:1;$('teams').max=selected==='field'?40:selected==='arena'?2:12;$('teams').readOnly=selected==='arena';if(selected==='arena')$('teams').value=2;else if(Number($('teams').value)>Number($('teams').max)||Number($('teams').value)<Number($('teams').min))$('teams').value=selected==='project'?2:4;
 const nativeBox=$('nativeStatus');nativeBox.replaceChildren(node('h2','게임 운영 상태'),node('p',statusLabel(n.status)+' · 참가 기기 '+(n.devices||0)+'개'+(selected==='field'?' · GPS '+(n.configured||0)+'/10곳':'')));
 const action=node('div',null,'row');
 if(selected==='field'){action.append(button('GPS 장소 설정',()=>openNative(selected)),link('지도자 테스트',withVenue(p.test)))}
 else action.append(link('무료체험 테스트',p.test));
 if(active)action.append(button('정식 경기 운영 화면',()=>openNative(selected),'gold'));
 nativeBox.append(action);
 if(selected==='project')nativeBox.append(node('small','정식 경기 화면에서 등록한 행사명과 학급 수를 동일하게 입력하세요. 경기 종료 시 서버 집계 점수를 보존합니다.'));
 if(selected==='arena')nativeBox.append(node('small','MC 관리자에서 새 행사 준비 후 등록 행사명과 청팀·홍팀을 동일하게 설정하세요.'));
 if(selected==='field')nativeBox.append(node('small','실제 지도자 화면에서 GPS 10곳을 등록한 후 시작하고, 해당 화면에서 생성한 학생 QR을 사용하세요.'));
 const list=$('events'),hist=$('history');list.replaceChildren();hist.replaceChildren();
 const rows=data.items.filter(x=>x.program===selected&&(x.official||x.status==='ready'));
 if(!rows.some(x=>['ready','running'].includes(x.status)))list.append(node('p','등록한 행사가 없습니다.'));
 for(const x of rows){const card=node('article',null,'event');if(x.id===requested)card.style.borderColor='#e8c87c';const top=node('div',null,'title');top.append(node('strong',x.name),node('span',({ready:'준비',running:'운영 중',ended:'종료',cancelled:'취소'})[x.status]||x.status,'tag '+x.status));card.append(top,node('p',x.people+'명 · '+x.teams+(selected==='project'?'개 반':'팀')+(x.place?' · '+x.place:'')));const actions=node('div',null,'row');if(x.status==='ready'){actions.append(button('운영 준비 열기',()=>act('official-open',x),'gold'),button('등록 취소',()=>cancel(x)));}
 else if(x.status==='running'){actions.append(button('경기 운영 화면',()=>openNative(selected),'gold'),button('운영 기록 마감',()=>act('official-close',x)));card.append(node('p','운영 화면에서 실제 경기를 시작하고 종료한 뒤 마감하세요.'));if(selected==='arena'||selected==='project')card.append(node('p','등록 행사명: '+x.name+' · '+x.teams+(selected==='project'?'개 반':'팀')));}
 if(['ended','cancelled'].includes(x.status)){if(x.status==='ended'){card.append(node('p','참가 기기 '+(x.devices||0)+'개 · '+(x.resultStatus||'결과 저장'),x.resultStatus?.includes('미확인')?'warning':''));for(const t of x.results||[]){const l=node('div',null,'result');l.append(node('span',t.name||String(t.team)+'팀'),node('b',Number.isFinite(t.score)?t.score+'점':'미집계'));card.append(l)}}hist.append(card)}else{card.append(actions);list.append(card)}}
 if(!hist.children.length)hist.append(node('p','종료된 정식 행사가 없습니다.'));
}
async function act(action,x){if(busy)return;if(!confirm(action==='official-open'?x.name+'의 정식 운영을 준비할까요? 기존 경기 기록은 유지됩니다.':x.name+'의 운영 기록을 마감할까요? 실제 경기 화면에서 먼저 종료해야 합니다.'))return;busy=true;try{await api('/api/admin/events',{action,id:x.id});requested=x.id;await refresh();msg(action==='official-open'?'운영 준비 완료. 경기 운영 화면을 여세요.':'운영 기록을 저장했습니다.')}catch(e){msg(e.message)}finally{busy=false}}
async function cancel(x){const reason=prompt('등록 취소 사유');if(!reason?.trim()||busy)return;busy=true;try{await api('/api/admin/events',{action:'cancel',id:x.id,reason});await refresh();msg('등록 취소 완료')}catch(e){msg(e.message)}finally{busy=false}}
$('authForm').onsubmit=async e=>{e.preventDefault();venue=$('venueInput').value.trim();pin=$('pinInput').value.trim();try{await refresh();sessionStorage.setItem('sh-official-admin:'+venue,pin);$('pinInput').value='';msg('')}catch(e){msg(e.message)}};
$('refresh').onclick=()=>refresh().catch(e=>msg(e.message));$('logout').onclick=()=>{sessionStorage.removeItem('sh-official-admin:'+venue);pin='';data=null;$('hub').hidden=true;$('login').hidden=false;$('logout').hidden=true;msg('')};
$('register').onsubmit=async e=>{e.preventDefault();if(busy||!selected)return;busy=true;try{const payload={program:selected,name:$('eventName').value.trim(),people:Number($('people').value),teams:Number($('teams').value),place:$('place').value.trim(),ready:$('ready').checked,official:true};const r=await api('/api/admin/events',payload);requested=r.item.id;$('register').reset();await refresh();msg('정식 행사 등록 완료. 운영 준비 열기를 눌러주세요.')}catch(e){msg(e.message)}finally{busy=false}};
$('venueInput').value=venue;
if(venue){pin=sessionStorage.getItem('sh-official-admin:'+venue)||sessionStorage.getItem('sh_admin_pin'+venue+':')||'';if(!pin){try{const r=JSON.parse(localStorage.getItem('sh_venue_remember')||'null');if(r?.code===venue)pin=r.token}catch{}}pin ||= localStorage.getItem('sh_master_remember')||'';if(pin)refresh().catch(e=>{msg(e.message);$('login').hidden=false})}
