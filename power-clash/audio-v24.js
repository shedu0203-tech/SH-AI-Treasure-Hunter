// Original dynamic electronic soundtrack and game cues — local Web Audio synthesis.
window.CrewAudio=(()=>{
 let ctx=null,master=null,music=null,noise=null,timer=0,next=0,step=0,combat=()=>false,volume=.8,level=.5,duckUntil=0,duckTimer=0;
 function boot(ac){if(!ac)return false;if(ctx!==ac){ctx=ac;master=ctx.createGain();master.gain.value=volume;master.connect(ctx.destination);music=ctx.createGain();music.gain.value=.48;music.connect(master);noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.4),ctx.sampleRate);const data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1}return ctx.state==='running'}
 function tone(hz,at,len,amp,type='triangle',end=hz,out=master,filter=0){if(!ctx||!out)return;let o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(Math.max(20,hz),at);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),at+len);g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(Math.max(.0002,amp),at+.012);g.gain.exponentialRampToValueAtTime(.0001,at+len);o.connect(g);if(filter){let f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=filter;g.connect(f);f.connect(out)}else g.connect(out);o.start(at);o.stop(at+len+.02)}
 function hiss(at,len,amp,hz=4500,out=master,down=hz){if(!ctx)return;let o=ctx.createBufferSource(),g=ctx.createGain(),f=ctx.createBiquadFilter();o.buffer=noise;f.type='bandpass';f.Q.value=.85;f.frequency.setValueAtTime(hz,at);f.frequency.exponentialRampToValueAtTime(Math.max(80,down),at+len);g.gain.setValueAtTime(Math.max(.0002,amp),at);g.gain.exponentialRampToValueAtTime(.0001,at+len);o.connect(f);f.connect(g);g.connect(out);o.start(at);o.stop(at+len)}
 const hz=n=>440*2**((n-69)/12),roots=[40,40,36,38],arp=[0,7,12,15,12,7,19,15],mel=[76,79,83,81,76,74,71,74,72,76,79,84,77,74,81,79];
 function beat(at,i){let bar=Math.floor(i/16)%4,k=i%16,root=roots[bar],urgent=combat();if(k%4===0){tone(110,at,.25,.23,'sine',39,music);tone(54,at,.12,.085,'triangle',36,music)}if(k===4||k===12){hiss(at,.16,.15,2100,music,500);tone(180,at,.12,.045,'triangle',90,music)}if(k%2===0||urgent)hiss(at,.055,k%4===2?.06:.026,8200,music,6100);if([0,3,6,8,10,14].includes(k))tone(hz(root+(k===14?12:0)),at,.15,.105,'sawtooth',hz(root),music,440);if(k%2===0)tone(hz(root+24+arp[(k/2+bar)%8]),at,.23,.047,'triangle',hz(root+24+arp[(k/2+bar)%8]),music);if(k%4===0){let n=mel[(i/4)%mel.length];tone(hz(n),at,.36,.035,'triangle',hz(n),music);tone(hz(n),at+.11,.32,.014,'sine',hz(n),music)}if(k===0){for(const n of [root+12,root+19,root+24])tone(hz(n),at,1.45,.024,'triangle',hz(n),music)}}
 function start(ac,isUrgent){stop();if(!boot(ac))return;combat=isUrgent||(()=>false);music.gain.setTargetAtTime(level,ctx.currentTime,.12);next=ctx.currentTime+.04;step=0;function pump(){if(ctx.state!=='running')return;if(next<ctx.currentTime-.1)next=ctx.currentTime+.04;while(next<ctx.currentTime+.15){beat(next,step++);next+=60/(combat()?146:132)/4}}pump();timer=setInterval(pump,45)}
 function stop(){clearInterval(timer);clearTimeout(duckTimer);duckUntil=0;timer=0;if(music&&ctx){music.gain.cancelScheduledValues(ctx.currentTime);music.gain.setTargetAtTime(.0001,ctx.currentTime,.04)}}
 function sfx(ac,kind){if(!boot(ac))return;let t=ctx.currentTime+.01;const seq=(notes,spacing=.07,amp=.1,type='triangle')=>notes.forEach((n,i)=>tone(hz(n),t+i*spacing,.24,amp,type,hz(n)));
 switch(kind){
 case 'scan':tone(420,t,.11,.055,'sine',690);break;
 case 'discover':hiss(t,.28,.07,900,master,7000);seq([67,74,79,86],.06,.09);break;
 case 'collect':case 'charge':seq([60,67,72,79,84],.07,.12);tone(130,t,.4,.12,'sine',610);break;
 case 'grab':tone(280,t,.19,.09,'triangle',950);hiss(t,.1,.035,2000,master,6000);break;
 case 'freeze':hiss(t,.4,.15,5500,master,250);tone(900,t,.31,.13,'sawtooth',115,master,2200);tone(85,t+.1,.28,.1,'sine',43);break;
 case 'shield':tone(220,t,.34,.14,'triangle',880);seq([67,74,82],.046,.11);hiss(t,.24,.07,3400,master,5700);break;
 case 'warning':for(let i=0;i<3;i++)tone(280,t+.16*i,.135,.12,'square',370,master,850);break;
 case 'open':case 'start':seq([48,55,60,67,72],.075,.08);tone(72,t,.46,.1,'sine',43);break;
 case 'close':tone(360,t,.33,.12,'triangle',90);hiss(t,.25,.055,2600,master,420);break;
 case 'victory':seq([60,64,67,72,76,79,84],.105,.13);break;
 case 'click':tone(670,t,.07,.035,'triangle',430);break;
 case 'attack':tone(180,t,.25,.1,'sawtooth',650,master,1100);hiss(t,.24,.09,1700,master,6500);break;
 default:seq([69,76],.06,.06);
 }}
 function setMusicLevel(v){level=Math.max(.1,Math.min(.8,v));if(music&&ctx&&timer&&Date.now()>=duckUntil){music.gain.cancelScheduledValues(ctx.currentTime);music.gain.setTargetAtTime(level,ctx.currentTime,.25)}}
 function duck(ms){if(!music||!ctx||!timer)return;duckUntil=Date.now()+ms;music.gain.cancelScheduledValues(ctx.currentTime);music.gain.setTargetAtTime(level*.34,ctx.currentTime,.07);clearTimeout(duckTimer);duckTimer=setTimeout(()=>{if(music&&ctx&&timer){duckUntil=0;music.gain.setTargetAtTime(level,ctx.currentTime,.22)}},ms)}
 return {start,stop,sfx,setMusicLevel,duck,setMuted(mute){if(master&&ctx)master.gain.setTargetAtTime(mute?.0001:volume,ctx.currentTime,.04)}};
})();
