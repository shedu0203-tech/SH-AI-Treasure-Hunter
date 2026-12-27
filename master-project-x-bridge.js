'use strict';
(() => {
  const q=new URLSearchParams(location.search),venue=q.get('venue'),id=q.get('eventId');
  if(q.get('officialMaster')!=='1'||q.has('join')||!venue||!id)return;
  const $=x=>document.getElementById(x),start=$('start'),classes=$('classes'),note=document.createElement('p');
  if(!start||!classes)return;
  note.setAttribute('role','status');note.textContent='마스터앱 행사 정보 확인 중…';classes.before(note);start.disabled=true;
  (async()=>{
    try{
      const r=await fetch('/api/admin/events',{cache:'no-store',headers:{'x-venue':venue,'x-admin-pin':localStorage.getItem('sh_master_remember')||''}});
      const d=await r.json();if(!r.ok)throw Error(d.error||'마스터 인증 확인');
      const p=d.items.find(x=>x.id===id&&x.program==='project'&&x.status==='running'&&x.official);
      if(!p)throw Error('마스터앱에서 정식 행사 운영 준비를 먼저 시작하세요.');
      $('event').value=p.name;$('count').value=p.teams;$('count').dispatchEvent(new Event('change',{bubbles:true}));
      const counts=[...classes.querySelectorAll('input[type=number]')];
      if(counts.length!==p.teams)throw Error('참가 반 설정을 확인하세요.');
      const names=[...classes.querySelectorAll('input:not([type=number])')];
      names.forEach((n,i)=>{n.value=(i+1)+'반';n.dispatchEvent(new Event('input',{bubbles:true}))});
      counts.forEach((n,i)=>{n.value=Math.floor(p.people/p.teams)+(i<p.people%p.teams?1:0);n.dispatchEvent(new Event('input',{bubbles:true}))});
      note.textContent='마스터앱 등록 행사 · '+p.people+'명 · '+p.teams+'개 반. 반별 실제 인원을 확인하세요.';
      start.disabled=false;
    }catch(e){note.textContent=e.message+' · 마스터앱에서 다시 열어주세요.'}
  })();
})();
