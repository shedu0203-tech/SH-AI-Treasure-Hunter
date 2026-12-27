/* A screen-space light effect between the virtual energy controller and the
   virtual avatar's AR pedestal. No camera pixels are read or tracked. */
'use strict';
(() => {
  const root=document.getElementById('pc109'),scene=document.getElementById('pc109Scene');
  if(!root||!scene)return;
  const canvas=document.createElement('canvas');canvas.id='pc109Fx110';canvas.setAttribute('aria-hidden','true');scene.appendChild(canvas);
  const c=canvas.getContext('2d');if(!c)return;
  let loop=0,epoch=0;const effects=[];
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>1-Math.pow(1-t,3);
  function resize(){const r=scene.getBoundingClientRect(),scale=Math.min(devicePixelRatio||1,2);if(r.width<1||r.height<1)return null;const w=Math.round(r.width*scale),h=Math.round(r.height*scale);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}c.setTransform(scale,0,0,scale,0,0);return {x:r.left,y:r.top,w:r.width,h:r.height}}
  function endpoints(box){
    const img=document.querySelector('#pc109Device img'),pad=document.querySelector('#pc109Avatar .pc109AvatarPad');
    let a=img?.getBoundingClientRect(),b=pad?.getBoundingClientRect();
    return {a:a&&a.width?{x:clamp(a.left-box.x+.365*a.width,0,box.w),y:clamp(a.top-box.y+.35*a.height,0,box.h)}:{x:box.w*.78,y:box.h*.82},
      b:b&&b.width?{x:clamp(b.left-box.x+b.width/2,12,box.w-12),y:clamp(b.top-box.y+b.height/2,18,box.h-22)}:{x:box.w*.47,y:box.h*.38}};
  }
  function line(points,color,width,alpha=1,blur=0){
    if(points.length<2)return;c.globalAlpha=clamp(alpha,0,1);c.strokeStyle=color;c.lineWidth=width;c.shadowColor=color;c.shadowBlur=blur;c.lineCap='round';c.lineJoin='round';c.beginPath();c.moveTo(points[0].x,points[0].y);for(let i=1;i<points.length;i++)c.lineTo(points[i].x,points[i].y);c.stroke();c.shadowBlur=0;c.globalAlpha=1;
  }
  function glow(x,y,r,color,alpha){if(r<=0)return;const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,255,255,'+alpha+')');g.addColorStop(.22,color);g.addColorStop(1,'transparent');c.globalAlpha=alpha;c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.globalAlpha=1}
  function point(a,b,t,bend=0){const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;return{x:mix(a.x,b.x,t)-dy/d*Math.sin(t*Math.PI)*bend,y:mix(a.y,b.y,t)+dx/d*Math.sin(t*Math.PI)*bend}}
  function noisy(a,b,from,to,seed,clock,amp,bend=0){
    let pts=[],count=Math.max(7,Math.ceil(26*(to-from))),dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
    for(let i=0;i<=count;i++){const t=mix(from,to,i/count),p=point(a,b,t,bend),j=i===0||i===count?0:(Math.sin(seed+i*7.37+clock*31)*.53+Math.sin(seed*2+i*2.33-clock*18)*.47)*amp*Math.sin(i/count*Math.PI);pts.push({x:p.x-dy/d*j,y:p.y+dx/d*j})}return pts
  }
  function ring(p,r,alpha,color,flat=.48){c.globalAlpha=clamp(alpha,0,1);c.strokeStyle=color;c.lineWidth=2.5;c.shadowColor=color;c.shadowBlur=13;c.beginPath();c.ellipse(p.x,p.y,r,r*flat,0,0,Math.PI*2);c.stroke();c.shadowBlur=0;c.globalAlpha=1}
  function spark(p,age,color,seed,count=22,range=60){
    for(let i=0;i<count;i++){const theta=seed+i*2.39996,d=(.22+((i*17)%13)/13*.78)*age*range;const x=p.x+Math.cos(theta)*d,y=p.y+Math.sin(theta)*d*.72;const tail={x:x-Math.cos(theta)*Math.max(1,8*(1-age)),y:y-Math.sin(theta)*Math.max(1,8*(1-age))};line([tail,{x,y}],i%4===0?'#fff':color,1.4,Math.pow(1-age,1.2),5)}
  }
  const palette=(kind,team)=>kind==='bomb'?{core:'#fff4bc',hi:'#ffdd6b',glow:'#ff943f'}:team==='red'?{core:'#fff7f5',hi:'#ff9eae',glow:'#ff385b'}:{core:'#fff',hi:'#a7edff',glow:'#33c8ff'};
  function beam(f,box,t,ab){
    const {a,b}=ab,{core,hi,glow:color}=f.col,clock=t/1000,distance=Math.hypot(b.x-a.x,b.y-a.y);
    // Charge glow before a visible pulse travels all the way to the pedestal.
    if(t<285){const q=clamp(t/285,0,1);glow(a.x,a.y,17+q*12,color,.7*q);for(let i=0;i<3;i++)ring(a,25-i*6+(1-q)*16,.7*q,hi,.68);return}
    const flight=f.kind==='bomb'?900:440,p=clamp((t-285)/flight,0,1),land=285+flight;
    if(p>=1)root.classList.add('pc110BeamLive');
    if(f.kind==='freeze'){
      const fade=t<land+1430?1:clamp(1-(t-land-1430)/420,0,1),end=ease(p),trail=p<1?Math.max(0,end-.75):0,amp=clamp(distance*.056,7,23);
      if(fade>0){const pts=noisy(a,b,trail,end,f.seed,clock,amp,6);line(pts,color,25,fade*.28,28);line(pts,color,12,fade*.78,22);line(pts,hi,6,fade,11);line(pts,core,3.1,fade,4);
      if(!reduced){for(let i=0;i<7;i++){let s=clamp(end*(.1+i*.13),0,1),e=clamp(s+.13+Math.sin(clock*7+i)*.05,0,end);if(e>s){let branchA=point(a,b,s,6),branchB=point(a,b,e,(i%2?1:-1)*(25+i*5));line(noisy(branchA,branchB,0,1,f.seed+i*4,clock,amp*.43),hi,2.2,fade*.8,11)}}}
      const head=point(a,b,end,6);glow(head.x,head.y,24,color,fade*.92);glow(a.x,a.y,27,color,fade*.75);
      for(let i=0;i<5;i++){let u=((clock*2.9+i*.2)%1)*end,pp=point(a,b,u,6);glow(pp.x,pp.y,6,hi,fade*.68)}}
    }else{
      const bend=clamp(distance*.23,36,80),v=ease(p),head=point(a,b,v,bend);
      if(p<1){for(let i=0;i<17;i++){const u=clamp(v-i*.018,0,1),o=point(a,b,u,bend);glow(o.x,o.y,17-i*.63,color,.82*(1-i/18));}glow(head.x,head.y,36,color,.8);glow(head.x,head.y,12,core,1);ring(head,19,.85,hi,.82);ring(head,26,.6,color,.72)}
      else if(t-land<200){line(noisy(a,b,.65,1,f.seed,clock,5,bend),hi,3,.3,10)}
    }
    if(t>=land){
      const impact=clamp((t-land)/760,0,1),r=12+impact*clamp(distance*.37,54,115);if(impact<1){glow(b.x,b.y,20+(1-impact)*26,color,.8*(1-impact));ring(b,r,.95*(1-impact),hi,.45);ring(b,r*.72,.7*(1-impact),color,.64);spark(b,impact,hi,f.seed,reduced?9:30,Math.min(85,distance*.4))}
    }
  }
  function result(f,box,t,ab){
    let p=ab.b,k=clamp(t/840,0,1),color=f.result==='block'?'#62eaff':f.col.hi;
    const max=clamp(box.w*.17,40,91);if(k<1){ring(p,10+k*max,.95*(1-k),color,.48);ring(p,9+k*max*.63,.8*(1-k),color,.76);glow(p.x,p.y,24,color,.6*(1-k));spark(p,k,color,f.seed,reduced?9:28,max)}
  }
  function frame(){
    loop=0;const box=resize();if(!box||root.hidden){effects.length=0;return}
    c.clearRect(0,0,box.w,box.h);c.save();c.globalCompositeOperation='lighter';let time=performance.now(),ab=endpoints(box);
    for(let i=effects.length-1;i>=0;i--){const f=effects[i],t=time-f.start;if(t>f.duration){effects.splice(i,1);continue}if(f.phase==='launch'&&root.dataset.view==='attacker')beam(f,box,t,ab);else if(f.phase==='result')result(f,box,t,ab)}
    c.restore();if(effects.length)loop=requestAnimationFrame(frame);else root.classList.remove('pc110BeamLive')
  }
  function ensure(){if(!loop)loop=requestAnimationFrame(frame)}
  function sound110(audioContext,kind,phase){
    if(!audioContext||audioContext.state!=='running')return;
    try{
      // A low-volume original synthesized electrical crackle, not a music track.
      const t=audioContext.currentTime,dt=phase==='result'?.24:kind==='bomb'?.95:1.52,n=Math.max(1,Math.floor(audioContext.sampleRate*dt)),buffer=audioContext.createBuffer(1,n,audioContext.sampleRate),data=buffer.getChannelData(0);
      let prev=0;for(let i=0;i<n;i++){const x=i/n,env=Math.min(1,x*15)*Math.pow(1-x,1.45),white=Math.random()*2-1;prev=.65*prev+.35*white;data[i]=(white*.6+prev*.4)*env}
      const source=audioContext.createBufferSource(),filter=audioContext.createBiquadFilter(),gain=audioContext.createGain();source.buffer=buffer;filter.type='bandpass';filter.frequency.setValueAtTime(kind==='bomb'?300:950,t);filter.frequency.exponentialRampToValueAtTime(kind==='bomb'?105:210,t+dt);filter.Q.value=.8;gain.gain.value=phase==='result'?.065:.105;source.connect(filter).connect(gain).connect(audioContext.destination);source.start(t)
    }catch{}
  }
  function play(kind,phase,team,resultName,ctx,soundEnabled){
    if(root.hidden)return;const thisEpoch=++epoch,fx={phase,kind,team,result:resultName,col:palette(kind,team),seed:Math.random()*20,start:performance.now(),duration:phase==='launch'?(kind==='bomb'?2050:2680):850};if(phase==='launch'){effects.splice(0,effects.length);root.classList.remove('pc110Charging','pc110Release','pc110BeamLive');void root.offsetWidth;root.classList.add('pc110Charging');setTimeout(()=>{if(thisEpoch===epoch&&!root.hidden){root.classList.remove('pc110Charging');root.classList.add('pc110Release');setTimeout(()=>root.classList.remove('pc110Release'),850)}},250)}
    effects.push(fx);ensure();if(soundEnabled)sound110(ctx,kind,phase);
  }
  function stop(){epoch++;effects.splice(0,effects.length);if(loop){cancelAnimationFrame(loop);loop=0}c.clearRect(0,0,canvas.width,canvas.height);root.classList.remove('pc110Charging','pc110Release','pc110BeamLive')}
  window.PC110FX={play,stop};
})();
