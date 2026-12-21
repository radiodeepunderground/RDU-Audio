// The panel is drawn at the native editor coordinates. Invisible HTML hit targets
// expose names, state, keyboard control and focus independently of the artwork.
function nativePanel(host,key,model,onEdit,onBypass){
 if(key!=='sillon')throw Error('Unknown processor');
 const W=924,H=662;
 const original=document.createElement('canvas'), screen=document.createElement('canvas');
 const ctx=original.getContext('2d'),out=screen.getContext('2d');
 const D=2,rad=Math.PI/180, gold='#e0bb79',paper='#f0eee9',grey='#a3a5a6';
 original.width=W*D;original.height=H*D;ctx.scale(D,D);
 let metrics=null,selected=false,last=0,layout,compact,buttons=[];
 host.replaceChildren(screen);
 host.style.setProperty('--native',W+'px');
 function gradient(x,y,X,Y,a,b){
   const g=ctx.createLinearGradient(x,y,X,Y);g.addColorStop(0,a);g.addColorStop(1,b);return g;
 }
 function box(x,y,w,h,c,r=0){
   ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
 }
 function bevel(x,y,w,h,r,a,b){box(x,y,w,h,gradient(x,y,x,y+h,a,b),r)}
 function dot(x,y,r,c){box(x-r,y-r,2*r,2*r,c,r)}
 function stroke(x,y,X,Y,c,w=1){
   ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();
 }
 function ray(x,y,angle,a,b,c,w=1){
   const u=Math.cos(angle*rad),v=Math.sin(angle*rad);stroke(x+a*u,y+a*v,x+b*u,y+b*v,c,w);
 }
 function arc(x,y,r,a,b,c,w=1){
   ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.arc(x,y,r,a*rad,b*rad);ctx.stroke();
 }
 function text(t,x,y,size,c,weight=500,tracking=0,center=false,mono=false){
   ctx.font=weight+' '+size+'px '+(mono?'Menlo,monospace':'-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif');
   ctx.textBaseline='middle';ctx.textAlign=center?'center':'left';ctx.letterSpacing=tracking+'px';ctx.fillStyle=c;ctx.fillText(t,x,y);
 }
 function norm(i){
   const [,,lo,hi]=model.specs[i];
   // Server TP ceiling shares the VST scale, with a tighter upper bound.
   return (values[i]-lo)/((i===11?0:hi)-lo);
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const displayDb=new Float32Array(12),displayGr=new Float32Array(4);
 const targetDb=new Float32Array(12),targetGr=new Float32Array(4);
 let animation=0,decoded=null,shown=null;
 function updateMeters(next){
   if(shown===next)return;
   const previous=shown;
   shown=next;
   for(let i=0;i<12;i++)targetDb[i]=Math.max(-60,20*Math.log10(next?.readings[i]||1e-6));
   for(let i=0;i<4;i++)targetGr[i]=next?.gr?.[i]||0;
   if(!previous || !next || !metrics || metrics.bypass){
     displayDb.set(targetDb);displayGr.set(targetGr);
   }
   animate();
 }
 function drawMeter(row){
     const y=131+row*86,dry=metrics?.bypass,dim='#77756d';
     const active=!dry && (row===5 || values[12+row]);
     const withGr=row>=2;
     const top=withGr?y-8:y;
     box(636,top-26,240,withGr?68:52,'#101113',4);
     for(let j=0;j<2;j++){
       text(english?(j?'R':'L'):(j?'D':'G'),647,top-2+j*14,10,grey);
       const db=decoded && row===5?20*Math.log10(decoded[j]||1e-6):
         shown?displayDb[2*row+j]:-Infinity;
       for(let k=0;k<34;k++){
         const amount=dry && !(decoded && row===5)?0:Math.min(1,Math.max(0,1+(db+48)/1.5-k));
         const x=664+k*6,y0=top-7+j*14;
         ctx.fillStyle='#2d3031';ctx.fillRect(x,y0,4,8);
         if(amount){
           ctx.globalAlpha=amount;
           ctx.fillStyle=k>=32?'#e78562':k>=26?'#f9d88b':'#c2a469';
           ctx.fillRect(x,y0,4,8);
           ctx.globalAlpha=1;
         }
       }
     }
     ['−48','−36','−24','−12','0'].forEach((v,k)=>text(v,660+48*k,top-17,9,grey,400,0,false,true));
     if(withGr){
       const value=shown?.gr?.[row-2];
       const position=displayGr[row-2];
       const available=active && Number.isFinite(value);
       const label=available?decimal(value.toFixed(1))+' dB':'—';
       text('GR',646,y+23,10,available?gold:dim,600);
       box(667,y+20,138,6,'#2d3031',2);
       if(available && position>0)box(667,y+20,138*Math.min(1,position/12),6,gold,2);
       text(label,838,y+23,11,available?paper:grey,550,0,true,true);
     }
 }
 // Keep the controls and their hit targets intact. Only repaint the six
 // meter windows between packets. Numbers always report the last real GR.
 function animate(){
   cancelAnimationFrame(animation);
   animation=0;
   if(!metrics || metrics.bypass || reduced.matches || document.hidden){
     displayDb.set(targetDb);displayGr.set(targetGr);
     return;
   }
   const start=performance.now(),fromDb=displayDb.slice(),fromGr=displayGr.slice();
   function step(now){
     animation=0;
     if(!host.isConnected || !metrics || document.hidden)return;
     const t=reduced.matches?1:Math.min(1,Math.max(0,(now-start)/(decoded?85:340)));
     const k=1-(1-t)**3;
     for(let i=0;i<12;i++)displayDb[i]=fromDb[i]+(targetDb[i]-fromDb[i])*k;
     for(let i=0;i<4;i++)displayGr[i]=fromGr[i]+(targetGr[i]-fromGr[i])*k;
     for(let row=0;row<6;row++)refreshMeter(row);
     if(t<1)animation=requestAnimationFrame(step);
   }
   animation=requestAnimationFrame(step);
 }
 function refreshMeter(row){
   drawMeter(row);
   const y=96+row*86;
   const dx=compact?60:636,dy=compact?290+row*222:y;
   out.drawImage(original,636*D,y*D,240*D,70*D,dx*D,dy*D,240*D,70*D);
 }
 function sillon(){
   const dry=metrics?.bypass,dim='#77756d';
   box(0,0,W,H,'#0d0e10');
   for(let j=0;j<5;j++)arc(54,44,10+4*j,42,321,gold,1.4);
   dot(54,44,3,gold);
   text('SILLON',98,33,31,paper,650,3);text('89',243,33,31,gold,300,1);
   text('RESONANCE DYNAMICS UNIT',100,62,10,grey,500,1.65);
   text(T('F M   /   S T É R É O','F M   /   S T E R E O'),497,33,10,gold,500,1.4);
   text(T('PROCESSEUR DE DIFFUSION','BROADCAST PROCESSOR'),497,52,11,grey,500,1.25);
   box(758,24,139,40,dry?gold:'#464642',6);
   if(!dry)box(759,25,137,38,'#1b1c1d',5);
   dot(783,44,3.5,dry?'#211c14':dim);
   text(T('DIRECT','BYPASS'),801,44,12,dry?'#211c14':metrics?paper:grey,650,1.5);
   const desc=english?['EQUALIZATION','DYNAMIC STEREO','4-BAND DYNAMICS','2-BAND LEVELING','6-BAND LIMITER','DIGITAL PEAKS']:['ÉGALISATION','STÉRÉO DYNAMIQUE','DYNAMIQUE  4 BANDES','NIVEAU  2 BANDES','LIMITEUR  6 BANDES','CRÊTES NUMÉRIQUES'];
   for(let row=0;row<6;row++){
     const y=131+row*86, active=!dry && (row===5 || values[12+row]);
     const shade=active?gold:dim;
     bevel(16,y-41,892,82,5,'#252629','#191a1c');box(21,y-41,882,1,'#393a3b');
     for(const x of [28,896]){dot(x,y,4,'#101112');stroke(x-2,y+2,x+2,y-2,'#49494b')}
     box(44,y-17,36,35,'#0d0e0e',6);box(45,y-16,34,32,active?'#383125':'#202123',5);
     if(row===5){
       arc(62,y-1,5,180,360,shade,2);box(55,y-1,14,10,shade,2);box(61,y+2,2,4,'#383125');
     }else{
       arc(62,y,8,-55,235,shade,1.8);stroke(62,y-10,62,y,shade,1.8);
     }
     text(row===5?T('Sortie','Output')+(decoded?' MP3':''):model.specs[12+row][1],103,y-10,20,active?paper:grey,650,.2);
     text(desc[row],104,y+15,10,shade,550,1.25);
     box(279,y-24,1,48,'#3c3b39');
     for(let col=0;col<2;col++){
       const i=row*2+col,x=329+col*170,angle=135+270*norm(i);
       for(let k=0;k<=10;k++)ray(x,y,135+27*k,28,31,k%5?'#585952':'#9a927f',1.3);
       arc(x,y,25,135,405,'#08090a',3.5);if(norm(i)>0)arc(x,y,25,135,angle,shade,2.4);
       dot(x,y+2,22,'#080809');
       bevel(x-21,y-21,42,42,21,'#6a6b69','#141415');bevel(x-18,y-18,36,36,18,'#373939','#202122');
       ray(x,y,angle,9,19,active?'#ffdc98':grey,2.6);
       text(model.specs[i][1],x+44,y-12,13,active?paper:grey,550);
       text(decimal(values[i].toFixed(i>=10 || !Number.isInteger(values[i])?1:0))+' '+model.specs[i][5],x+44,y+10,13,shade,500,0,false,true);
     }
     drawMeter(row);
   }
   const readings=shown?.gr;
   screen.setAttribute('aria-label',[2,3,4,5].map(row=>{
     const title=row===5?T('Sortie','Output'):model.specs[12+row][1];
     const value=readings?.[row-2];
     const active=!dry && (row===5 || values[12+row]);
     return title+' GR '+(active && Number.isFinite(value)?decimal(value.toFixed(1))+' dB':'—');
   }).join(', '));
   dot(31,634,3.5,metrics?gold:dim);
   text(dry?T('SIGNAL DIRECT','DRY SIGNAL'):metrics?T('RÉGIE ACTIVE','RACK ACTIVE'):T('HORS SORTIE','NOT IN USE'),46,634,11,metrics?gold:grey,550,1.1);
   text(T('Glisser verticalement    ·    Maj pour affiner    ·    Double-clic pour réinitialiser','Drag vertically    ·    Shift for fine adjustment    ·    Double-click to reset'),235,632,12,grey);
   text('LADSPA  /  TP',780,634,11,grey,500,.5,false,true);
 }
 function paint(){
   if(!host.isConnected)return;
   sillon();
   for(const [x,y,w,h,dx,dy] of layout)out.drawImage(original,x*D,y*D,w*D,h*D,dx*D,dy*D,w*D,h*D);
   for(const [button,state] of buttons)state(button);
 }
 function arrange(){
   compact=host.clientWidth<685;
   const width=compact?(360):W;
   const height=compact?(1476):H;
   layout=compact?[]:[[0,0,W,H,0,0]];
   if(compact){
     layout.push([16,0,295,84,2,0],[752,16,152,56,105,78]);
     for(let r=0;r<6;r++){
       const y=90+86*r,dy=140+r*222;
       layout.push([32,y,240,82,60,dy],[280,y,350,82,5,dy+78],[630,y+5,255,72,54,dy+149]);
     }
   }
   screen.width=width*D;screen.height=height*D;
   host.style.aspectRatio=width+'/'+height;
   out.fillStyle='#0d0e10';out.fillRect(0,0,screen.width,screen.height);
   buttons=[];host.replaceChildren(screen);
   function hit(x,y,w,h,name,label,update){
     const region=layout.find(([a,b,c,d])=>x>=a && x<a+c && y>=b && y<b+d);
     if(!region)throw Error('Missing control '+name);
     const [a,b,,,dx,dy]=region;
     const el=document.createElement('button');
     el.type='button';el.id='ctl-'+name;el.title=label;el.setAttribute('aria-label',label);
     Object.assign(el.style,{left:(dx+x-a-w/2)*100/width+'%',top:(dy+y-b-h/2)*100/height+'%',width:w*100/width+'%',height:h*100/height+'%'});
     host.append(el);buttons.push([el,update]);return el;
   }
   function change(i,v,fine=false){
     const [,,lo,hi,,unit]=model.specs[i];
     const scale=unit==='ms' || (unit==='%' && !fine)?1:10;
     values[i]=Math.round(Math.max(lo,Math.min(hi,v))*scale)/scale;
     onEdit();paint();
   }
   for(let i=0;i<(12);i++){
     const [name,label,lo,hi,base,unit]=model.specs[i];
     const button=hit(367+i%2*170,131+86*Math.floor(i/2),155,76,name,label,el=>{
       el.disabled=!csrf || !model.available;
       el.setAttribute('aria-valuenow',values[i]);el.setAttribute('aria-valuetext',decimal(values[i])+' '+unit);
     });
     button.setAttribute('role','slider');button.setAttribute('aria-valuemin',lo);button.setAttribute('aria-valuemax',hi);
     let drag;
     button.onpointerdown=e=>{
       if(e.button!==0)return;
       button.setPointerCapture(e.pointerId);drag={y:e.clientY,value:values[i]};
     };
     button.onpointermove=e=>{
       if(!drag || !button.hasPointerCapture(e.pointerId))return;
       const range=e.shiftKey?(1100):(165);
       change(i,drag.value+(drag.y-e.clientY)*(hi-lo)/range,e.shiftKey);
     };
     button.onlostpointercapture=()=>{drag=null};
     button.ondblclick=()=>change(i,base);
     button.onkeydown=e=>{
       const dir={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];
       if(!dir && !['Home','End'].includes(e.key))return;
       e.preventDefault();
       change(i,dir?values[i]+dir*(unit==='ms'?1:unit==='%'&&!e.shiftKey?1:.1):e.key==='Home'?lo:hi,e.shiftKey);
     };
     button.addEventListener('wheel',e=>{
       if(button.disabled || !e.deltaY)return;
       e.preventDefault();
       change(i,values[i]-Math.sign(e.deltaY)*Math.max(.1,(hi-lo)*(e.shiftKey?.001:.01)),e.shiftKey);
     },{passive:false});
   }
   const keyButton=(x,y,w,h,name,label,isOn,fn,local=false)=>{
     const el=hit(x,y,w,h,name,label,b=>{
       b.disabled=!local && (!csrf || !model.available || (name==='bypass' && (!metrics || !selected)));
       b.setAttribute('aria-pressed',String(!!isOn()));
     });
     el.onclick=()=>{fn();paint()};
   };
   {
     for(let r=0;r<5;r++){
       const i=12+r;
       keyButton(62,131+86*r,52,54,model.specs[i][0],model.specs[i][1],()=>values[i],()=>change(i,1-values[i]));
     }
   }
   keyButton(827,44,139,40,'bypass',T('Contournement temporaire du bloc actif','Temporarily bypass the active processor'),()=>metrics?.bypass,onBypass);
   paint();
 }
 arrange();
 const resize=new ResizeObserver(()=>{if(compact!==(host.clientWidth<685))arrange()});
 resize.observe(host);
 displayDb.fill(-60);
 return {dispose(){cancelAnimationFrame(animation);resize.disconnect()},draw:paint,
   playback(frame){
     if(!host.isConnected || !metrics)return;
     const wasDecoded=!!decoded;
     decoded=frame?.peaks||null;
     const next=decoded?frame.sync?.values||null:metrics;
     if(wasDecoded!==!!decoded || next!==shown){
       updateMeters(next);
       paint();
     }else if(decoded)refreshMeter(5);
   },
   read(meter,active){
     selected=active;
     const fresh=meter && (meter.frame!==metrics?.frame || meter.session!==metrics?.session);
     if(fresh)last=Date.now();
     const previous=metrics;
     metrics=active && Date.now()-last<1600?meter:null;
     if(!metrics || previous?.session!==metrics.session || previous?.bypass!==metrics.bypass){
       decoded=null;
       shown=null;
       cancelAnimationFrame(animation);
       if(previous)playbackSync.reset();
     }
     if(fresh && metrics && !document.hidden)playbackSync.report('sillon',metrics,metrics.session,performance.now());
     if(!decoded)updateMeters(metrics);
     paint();
   }
 };
}
