'use strict';
// Match incoming engine reports to the decoded player without sending samples
// or extra requests. All timestamps use the rack's monotonic clock.
function meterTimeline(){
 const engine=[],heard=[];
 const seedMs=2800,rangeMs=8000,stepMs=40;
 let route='',session=null,delay=seedMs,estimate=null,candidate=null,agreements=0,nextFit=0,lastFit=0;
 function reset(){
   engine.length=heard.length=0;
   session=candidate=estimate=null;
   route='';delay=seedMs;agreements=nextFit=lastFit=0;
 }
 function feature(d){
   if(!d.fft){
     // Sillon publishes linked block peaks instead of a spectrum.
     const pair=d.readings?d.readings.slice(10,12):d.peaks;
     return pair.map(v=>20*Math.log10(Math.max(.0001,v)));
   }
   const bands=[];
   for(let i=18;i<90;i+=6){
     let sum=0;
     for(let j=i;j<i+6;j++)sum+=Math.max(-90,d.fft[j]);
     bands.push(sum/6);
   }
   return bands;
 }
 function report(kind,d,source,now){
   if(!d || !source)return;
   if(route!==kind || session!==source || (engine.length && now-engine.at(-1).time>1800)){
     reset();route=kind;session=source;
   }
   if(engine.at(-1)?.frame===d.frame)return;
   const values=kind==='deep'?{compGr:d.compGr,gr:d.gr,m:d.m,s:d.s}:
     {readings:d.readings,gr:d.gr};
   engine.push({time:now,frame:d.frame,features:feature(d),values});
   while(engine.length>180 || now-engine[0].time>(kind==='sillon'?30000:20000))engine.shift();
 }
 // Pearson correlation across time, removing each band's mean separately.
 // Ignore low-contrast or periodic matches rather than chasing a beat.
 function compare(ref){
   const n=ref.length,bands=ref[0].features.length;
   const mean=new Float64Array(bands),sums=new Float64Array(bands);
   for(const p of ref)for(let k=0;k<bands;k++)mean[k]+=p.features[k]/n;
   let xx=0;
   for(const p of ref)for(let k=0;k<bands;k++)xx+=(p.features[k]-mean[k])**2;
   if(xx<1.5*bands*n)return null;
   // For Sillon, two different beats may have very similar envelopes.
   // Also require consistent peak differences, allowing a fixed codec bias.
   const differences=new Float64Array(n*bands);
   const scores=[];
   let best=-1,lag=0;
   for(let offset=0;offset<=rangeMs;offset+=stepMs){
     let index=0,xy=0,yy=0,used=0,valid=true;
     sums.fill(0);
     for(const p of ref){
       const at=p.time+offset;
       while(index+1<heard.length && heard[index].time+heard[index+1].time<2*at)index++;
       const q=heard[index];
       if(Math.abs(q.time-at)>160){valid=false;break}
       for(let k=0;k<bands;k++){
         const v=q.features[k];
         if(bands===2)differences[used++]=v-p.features[k];
         sums[k]+=v;yy+=v*v;xy+=(p.features[k]-mean[k])*v;
       }
     }
     for(const v of sums)yy-=v*v/n;
     let score=valid && yy>bands*n?xy/Math.sqrt(xx*yy):-1;
     if(used===differences.length && score>0){
       differences.sort();
       const bias=differences[used/2];
       let agreement=0;
       for(const diff of differences)agreement+=1/(1+((diff-bias)/3)**2);
       score=.55*score+.45*(2*agreement/used-1);
     }
     scores.push(score);
     if(score>best){best=score;lag=offset}
   }
   let rival=-1;
   scores.forEach((v,i)=>{if(Math.abs(i*stepMs-lag)>240)rival=Math.max(rival,v)});
   return {lag,best,margin:best-rival,scores};
 }
 function fit(now){
   if(heard.length<20 || engine.length<12)return;
   const sillon=route==='sillon',span=sillon?28000:18000;
   const ref=engine.filter(p=>p.time>=now-span && p.time<=now-rangeMs && p.time>=heard[0].time);
   if(ref.length<(sillon?22:12) || ref.at(-1).time-ref[0].time<(sillon?8400:4000))return;
   const reject=()=>{candidate=null;agreements=0};
   const result=compare(ref);
   if(!result)return reject();
   let {lag,best,margin}=result;
   let strong=best>=.55 && margin>=.08;
   if(sillon){
     // Consecutive rolling fits share most of their samples. For large
     // changes require independent evidence on two disjoint stretches.
     // Use the recent part to reacquire after a real player buffer change.
     const recent=ref.filter(p=>p.time>=now-rangeMs-12800);
     const split=Math.floor(recent.length/2);
     if(split<10)return reject();
     const first=compare(recent.slice(0,split)),second=compare(recent.slice(split));
     if(!first || !second)return reject();
     const anchor=estimate??seedMs;
     const decisive=part=>part.best>=.73 && part.margin>=.08;
     const jump=decisive(first) && decisive(second) && Math.abs(first.lag-second.lag)<=80
       && Math.abs((first.lag+second.lag)/2-anchor)>240;
     if(jump){
       lag=(first.lag+second.lag)/2;
       strong=Math.min(first.best,second.best)>=.86;
       if(!strong && Math.min(first.margin,second.margin)<.12)return reject();
     }else{
       // A repeated beat is not enough to leave the last confirmed delay.
       // The full history must distinguish the winning beat from its rivals.
       if(Math.abs(lag-anchor)>240 || best<.56 || margin<.045)return reject();
       const agrees=part=>{
         const i=lag/stepMs;
         const local=Math.max(...part.scores.slice(Math.max(0,i-2),i+3));
         return local>=.38 && local>=part.best-.14;
       };
       if(!agrees(first) || !agrees(second))return reject();
       strong=best>=.68 && margin>=.08;
     }
   }
   // A recurring accent can leave a close runner-up. Only accept that case
   // after four consecutive estimates agree and the match itself is strong.
   if(!sillon && !strong && !(best>=.85 && margin>=.04))return reject();
   if(candidate===null || Math.abs(candidate-lag)>120){
     candidate=lag;agreements=1;return;
   }
   candidate=(lag+candidate)/2;
   if(++agreements>=(strong?2:4)){estimate=candidate;lastFit=now}
 }
 function read(kind,d,now){
   if(route!==kind || !engine.length)return null;
   if(now-engine.at(-1).time>1800){reset();return null}
   if(!heard.length || now-heard.at(-1).time>=23){
     heard.push({time:now,features:feature(kind==='deep'?d:{peaks:d.peaks})});
     while(heard.length>1300 || now-heard[0].time>(kind==='sillon'?30000:20000))heard.shift();
   }
   if(now>=nextFit){nextFit=now+1200;fit(now)}
   // Slew modest changes. Reacquire after a large buffer jump.
   if(estimate!==null)delay+=Math.abs(estimate-delay)>350?estimate-delay:Math.max(-12,Math.min(12,estimate-delay));
   const at=now-delay;
   let p=engine.at(-1);
   for(let i=engine.length-2;i>=0 && engine[i].time+p.time>=2*at;i--)p=engine[i];
   const aligned=at>=engine[0].time-30 && Math.abs(p.time-at)<600;
   const matched=estimate!==null && now-lastFit<15000;
   return {values:aligned?p.values:null,delay,matched,held:kind==='sillon' && estimate!==null && !matched};
 }
 return {report,read,reset};
}
const playbackSync=meterTimeline();
document.addEventListener('rdu-reduction',e=>{
 if(e.target!==$('deepFrame') || document.hidden || !e.detail)return;
 const {frame,session}=e.detail;
 playbackSync.report('deep',frame,session,performance.now());
});
document.addEventListener('visibilitychange',()=>playbackSync.reset());

