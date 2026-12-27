/* V111. Procedural cinematic light flowing from a fantasy energy orb to a
   virtual holographic energy core only. No camera image processing or person targeting. */
'use strict';
(()=>{
  const root=document.querySelector('#pc109'),scene=document.querySelector('#pc109Scene');
  if(!root||!scene)return;
  const makeCanvas=(id)=>{const e=document.createElement('canvas');e.id=id;e.setAttribute('aria-hidden','true');scene.append(e);return e};
  const cvs=makeCanvas('pc109Fx111'),floor=makeCanvas('pc109Reflection111'),c=cvs.getContext('2d'),fc=floor.getContext('2d');if(!c||!fc)return;
  const clamp=(n,min=0,max=1)=>Math.min(max,Math.max(min,n)),lerp=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rgba=(col,a)=>'rgba('+col+','+clamp(a)+')';
  const palette=(kind,team)=>kind==='bomb'?{color:'255,164,60',mid:'255,213,117',hot:'255,249,211'}:team==='red'?{color:'255,57,95',mid:'255,148,168',hot:'255,248,249'}:{color:'36,166,255',mid:'135,230,255',hot:'240,255,255'};
  let animation=0,active=null,serial=0;
  function box(){
    const r=scene.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,1.8);
    if(r.width<1||r.height<1)return;
    for(const [el,ctx] of [[cvs,c],[floor,fc]]){
      const w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);
      if(el.width!==w||el.height!==h){el.width=w;el.height=h}
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,r.width,r.height);
    }
    return {x:r.left,y:r.top,w:r.width,h:r.height};
  }
  function points(r){
    const d=document.querySelector('#pc109Device img').getBoundingClientRect(),p=document.querySelector('.pc109AvatarPad').getBoundingClientRect(),core=document.querySelector('#pc113Core').getBoundingClientRect();
    const a=d.width?{x:clamp(d.left-r.x+d.width*.365,0,r.w),y:clamp(d.top-r.y+d.height*.347,0,r.h)}:{x:r.w*.8,y:r.h*.79};
    const ground=p.width?{x:p.left-r.x+p.width*.5,y:p.top-r.y+p.height*.52}:{x:r.w*.37,y:r.h*.58};
    // Follow only the DOM anchor on the rendered virtual avatar, not the camera.
    const b=core.width?{x:core.left-r.x+core.width*.5,y:core.top-r.y+core.height*.5}:{x:ground.x,y:ground.y-r.h*.14};
    return {a,b,ground};
  }

  function orb(ctx,x,y,r,col,a=1,hot=.95,flatten=1){
    if(r<.5||a<=0)return;
    ctx.save();ctx.translate(x,y);ctx.scale(1,flatten);
    const g=ctx.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,rgba(col.hot,a*hot));g.addColorStop(.12,rgba(col.hot,a*.84*hot));g.addColorStop(.3,rgba(col.mid,a*.49));g.addColorStop(.58,rgba(col.color,a*.21));g.addColorStop(1,rgba(col.color,0));
    ctx.fillStyle=g;ctx.fillRect(-r,-r,2*r,2*r);ctx.restore();
  }
  function stroke(ctx,pts,color,width,a){
    if(pts.length<2||a<=0)return;
    ctx.strokeStyle=rgba(color,a);ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i].x,pts[i].y);ctx.stroke();
  }
  function circle(ctx,p,rx,ry,rot,col,alpha,width=1.5){
    if(rx<=0||ry<=0)return;
    ctx.strokeStyle=rgba(col,alpha);ctx.lineWidth=width;ctx.beginPath();ctx.ellipse(p.x,p.y,rx,ry,rot,0,TAU);ctx.stroke()
  }
  function curve(a,b,t,bend=0){const dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1;
    return {x:lerp(a.x,b.x,t)-dy/L*Math.sin(Math.PI*t)*bend,y:lerp(a.y,b.y,t)+dx/L*Math.sin(Math.PI*t)*bend};
  }
  function ribbon(a,b,lo,hi,time,seed,amp,bend,twist=0){
    const dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1,n=Math.max(8,Math.ceil((hi-lo)*49)),out=[];
    for(let i=0;i<=n;i++){const p=lerp(lo,hi,i/n),v=curve(a,b,p,bend),fade=Math.sin(Math.PI*i/n);
      const wave=(Math.sin(p*45-time*12+seed)*.64+Math.sin(p*97-time*21+seed*2)*.3+Math.sin(p*173+time*32)*.15)*amp*fade+Math.sin(p*26-time*9+twist)*twist*.85*fade;
      out.push({x:v.x-dy/L*wave,y:v.y+dx/L*wave});
    }
    return out;
  }
  function lightFloor(p,r,col,a,flat=.21){orb(fc,p.x,p.y,r,col,a,.22,flat)}
  function pathReflection(a,b,col,t,alpha,bend,groundDelta){for(let i=0;i<18;i++){const u=i/17,p=curve(a,b,u,bend);lightFloor({x:p.x,y:p.y+lerp(43,groundDelta,u)},lerp(40,16,u),col,alpha*.42,.25)}}
  function charge(a,b,q,col,time){
    // Spiraling light made from material-like glowing fragments rather than a static ring.
    const R=lerp(54,20,q),N=reduced?14:43,ang=Math.atan2(b.y-a.y,b.x-a.x);
    orb(c,a.x,a.y,lerp(22,75,q),col,.38+q*.5,.85);lightFloor({x:a.x,y:a.y+38},65,col,q*.8,.25);
    for(let i=0;i<N;i++){let f=((i/N+time*.85)%1),theta=i*2.39996+time*3,r=R*(.33+.9*f);const p={x:a.x+Math.cos(theta)*r,y:a.y+Math.sin(theta)*r*.75};const v={x:p.x+Math.cos(theta)*5,y:p.y+Math.sin(theta)*4};stroke(c,[v,p],col.mid,1.25,.12+q*(1-f)*.79);orb(c,p.x,p.y,2.5+q*2,col,q*(1-f),.8)}
    for(let i=0;i<2;i++){const rad=R*(.62+i*.28);circle(c,a,rad,rad*.57,ang+i*.8,col.mid,.18+q*.42,1.4)}
  }
  function scatter(p,age,col,seed,range){
    if(age<0||age>1.3)return;
    for(let i=0;i<(reduced?14:55);i++){
      const d=i*2.399963+seed,speed=.3+(Math.sin(i*23.89+seed)*.5+.5)*.7,dist=range*speed*(1-Math.exp(-age*2.1)),x=p.x+Math.cos(d)*dist,y=p.y+Math.sin(d)*dist*.58-16*age+22*age*age,alpha=Math.pow(clamp(1-age/1.3),1.7);
      stroke(c,[{x:x-Math.cos(d)*Math.min(12,dist*.22),y:y-Math.sin(d)*Math.min(8,dist*.19)},{x,y}],i%3===0?col.hot:col.mid,lerp(.65,2,speed),alpha*.8);orb(c,x,y,3+speed*3,col,alpha*.7,.72)
    }
  }
  function landing(p,t,col,seed,blocked=false,ground=p){
    const q=clamp(t/1.1),a=1-q,range=Math.min(scene.clientWidth*.26,114);
    if(t<1.25){
      lightFloor(ground,32+q*range,col,a*.72,.20);
      for(let i=0;i<3;i++){
        const v=clamp((t-i*.1)/.9);
        if(v>0&&v<1){
          const radius=9+range*v,alpha=Math.pow(1-v,1.5)*.85;
          // The wave is projected around the glowing virtual core at chest height.
          circle(c,p,radius,radius*.91,0,col.mid,alpha,2.2);
          circle(fc,ground,radius*1.08,radius*.25,0,col.color,(1-v)*.24,5);
        }
      }
      orb(c,p.x,p.y,42+q*38,col,a*.82,.86);scatter(p,t,col,seed,range*.86);
    }
    if(blocked&&q<1){circle(c,p,35+q*15,45+q*17,0,col.mid,a*.93,2.6)}
  }
  function render(t,f,r,ab){
    const {a,b,ground}=ab,col=f.col,d=Math.hypot(b.x-a.x,b.y-a.y),time=t/1000;
    if(f.phase==='result'){
      landing(b,time,col,f.seed,f.result==='block',ground);return clamp(1-time/.8)*.32;
    }
    const q=clamp(time/.65);if(time<.65){charge(a,b,q,col,time);return q*.69}
    const travel=f.kind==='bomb'?1.0:.65,u=clamp((time-.65)/travel),v=1-Math.pow(1-u,1.3),after=time-.65-travel;
    const bend=f.kind==='bomb'?Math.min(65,d*.21):Math.min(21,d*.055);
    // perspective: broad at the foreground source, narrows to the distant holographic core
    if(f.kind==='freeze'){
      const tail=after<0?Math.max(0,v-.61):clamp((after-.85)/.92);
      const head=curve(a,b,v,bend),fade=after<.85?1:clamp(1-(after-.85)/.94);
      if(fade>.01&&v>tail){
        const axis=ribbon(a,b,tail,v,time,f.seed,Math.min(8,d*.038),bend);
        // continuous volumetric sheath; fine braided, phase-shifted electrical filaments.
        for(let i=1;i<axis.length;i++){
          const u=lerp(tail,v,i/(axis.length-1)),p=axis[i],radius=lerp(19,5.6,u);
          orb(c,p.x,p.y,radius*1.5,col,fade*.47,.3);
        }
        for(let j=0;j<4;j++){const filament=ribbon(a,b,tail,v,time,f.seed+j*2.1,lerp(9,3,j/3),bend,j*3.6);
          stroke(c,filament,col.color,5.3-j*.8,fade*.21);stroke(c,filament,col.mid,2.2-j*.35,fade*.76);stroke(c,filament,col.hot,.75,fade*.72)}
        stroke(c,axis,col.color,12,fade*.23);stroke(c,axis,col.mid,4.4,fade*.91);stroke(c,axis,col.hot,1.9,fade);
        if(!reduced){for(let j=0;j<7;j++){const f1=lerp(tail,v,((time*1.9+j*.14)%1));const f2=Math.min(v,f1+.065);const p1=curve(a,b,f1,bend),p2=curve(a,b,f2,bend+(j%2?1:-1)*lerp(35,8,f1));stroke(c,ribbon(p1,p2,0,1,time,f.seed+j,3,0),col.mid,1.2,fade*.78)}}
        for(let j=0;j<9;j++){const z=lerp(tail,v,(time*2.3+j*.109)%1),p=curve(a,b,z,bend);orb(c,p.x,p.y,lerp(12,4,z),col,fade*.89,.9)}
        orb(c,head.x,head.y,lerp(35,20,v),col,fade*.95,.98);orb(c,a.x,a.y,51,col,fade*.7,.75);pathReflection(a,head,col,time,fade*.56,bend,ground.y-b.y);
      }
    }else if(u<1){
      const head=curve(a,b,v,bend),rad=lerp(29,10,v);
      for(let i=22;i>=0;i--){const s=Math.max(0,v-i*.024),p=curve(a,b,s,bend);orb(c,p.x,p.y,lerp(32,8,s)*(1-i*.024),col,.55*(1-i/23),.2)}
      orb(c,head.x,head.y,rad*2.4,col,.92,.92);orb(c,head.x,head.y,rad,col,.98,1);
      for(let j=0;j<3;j++)circle(c,head,rad*(.8+j*.34),rad*(.4+j*.23),time*3+j*.9,col.mid,.69-j*.12,1.5);
      scatter(head,.14,col,f.seed,rad*1.32)
      lightFloor({x:head.x,y:head.y+lerp(36,ground.y-b.y,v)},rad*2.8,col,.75,.25)
    }
    if(after>=0)landing(b,after,col,f.seed,false,ground);
    return clamp(after<0?.7:Math.max(.28*(1-after/1.8),.65*Math.exp(-after*3)));
  }
  function tick(){
    animation=0;const f=active,r=box();if(!f||!r||root.hidden){stop();return}
    const t=performance.now()-f.start;if(t>f.duration){stop();return}
    const ab=points(r);c.globalCompositeOperation='lighter';fc.globalCompositeOperation='lighter';
    let ambient;
    if(f.phase==='launch'&&root.dataset.view==='defender'){const age=t/1000-(f.kind==='bomb'?1.65:1.30);if(age>=0)landing(ab.b,age,f.col,f.seed,false,ab.ground);ambient=age>=0?Math.max(0,.4*(1-age)):.12;}
    else ambient=render(t,f,r,ab);root.style.setProperty('--pc111Ambient',ambient.toFixed(3));
    animation=requestAnimationFrame(tick);
  }
  function soundFX(ctx,kind,phase){if(!ctx||ctx.state!=='running')return;
    try{
      const t=ctx.currentTime,d=phase==='result'?.6:kind==='bomb'?1.8:2.6,n=Math.floor(ctx.sampleRate*d),buf=ctx.createBuffer(1,n,ctx.sampleRate),data=buf.getChannelData(0);let low=0,mid=0;
      for(let i=0;i<n;i++){const x=i/ctx.sampleRate,w=Math.random()*2-1;low=.975*low+.025*w;mid=.65*mid+.35*w;const ch=phase==='result'?0:clamp(x/.65),launch=phase==='result'?0:.65,k=Math.max(0,x-launch),on=phase==='result'?Math.exp(-x*9):x<.65?ch*.27:Math.exp(-k*1.7)*.8;data[i]=(low*2.5+mid*.5+w*.06)*on*(.8+.2*Math.sin(x*142));}
      const s=ctx.createBufferSource(),gain=ctx.createGain(),comp=ctx.createBiquadFilter();s.buffer=buf;comp.type='lowpass';comp.frequency.value=kind==='bomb'?840:1700;gain.gain.value=.16;s.connect(comp).connect(gain).connect(ctx.destination);s.start(t)
    }catch{}
  }
  function stop(){serial++;if(animation)cancelAnimationFrame(animation);animation=0;active=null;root.classList.remove('pc111Active','pc111Charging','pc111Sending');root.style.setProperty('--pc111Ambient','0');c.clearRect(0,0,cvs.width,cvs.height);fc.clearRect(0,0,floor.width,floor.height)}
  function play(kind,phase,team,result,ctx,enabled){
    stop();if(root.hidden)return;const n=serial,col=result==='block'?palette('freeze','blue'):palette(kind,team);
    active={kind,phase,col,result,seed:Math.random()*10,start:performance.now(),duration:phase==='result'?1300:kind==='bomb'?3000:3120};
    root.style.setProperty('--pc111RoomTint',col.color);root.classList.add('pc111Active');
    if(phase==='launch'){root.classList.add('pc111Charging');setTimeout(()=>{if(n===serial){root.classList.remove('pc111Charging');root.classList.add('pc111Sending')}},650)}
    if(enabled)soundFX(ctx,kind,phase);animation=requestAnimationFrame(tick);
  }
  window.PC110FX={play,stop};
})();