// Observe the decoded stereo return on a separate branch, before the monitor gain.
function stereoMeter(context,source){
 const splitter=context.createChannelSplitter(2);
 source.connect(splitter);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const windowSize=2**Math.ceil(Math.log2(context.sampleRate*.04));
 const fftSize=Math.max(4096,windowSize);
 const channels=Array.from(document.querySelectorAll('.stereo .channel'),(row,i)=>{
   const analyser=context.createAnalyser();
   // Cover at least 40 ms even when the device runs at 96 or 192 kHz.
   analyser.fftSize=fftSize;
   analyser.smoothingTimeConstant=.32;
   splitter.connect(analyser,i);
   return {analyser,samples:new Float32Array(fftSize),bins:new Float32Array(fftSize/2),bar:row.querySelector('i'),
     peak:row.querySelector('span'),level:0,held:0,until:0};
 });
 // Send only the 96 bands, density grid and correlation to the same-origin
 // editor. The decoded samples never leave this meter or feed another player.
 const edges=Uint16Array.from({length:97},(_,i)=>
   Math.min(fftSize/2,Math.max(1,Math.round(20*1000**(i/96)*fftSize/context.sampleRate))));
 const density=new Uint16Array(41*41);
 const frame={peaks:[0,0],sync:null,fft:new Float32Array(96),scope:new Uint8Array(41*41),corr:null,rate:context.sampleRate,fftSize};
 let receiver=null,sillonPanel=null;
 function releasePlots(){
   if(receiver)receiver.dispatchEvent(new CustomEvent('rdu-monitor',{detail:null}));
   receiver=null;
   if(sillonPanel)sillonPanel.playback(null);
   sillonPanel=null;
   frame.sync=null;
 }
 function plots(){
   const now=performance.now();
   if(data?.running && data.selected==='sillon' && id==='sillon' && panel?.playback){
     if(sillonPanel!==panel)releasePlots();
     sillonPanel=panel;
     frame.sync=playbackSync.read('sillon',frame,now);
     panel.playback(frame);
     return;
   }
   const doc=data?.running && data.selected==='deep' && id==='deep'
     ?$('deepFrame')?.contentDocument:null;
   if(sillonPanel || receiver!==doc)releasePlots();
   if(!doc || doc.body?.dataset.deep!=='active')return;
   receiver=doc;
   const [l,r]=channels;
   l.analyser.getFloatFrequencyData(l.bins);
   r.analyser.getFloatFrequencyData(r.bins);
   for(let i=0;i<96;i++){
     let peak=-120;
     const end=Math.min(l.bins.length,Math.max(edges[i]+1,edges[i+1]));
     for(let j=edges[i];j<end;j++)peak=Math.max(peak,l.bins[j],r.bins[j]);
     frame.fft[i]=peak;
   }
   let left=0,right=0,cross=0,peak=.03;
   const from=fftSize-windowSize;
   for(let i=from;i<fftSize;i++){
     const a=l.samples[i],b=r.samples[i];
     left+=a*a;right+=b*b;cross+=a*b;
     peak=Math.max(peak,Math.abs(a),Math.abs(b));
   }
   frame.silent=left+right<1e-10;
   const power=Math.sqrt(left*right);
   frame.corr=power>1e-10?Math.max(-1,Math.min(1,cross/power)):null;
   density.fill(0);
   const scale=9.5/peak;
   for(let i=from;i<fftSize;i++){
     const a=l.samples[i],b=r.samples[i];
     const x=20+Math.round(scale*(a-b)),y=20-Math.round(scale*(a+b));
     density[41*y+x]++;
   }
   for(let j=0;j<density.length;j++)frame.scope[j]=density[j]?Math.min(15,2*Math.log2(1+density[j])):0;
   frame.sync=playbackSync.read('deep',frame,now);
   doc.dispatchEvent(new CustomEvent('rdu-monitor',{detail:frame}));
 }
 // Mean rectified amplitude of a sine whose sample peak is -18 dBFS.
 const reference=2/Math.PI*10**(-18/20);
 let last=0,next=0,rms=-120;
 function clear(){
   releasePlots();
   playbackSync.reset();
   last=next=0;rms=-120;
   for(const c of channels){
     c.level=c.held=c.until=0;
     c.bar.style.removeProperty('--empty');
     c.peak.textContent='—';
     c.peak.classList.remove('over');
   }
 }
 function showPeak(c){
   const text=c.held<1e-5?'−∞':decimal((20*Math.log10(c.held)).toFixed(1));
   if(c.peak.textContent!==text)c.peak.textContent=text;
 }
 function translatePeaks(){
   for(const c of channels)if(c.until)showPeak(c);
 }
 function paint(now){
   if(document.hidden || now+.5<next)return;
   const period=reduced.matches?250:1000/60;
   next=next+period>now?next+period:now+period;
   // Approximate VU ballistics, reaching 99% of a step in 300 ms.
   const k=1-Math.exp(-Math.log(100)*(last?now-last:30)/300);
   last=now;
   let power=0,index=0;
   for(const c of channels){
     const x=c.samples;
     c.analyser.getFloatTimeDomainData(x);
     let sum=0,peak=0;
     for(let i=x.length-windowSize;i<x.length;i++){
       const a=Math.abs(x[i]);
       sum+=a;power+=a*a;peak=Math.max(peak,a);
     }
     frame.peaks[index++]=peak;
     c.level+=k*(sum/windowSize-c.level);
     const vu=20*Math.log10(c.level/reference);
     c.bar.style.setProperty('--empty',Math.min(100,Math.max(0,(12-vu)*100/42))+'%');
     if(peak>=c.held || now>=c.until){
       c.held=peak;c.until=now+1000;
       showPeak(c);
       c.peak.classList.toggle('over',peak>=1);
     }
   }
   rms=10*Math.log10(Math.max(1e-12,power/(2*windowSize)));
   plots();
 }
 return {clear,paint,translatePeaks,releasePlots,level:()=>rms,sync:()=>frame.sync};
}

// A single user-initiated stream. The selected editor never supplies audio.
function privateMonitor(){
 const audio=$('audio'),button=$('listen'),silent=$('vuOnly'),msg=$('sound'),volume=$('volume');
 let context,meter,gain,timer,animation,attempt=0,wanted=false,muted=false,swapping=false;
 let message=()=>T('À l’arrêt','Stopped');
 function report(label){
   message=label;
   msg.textContent=label();
 }
 const update=()=>{
   button.textContent=wanted && !muted?T('■ Arrêt','■ Stop'):T('▶ Lecture','▶ Play');
   silent.textContent=wanted && muted?T('■ Arrêt','■ Stop'):T('VU seuls','Meters only');
   silent.setAttribute('aria-pressed',String(wanted && muted));
   silent.title=wanted && muted?T('Arrêter les mesures','Stop metering'):T('Mesurer le flux privé sans l’entendre','Monitor the private stream without playing sound');
   volume.disabled=wanted && muted;
   button.disabled=(!wanted || muted) && (!data?.running || swapping);
   silent.disabled=(!wanted || !muted) && (!data?.running || swapping);
 };
 function disconnect(){
   ++attempt;clearInterval(timer);cancelAnimationFrame(animation);meter?.clear();
   audio.pause();audio.removeAttribute('src');audio.load();
 }
 function stop(text=()=>T('À l’arrêt','Stopped')){
   wanted=false;disconnect();report(text);update();
 }
 function setVolume(){
   if(!gain)return;
   const now=context.currentTime;
   gain.gain.cancelScheduledValues(now);
   if(muted)gain.gain.setValueAtTime(0,now);
   else gain.gain.setTargetAtTime(Number(volume.value)/100,now,.015);
 }
 function play(){
   if(!data?.running || swapping)return;
   wanted=true;update();report(()=>T('Connexion…','Connecting…'));
   const current=++attempt;
   const failed=()=>{if(current===attempt)stop(()=>T('Écoute indisponible · Réessayer','Monitor unavailable · Try again'))};
   try{
     if(!context){
       context=new AudioContext();
       const source=context.createMediaElementSource(audio);
       gain=context.createGain();
       gain.gain.value=0;
       source.connect(gain).connect(context.destination);
       meter=stereoMeter(context,source);
     }
     setVolume();
     context.resume().catch(failed);
     audio.src=$('audio').dataset.stream;
     audio.onerror=failed;
     let last=0,stalls=0,quiet=0;
     function draw(now){
       if(current!==attempt)return;
       animation=requestAnimationFrame(draw);
       if(!document.hidden && !audio.paused && audio.readyState>=3 && !stalls && context.state==='running')meter.paint(now);
       else meter.releasePlots();
     }
     animation=requestAnimationFrame(draw);
     timer=setInterval(()=>{
       if(audio.ended || stalls>=20){failed();return}
       if(audio.currentTime===last || audio.readyState<3 || context.state!=='running'){
         meter.clear();
         if(++stalls>=4)report(()=>T('En attente du flux…','Waiting for stream…'));
         return;
       }
       last=audio.currentTime;stalls=0;
       if(document.hidden)return;
       const db=meter.level(),sync=meter.sync();
       const delay=()=>sync?.values?' · GR '+(sync.matched?'≈':'~')+decimal((sync.delay/1000).toFixed(2))+' s'+
         (sync.matched?T(' mesuré',' measured'):sync.held?T(' conservé',' held'):T(' estimé',' estimated')):'';
       quiet=db < -80 ? quiet+1 : 0;
       report(()=>quiet>=4?T('Silence détecté','Silence detected'):(muted?T('VU seuls','Meters only'):Number(volume.value)?T('Lecture','Playing'):T('Volume nul','Volume at zero'))+' · '+Math.round(db)+' dBFS'+delay());
     },500);
     audio.play().catch(failed);
   }catch{failed()}
 }
 function select(onlyMeters){
   if(wanted && muted===onlyMeters){stop();return}
   muted=onlyMeters;
   if(!wanted){play();return}
   setVolume();update();
 }
 volume.oninput=setVolume;
 button.onclick=()=>select(false);
 silent.onclick=()=>select(true);
 window.addEventListener('pagehide',()=>stop());
 function translate(){
   update();
   meter?.translatePeaks();
   msg.textContent=message();
   if(!data?.running){
     $('source').textContent=data?T('Sortie à vérifier','Check output'):'';
     return;
   }
   const source='AutoDJ';
   $('source').textContent=T('Écoute station · ','Station monitor · ')+$('active').textContent+' · '+source;
 }
 return {stop,translate,change(){
   // The beta switches paths before the shared encoders. Keep the same
   // monitor connection, including when another console selects a path.
   playbackSync.reset();
   swapping=true;
   if(wanted)report(()=>T('Bascule en cours…','Switching…'));
   update();
 },sync(){
   if(wanted && !data?.running)stop(()=>T('Écoute interrompue','Monitoring interrupted'));
   translate();
 },finish(ok){
   swapping=false;
   if(wanted && !ok)stop(()=>T('Écoute interrompue','Monitoring interrupted'));
   update();
 }};
}
