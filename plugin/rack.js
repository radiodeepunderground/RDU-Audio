'use strict';
const $=id=>document.getElementById(id);
const csrf=document.querySelector('[name=deep-csrf]').content;
const url=location.pathname.replace(/rack$/,'slot');
const names={sillon:'Sillon 89',deep:'Deep Diastema',get empty(){return T('Sans traitement','No processing')}};
let data,id,values,sessionEnded=false,pending=false,plan=null,panel,observer,reading=false,epoch=0;
let english=false;
const T=(fr,en)=>english?en:fr;
const decimal=value=>String(value).replace('.',T(',','.'));
const monitor=privateMonitor();

// Translate only display labels. Keys, preset names in the bank and DSP frames stay intact.
const controlNames={
 body_pct:'Body',air_pct:'Air',width_pct:'Width',anchor_pct:'Anchor',density_pct:'Density',
 punch_pct:'Punch',level_pct:'Level',recovery_ms:'Recovery',focus_pct:'Focus',relief_pct:'Relief',
 trim_db:'Gain',ceiling_dbtp:'Ceiling',tone_on:'Contour',space_on:'Panorama',prism_on:'Prism',
 ride_on:'Leveler',modulation_on:'Modulation'
};
function panelSpecs(){
 return data.specs[id].map(([key,name,...rest])=>
   [key,T(name,controlNames[key] || name),...rest]);
}
function programName(name){
 const labels={'Référence usine':'Factory default','Maxximum 89 · Étude':'Maxximum 89 · Study'};
 return T(name,labels[name] || name);
}
const bank=()=>data?.banks[id];
const caption=name=>name+' · '+names[id];
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const dirty=()=>!!bank() && !equal(values,bank().draft);
const live=()=>data?.running && data.selected===id;
const uncommitted=()=>dirty() && !(live() && equal(values,data.values));
const target=()=>live()?'empty':id;
let sending=false,waiting=null,queued=null,needsSync=false;
const tuning=()=>sending || waiting!==null || queued!==null;
const canTune=()=>live() && !!data.meter && !!bank() && !!csrf && !needsSync;
for(const [key,name] of Object.entries(names))$('selector').add(new Option(name,key));

let noticeText=()=>T('Lecture de la station…','Reading station settings…');
function notice(text,warning=false){
 noticeText=text;
 $('notice').textContent=noticeText();
 $('notice').className=warning?'warn':'';
}
let lockReason=null;
function showLock(){
 const native=lockReason==='native';
 $('active').textContent=native?'RDU Audio OFF':T('Verrouillé','Locked');
 $('active').className='warn';
 $('autodjLock').hidden=false;
 $('autodjLock').textContent=native?
   T('AzuraCast traite déjà le son. Pour utiliser RDU, choisissez « Aucun » dans le traitement audio AutoDJ, enregistrez et redémarrez AutoDJ. Un traitement RDU mémorisé peut reprendre.',
     'AzuraCast is processing the audio. To use RDU, set AutoDJ audio processing to None, save and restart AutoDJ. Saved RDU processing may resume.'):
   lockReason==='pending'?T('Appliquez les modifications en attente et redémarrez AutoDJ.','Apply pending changes and restart AutoDJ.'):
   T('Vérifiez la configuration AutoDJ et les encodeurs partagés.','Check AutoDJ settings and shared encoders.');
 notice(()=>T('Actualisez la régie après vérification.','Refresh the console after checking the station.'),true);
}
async function request(op,levels=false,endpoint='slot'){
 const response=await fetch(endpoint==='bank'?url.replace(/slot$/,'bank'):url,{method:op?'POST':'GET',credentials:'same-origin',mode:'same-origin',cache:'no-store',
   redirect:'manual',signal:AbortSignal.timeout(levels || op?.action==='tune'?3500:85000),headers:op?{'Content-Type':'application/json','X-Deep-CSRF':csrf,Accept:'application/json'}:
    {'X-Deep-View':'1',Accept:'application/json',...(levels?{'X-RDU-Levels':'1'}:{})},body:op?JSON.stringify(op):undefined});
 if([0,401,403,404].includes(response.status)){
   lockReason=null; $('autodjLock').hidden=true;
   data=null; sessionEnded=true; monitor.stop(()=>T('Session interrompue','Session ended')); $('source').textContent=''; $('panel').hidden=true; $('mount').replaceChildren(); $('active').textContent=T('Session interrompue','Session ended');
   throw Error('auth');
 }
 const json=await response.json();
 if(response.status===409 && json.status==='autodj_locked'){
   ++epoch;
   lockReason=json.reason || 'configuration';
   data=plan=queued=null;
   panel?.dispose();panel=null;observer?.disconnect();
   document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());
   monitor.stop();monitor.sync();
   $('panel').hidden=true;
   $('mount').replaceChildren();
   showLock();status();
   throw Error('autodj_locked');
 }
 if(!response.ok)throw Error(json.status);
 return json;
}
function status(){
 const allowed=csrf && data && !pending && !tuning() && !needsSync && data.available[id]!==false;
 const changed=dirty();
 $('stage').hidden=!csrf || !bank();
 $('stage').textContent=T('Conserver le brouillon','Keep draft');
 $('stage').disabled=!allowed || !changed;
 $('rduImport').hidden=$('rduExport').hidden=!csrf || !bank();
 $('rduImport').disabled=!allowed;
 $('rduExport').disabled=!allowed || !bank()?.available;
 $('save').disabled=!allowed || !bank()?.available;
 $('remember').hidden=!data?.canPin || !live() || !bank();
 $('remember').disabled=!allowed || data?.bypass || equal(data?.values,data?.startup) || !equal(data?.values,values);
 $('review').hidden=!csrf || !data;
 $('review').disabled=!allowed || !data.running || (id==='empty' && live()) || !!data.bypass;
 $('review').className=data && target()==='empty'?'remove':'';
 $('review').textContent=!data?T('Activer','Activate'):id==='empty'?(live()?T('Désactivé','Disabled'):T('Désactiver','Disable')):
   target()==='empty'?T('Désactiver','Disable'):T('Activer','Activate');
 $('language').disabled=pending;
 $('reload').disabled=pending || tuning();
 $('selector').disabled=pending || tuning() || !data;
 $('panel').inert=pending || needsSync;
 $('help').textContent=needsSync?T('Relisez la station pour synchroniser la régie.','Refresh the station to sync the console.'):
   canTune()?(data.bypass?T('Contournement actif · les réglages seront audibles au retour du traitement.','Bypass is on. Changes will be audible when processing resumes.'):
    T('Réglages et préréglages en direct. Mémorisez pour retrouver ces valeurs au démarrage.','Settings and presets apply live. Save for startup to keep these settings after a restart.')):
   uncommitted()?T('La confirmation applique les valeurs affichées. Le brouillon reste indépendant.','Confirm to apply the displayed settings. The draft stays unchanged.'):
   !data?'':data.bypass?T('Contournement temporaire actif. Désactivez-le avant la bascule.','Turn off temporary bypass before switching.'):
   id==='sillon'?T('Glisser, Maj pour affiner, double-clic pour réinitialiser. Protection de sortie permanente à −2 dBTP maximum.','Drag to adjust, hold Shift for fine control, double-click to reset. Output protection is always on, with a ceiling of −2 dBTP.'):
   T('La consultation ne modifie pas la sortie.','Viewing this panel does not change the output.');
}
function fit(){
 const frame=$('deepFrame');
 const shell=frame?.contentDocument?.querySelector('main.shell');
 if(shell && frame.clientWidth)frame.style.height=Math.ceil(shell.getBoundingClientRect().height+1)+'px';
}
window.addEventListener('resize',fit);
function showDeep(){
 if($('deepFrame'))return;
 const frame=document.createElement('iframe');
 frame.id='deepFrame';frame.title=T('Deep Diastema · Régie V1','Deep Diastema · V1 console');
 frame.addEventListener('rdu-import',e=>readRdu(e.detail));
 frame.addEventListener('rdu-language',e=>setLanguage(e.detail));
 frame.src=location.pathname.replace(/\/rack$/,'');
 frame.onload=()=>{
   syncDeep();
   observer?.disconnect();
   const shell=frame.contentDocument?.querySelector('main.shell');
   if(!shell){notice(()=>T('Régie indisponible. Relisez la station.','Console unavailable. Refresh the station.'),true);return}
   const style=frame.contentDocument.createElement('style');
   style.textContent='@media(min-width:1001px){.shell .head{padding-block:7px}.shell .toolbar{padding-block:6px}#liveBar{padding-block:5px}.shell .workspace{padding-block:10px;gap:8px}.shell .panel-title{padding-block:7px}.shell .chain,.shell .foot{padding-block:6px}.shell .control{padding-block:4px}.shell .visual canvas,.shell .scope canvas{height:150px}.shell #preset{max-width:330px}}';
   frame.contentDocument.head.append(style);
   observer=new ResizeObserver(fit);observer.observe(shell);fit();
 };
 $('mount').replaceChildren(frame);
}
function indicators(translateOnly=false){
 if(!data)return;
 const bypass=data.bypass;
 $('active').textContent=data.running?names[data.selected]+(bypass?T(' · Contournement',' · Bypass'):''):T('À vérifier','Check status');
 $('active').className=data.running && !bypass?'':'warn';
 if(!translateOnly)monitor.sync();
 if(panel){
   const measured=live() && data.meter;
   panel.read(measured||null,live());
   $('mode').textContent=data.available[id]===false?T('Moteur indisponible','Engine unavailable'):
      !live()?T('Consultation · mesures indisponibles','Preview · meters unavailable'):bypass?T('Contournement actif','Bypass on'):
      !measured?T('Mesures indisponibles','Meters unavailable'):needsSync?T('À relire','Refresh required'):tuning()?T('Direct · envoi…','Live · sending…'):
      equal(values,data.values)?(canTune()?T('Direct · mesures actives','Live · meters active'):T('En sortie · mesures actives','On output · meters active')):T('Mesures du direct · aperçu distinct','Live meters · separate preview');
 }
 status();
}
async function poll(){
 if(!data || reading || (document.hidden && !$('audio').hasAttribute('src')) || pending || tuning() || plan)return;
 const stamp=epoch;
 reading=true;
 try{
   const next=await request(null,true);
   if(!data || stamp!==epoch || pending || tuning())return;
   const changed=next.selected!==data.selected || !equal(next.values,data.values) || next.meter?.session!==data.meter?.session;
   if(changed)notice(()=>T('Sortie modifiée dans une autre régie. Vérifiez le traitement.','Output changed in another console. Check the active processor.'),true);
   Object.assign(data,next);
   if(changed && live() && bank() && !needsSync)display();
   indicators();
 }catch(e){
   if(e.message==='busy')return;
   if(stamp===epoch && !pending){
     if(data){data.running=false;data.meter=null;indicators()}
     notice(()=>e.message==='auth'?T('Session interrompue.','Session ended.'):T('Lecture interrompue. Vérifiez la station.','Connection lost. Check the station.'),true);
   }
 }finally{reading=false}
}
// One full frame at a time. Coalesce pointer events without losing release.
function sendLive(label){
 if(!canTune() || pending || plan)return false;
 ++epoch;
 queued={values:values.slice(),label};
 if(!sending && waiting===null)waiting=setTimeout(flushLive,30);
 notice(()=>T('Réglage en direct…','Adjusting live settings…'));
 return true;
}
async function flushLive(){
 waiting=null;
 if(!queued || !canTune()){queued=null;status();return}
 const frame=queued;
 queued=null;sending=true;
 const {session,revision}=data.meter;
 try{
   const ack=await request({action:'tune',target:id,session,revision,values:frame.values});
   if(!data || ack.session!==session || ack.revision!==revision+2 || !equal(ack.values,frame.values))throw Error('stale');
   data.values=ack.values;
   data.meter=ack;
   data.bypass=ack.bypass;
   if(!queued)notice(()=>frame.label()+T(' · direct confirmé',' · live settings confirmed'));
 }catch(e){
   if(e.message==='autodj_locked')return;
   queued=null;
   needsSync=true;
   if(data)values=data.values.slice();
   notice(()=>e.message==='auth'?T('Session interrompue.','Session ended.'):e.message==='stale'?T('Réglage concurrent · relisez la station.','Conflicting change · refresh the station.'):T('Réglage non confirmé · relisez la station.','Change unconfirmed · refresh the station.'),true);
 }finally{
   sending=false;
   if(queued)waiting=setTimeout(flushLive,20);
   indicators();status();
 }
}
function display(prepared=false,translateOnly=false){
 // A language change repaints only the visible editor, preserving any unsaved settings.
 const choice=translateOnly?$('presets').value:null;
 panel?.dispose();panel=null;
 $('selector').value=id;
 const ext=!!data.specs[id];
 document.querySelector('main').classList.toggle('external',ext);
 $('panel').hidden=false;
 $('mount').hidden=id!=='deep';
 $('face').hidden=!ext;
 $('empty').hidden=id!=='empty';
 $('library').hidden=!ext;
 $('face').replaceChildren(); $('face').removeAttribute('style');
 if(id==='deep')showDeep();
 else {observer?.disconnect();$('mount').replaceChildren()}
 const b=bank();
 if(ext){
   if(!translateOnly)values=live() && !prepared?data.values.slice():b?b.draft.slice():data.specs[id].map(r=>r[4]);
   $('save').hidden=!b || !csrf;
   $('presets').parentElement.hidden=!b;
   if(b){
     const menu=$('presets');
     const key=id;
     const add=(value,title)=>{
       const label=()=>title()+' · '+names[key];
       const option=new Option(label(),value);
       option.caption=label;
       menu.add(option);
     };
     menu.replaceChildren();
     add('draft',()=>T('Réglages préparés','Draft settings'));
     const programs=Object.entries(data.programs[id]);
     programs.forEach(([name],i)=>{
       if(!b.items.some(item=>item.name.toLowerCase()===name.toLowerCase()))
         add(i?'program-'+i:'factory',()=>programName(name));
     });
     if(live())add('live',()=>T('Valeurs en sortie','Current output'));
     b.items.forEach((item,i)=>add(String(i),()=>item.name));
     add('custom',()=>T('Personnalisé','Custom'));
     menu.lastChild.disabled=true;
     const match=b.items.findIndex(item=>equal(item.values,values));
     const index=programs.findIndex(([,v])=>equal(v,values));
     menu.value=match>=0?String(match):index>=0?(index?'program-'+index:'factory'):dirty()?'live':'draft';
     if(translateOnly)menu.value=choice;
     $('save').disabled=!b.available;
   }
   const change=()=>{
     const match=Object.values(data.programs[id]).findIndex(v=>equal(v,values));
     $('presets').value=match<0?'custom':match?'program-'+match:'factory';
     const key=id;
     if(!sendLive(()=>names[key]))notice(()=>T('Modification locale · sortie inchangée','Local edit · output unchanged'));
     indicators();
   };
   panel=nativePanel($('face'),id,{specs:panelSpecs(),available:data.available[id]},change,toggleBypass);
 }
 indicators(translateOnly);
}
async function refresh(){
 data=await request();
 lockReason=null;$('autodjLock').hidden=true;
 sessionEnded=false;
 needsSync=false;
 id=id || (data.selected==='empty'?'sillon':data.selected);
 display();
 const running=data.running;
 notice(()=>running?T('Configuration vérifiée','Configuration verified'):T('Vérification du moteur nécessaire','Check the engine'),!data.running);
}
async function run(fn){
 if(pending || tuning())return;
 ++epoch;pending=true;status();
 try{await fn()}
 catch(e){
    if(e.message==='autodj_locked')return;
    plan=null;
    $('confirm').close();
    const reason=()=>({auth:T('Session interrompue. Reconnectez-vous.','Session ended. Sign in again.'),stale:T('État modifié ou non reconnu. Relisez la station.','State changed or unknown. Refresh the station.'),
     busy:T('Opération en cours. Relisez la station.','Operation in progress. Refresh the station.'),unsaved:T('Rétablissez ou mémorisez le réglage de Deep Diastema avant de quitter ce bloc.','Restore or save the Deep Diastema settings before switching processors.'),
     recovered:T('Échec de bascule. Ancien traitement rétabli.','Switch failed. Previous processor restored.'),duplicate:T('Nom déjà utilisé ou banque pleine.','Name in use or bank full.'),invalid:T('Paramètres ou nom invalides.','Invalid settings or name.')});
    if(!['duplicate','invalid','unsaved'].includes(e.message)){
      $('active').textContent=sessionEnded?T('Session interrompue','Session ended'):T('À vérifier','Check status');$('active').className='warn';
      if(data)data.running=false;
      monitor.sync();
    }
    notice(()=>reason()[e.message] || T('Résultat non confirmé. Relisez la station avant de continuer.','Result unconfirmed. Refresh the station before continuing.'),true);
 }finally{pending=false;status()}
}
$('selector').onchange=e=>{
 if(uncommitted() && !confirm(T('Abandonner les modifications locales ?','Discard local changes?'))){e.target.value=id;return}
 ++epoch;id=e.target.value;
 display();notice(()=>T('Consultation · sortie inchangée','Preview · output unchanged'));
};
$('presets').onchange=e=>{
 const choice=e.target.value,b=bank();
 if(choice==='live' && !live()){display();return}
 values=(choice==='factory'?Object.values(data.programs[id])[0]:
   choice.startsWith('program-')?Object.values(data.programs[id])[Number(choice.slice(8))]:choice==='live'?data.values:
   choice==='draft'?b.draft:b.items[Number(choice)].values).slice();
 const label=e.target.selectedOptions[0].caption;
 if(!sendLive(label))notice(()=>label()+T(' — sortie inchangée',' — output unchanged'));
 indicators();
};
$('remember').onclick=()=>run(async()=>{
   if(!canTune() || !data.canPin || data.bypass)return;
   const {session,revision}=data.meter;
   notice(()=>T('Vérification de la mémoire de démarrage…','Checking startup settings…'));
   const next=await request({action:'remember',target:id,session,revision});
   Object.assign(data,next);
   indicators();notice(()=>T('Réglages mémorisés au démarrage · direct conservé','Startup settings saved · live output unchanged'));
 });
function toggleBypass(){
 if(!live() || !data.meter || !csrf)return;
 run(async()=>{
   const {session,revision}=data.meter;
   data.meter=await request({action:'toggle',target:id,session,revision});
   data.bypass=data.meter.bypass;
   indicators();const bypass=data.meter.bypass;
   notice(()=>bypass?T('Contournement temporaire confirmé','Temporary bypass confirmed'):T('Traitement rétabli','Processing restored'));
 });
}
$('stage').onclick=()=>run(async()=>{
 data.banks[id]=await request({action:'draft',target:id,version:bank().version,values});
 display(true);
 notice(()=>T('Réglages conservés · sortie inchangée','Draft saved · output unchanged'));
});
// Keep the name outside the panel rebuilt by polling. Freeze only the values
// being saved, so a change from another console cannot rename a different sound.
// Transfers are independent of preset recall. Never dispatch a change on the live selector.
const rduVersions={deep:'0.10.0',sillon:'0.1.0'};
const rduWindow=$('rduWindow'),rduChoice=$('rduChoice');
let transfer=null;
function fillRdu(row){
 $('rduName').value=row.name;
 $('rduAuthor').value=row.metadata?.author || '';
 $('rduDescription').value=row.metadata?.description || '';
}
function openRdu(target,file=null,source=null){
 const importing=!!file;
 const b=source || data.banks[target];
 transfer={target,file,version:b.version,rows:[]};
 $('rduBlock').textContent=names[target]+' · DSP '+rduVersions[target];
 $('rduTitle').textContent=importing?T('Importer un préréglage','Import a preset'):T('Exporter un préréglage','Export a preset');
 $('rduConfirm').textContent=importing?T('Importer','Import'):T('Télécharger .rdu','Download .rdu');
 $('rduError').textContent='';
 $('rduSource').hidden=importing;
 rduChoice.replaceChildren();
 if(importing){
   const used=new Set([...b.items.map(r=>r.name),...Object.keys(data.programs[target]||{})].map(s=>s.toLowerCase()));
   let name=file.preset_name.trim().normalize();
   const taken=used.has(name.toLowerCase());
   for(let i=2;used.has(name.toLowerCase());i++){
     const suffix=' ('+i+')';
     name=[...file.preset_name].slice(0,(target==='deep'?50:48)-suffix.length).join('').trim()+suffix;
   }
   fillRdu({name,metadata:file.metadata});
   $('rduHint').textContent=(taken?T('Nom déjà pris. Un autre nom est proposé. ','Name taken. A new name is suggested. '):'')+
     T('Ajout à la banque uniquement. Direct, brouillon et démarrage inchangés.','Add to bank only. Live output, draft and startup stay unchanged.');
 }else{
   const add=(row,label,key)=>{
     const i=transfer.rows.push(row)-1;
     rduChoice.add(new Option(label,String(i)));
     if(key===$('presets').value)rduChoice.value=String(i);
   };
   add({name:names[id],values:values.slice()},T('Réglages affichés','Displayed settings'),'custom');
   add({name:names[id],values:b.draft},T('Brouillon','Draft'),'draft');
   Object.entries(data.programs[id]).forEach(([name,values],i)=>add({name,values},programName(name),i?'program-'+i:'factory'));
   b.items.forEach((row,i)=>add(row,row.name,String(i)));
   fillRdu(transfer.rows[rduChoice.selectedIndex]);
   $('rduHint').textContent=T('Choisir un préréglage ici ne change pas le direct. Le contournement est exclu du fichier.','Choosing a preset here leaves live output unchanged. Bypass is excluded.');
 }
 rduWindow.showModal();
 $('rduName').select();
}
rduChoice.onchange=()=>fillRdu(transfer.rows[rduChoice.selectedIndex]);
$('rduExport').onclick=()=>openRdu(id);
$('rduImport').onclick=()=>$('rduFile').click();
$('rduFile').onchange=e=>{
 const file=e.target.files[0];
 e.target.value='';
 if(file)readRdu(file);
};
async function readRdu(file){
 if(!csrf || !data || pending || tuning() || needsSync || rduWindow.open)return;
 try{
   if(!/\.rdu$/i.test(file.name) || file.size>30000)throw Error();
   const item=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
   if(item?.format!=='RDU' || item.format_version!==1 || typeof item.processor!=='string' ||
      typeof item.preset_name!=='string' || typeof item.metadata?.author!=='string' ||
      typeof item.metadata.description!=='string' || !item.params)throw Error();
   const target=item.processor;
   if(!Object.hasOwn(rduVersions,target) || (target!=='deep' && !data?.banks[target]?.available))
     return notice(()=>T('Processeur absent ou indisponible dans cette édition.','Processor missing or unavailable in this edition.'),true);
   if(item.dsp_version!==rduVersions[target] || item.schema_version!==(target==='deep'?7:1))
     return notice(()=>T('Version de préréglage incompatible.','Incompatible preset version.'),true);
   const source=target==='deep'?await request(null,false,'bank'):data.banks[target];
   if(data && !pending && !tuning() && !needsSync && !rduWindow.open)openRdu(target,item,source);
 }catch(e){
   notice(()=>e.message==='auth'?T('Session interrompue.','Session ended.'):T('Lecture impossible. Vérifiez le fichier .rdu et la connexion.','Cannot read preset. Check the .rdu file and connection.'),true);
 }
}
rduWindow.oncancel=e=>{if(pending)e.preventDefault()};
rduWindow.onclose=()=>{transfer=null;rduChoice.replaceChildren();$('rduForm').reset()};
$('rduCancel').onclick=()=>{if(!pending)rduWindow.close()};
$('rduForm').onsubmit=async e=>{
 e.preventDefault();
 if(!transfer || !data || pending || tuning() || needsSync)return;
 const {target,file,version,rows}=transfer;
 const name=$('rduName').value.trim().normalize();
 const metadata={author:$('rduAuthor').value.trim(),description:$('rduDescription').value.trim()};
 const error=text=>{$('rduError').textContent=text};
 if(!name || [...name].length>(target==='deep'?50:48) || [name,...Object.values(metadata)].some(s=>/[\p{C}\p{Zl}\p{Zp}]/u.test(s)) ||
    [...metadata.author].length>64 || [...metadata.description].length>200)
    return error(T('Vérifiez le nom et les longueurs des champs.','Check the name and field lengths.'));
 if(!file){
   const row=rows[rduChoice.selectedIndex];
   const params=Object.fromEntries(data.specs[target].map(([key],i)=>[key,row.values[i]]));
   const preset={format:'RDU',format_version:1,processor:target,dsp_version:rduVersions[target],schema_version:1,preset_name:name,metadata,params};
   const a=document.createElement('a');
   a.download=name.replace(/[\\/:*?"<>|]/g,'_')+'.rdu';
   a.href=URL.createObjectURL(new Blob([JSON.stringify(preset,null,2)],{type:'application/json'}));
   a.click();
   setTimeout(()=>URL.revokeObjectURL(a.href),2000);
   rduWindow.close();
   return;
 }
 ++epoch;pending=true;status();$('rduForm').inert=true;
 try{
   const op={action:'import',version,name,preset:{...file,metadata}};
   const saved=target==='deep'?await request(op,false,'bank'):await request({...op,target});
   if(target!=='deep'){
     data.banks[target]=saved;
     if(id===target)display(false,true);
   }
   rduWindow.close();
   notice(()=>name+' · '+names[target]+T(' · importé, sortie inchangée',' · imported, output unchanged'));
 }catch(e){
   if(e.message==='auth')rduWindow.close();
   const messages={duplicate:T('Nom réservé ou déjà utilisé. Choisissez un autre nom.','Name reserved or in use. Choose another name.'),
     invalid:T('Fichier incompatible ou réglages invalides.','Incompatible file or invalid settings.'),
     stale:T('Banque modifiée ailleurs. Relisez la station.','Bank changed elsewhere. Refresh the station.'),
     busy:T('Banque occupée. Réessayez.','Bank busy. Try again.')};
   error(messages[e.message==='bank_conflict'?'stale':e.message] || T('Import non confirmé. Relisez la banque.','Import unconfirmed. Refresh the bank.'));
 }finally{pending=false;$('rduForm').inert=false;status()}
};

const saveWindow=$('saveWindow'),presetName=$('presetName');
let capture=null;
$('save').onclick=()=>{
 if(pending || tuning() || !csrf || !bank()?.available || needsSync)return;
 capture={target:id,version:bank().version,values:values.slice()};
 $('saveBlock').textContent=names[id];
 $('saveError').textContent='';
 presetName.value='';
 saveWindow.showModal();
 presetName.focus();
};
saveWindow.oncancel=e=>{if(pending)e.preventDefault()};
saveWindow.onclose=()=>{capture=null;presetName.value=''};
$('cancelSave').onclick=()=>{if(!pending)saveWindow.close()};
$('saveForm').onsubmit=e=>{
 e.preventDefault();
 if(!capture || pending || !saveWindow.open)return;
 const name=presetName.value.trim().normalize();
 const error=message=>{$('saveError').textContent=message;presetName.focus()};
 if(!name || [...name].length>48 || /\p{C}/u.test(name))return error(T('Saisir un nom valide de 1 à 48 caractères.','Enter a valid name with 1 to 48 characters.'));
 if(!data || capture.target!==id || !bank())return error(T('Session interrompue. Reconnectez-vous.','Session ended. Sign in again.'));
 run(async()=>{
   const lock=busy=>{
     presetName.readOnly=busy;
     $('cancelSave').disabled=$('submitSave').disabled=busy;
   };
   lock(true);
   $('saveError').textContent='';
   try{
     const savedId=capture.target;
     const saved=await request({...capture,action:'save',name});
     const index=saved.items.findIndex(item=>item.name===name && equal(item.values,capture.values));
     if(index<0)throw Error('unconfirmed');
     data.banks[id]=saved;
     if(equal(values,capture.values)){
       display(true);
       $('presets').value=String(index);
     }else display();
     saveWindow.close();
     notice(()=>name+' · '+names[savedId]+T(' · préréglage enregistré, sortie inchangée',' · preset saved, output unchanged'));
   }catch(e){
     const messages={duplicate:T('Nom déjà utilisé ou banque pleine. Choisir un autre nom.','Name in use or bank full. Choose another name.'),
       stale:T('Banque modifiée ailleurs. Relire la station avant de réessayer.','Bank changed elsewhere. Refresh the station before trying again.'),
       auth:T('Session interrompue. Reconnectez-vous.','Session ended. Sign in again.'),busy:T('Banque occupée. Réessayez.','Bank busy. Try again.'),
       invalid:T('Nom ou valeurs invalides.','Invalid name or settings.')};
     error(messages[e.message] || T('Enregistrement non confirmé. Vérifiez la banque.','Save unconfirmed. Check the bank.'));
   }finally{lock(false)}
 });
};
$('reload').onclick=()=>{if(!uncommitted() || confirm(T('Relire et abandonner les changements locaux ?','Refresh and discard local changes?')))run(refresh)};
$('review').onclick=()=>run(async()=>{
 const dest=target();
 notice(()=>T('Vérification du moteur…','Checking the engine…'));
 const action={target:dest,source:data.selected,draft:data.banks[dest]?.version||''};
 if(dest===id && bank() && dirty())action.settings=values.slice();
 const result=await request({...action,action:'preview'});
 if(result.status==='unchanged'){await refresh();return}
 if(result.status!=='ready' || !result.version)throw Error();
 const summary=$('deepSummary');
 summary.hidden=dest!=='deep';
 if(dest==='deep'){
   const shown=$('deepFrame')?.contentDocument?.body?.dataset.preview;
   if(!shown || shown!==result.token || result.stored?.length!==35)throw Error('stale');
   const frame=result.stored;
   const limit=frame[12]?frame[13].toFixed(2)+' dBTP':T('DÉSACTIVÉ','OFF');
   summary.textContent=T('Sortie ','Output ')+frame[3].toFixed(2)+' dB · '+T('Limiteur ','Limiter ')+limit;
   summary.className=frame[12]?'':'warn';
 }
 plan={...action,action:'apply',version:result.version};
 updateSummary();
 $('agree').checked=false;
 $('apply').disabled=true;
 $('confirm').showModal();
 notice(()=>T('Aperçu validé · sortie inchangée','Preview verified · output unchanged'));
});
$('agree').onchange=()=>{$('apply').disabled=!$('agree').checked};
$('cancel').onclick=()=>{plan=null;$('confirm').close();notice(()=>T('Bascule annulée','Switch cancelled'))};
$('confirm').oncancel=()=>{plan=null;notice(()=>T('Bascule annulée','Switch cancelled'))};
$('apply').onclick=()=>run(async()=>{
 if(!plan || !$('agree').checked)return;
 $('confirm').close();notice(()=>T('Bascule et contrôle des sorties en cours…','Switching and checking outputs…'));
 $('active').textContent=T('Bascule…','Switching…');
 const op=plan;plan=null;
 monitor.change();
 let confirmed=false;
 try{
 const result=await request(op);
 await refresh();
 if(!data.running || data.selected!==op.target || !['applied','unchanged'].includes(result.status))throw Error();
 confirmed=true;
 if(op.source!==op.target)
   $('deepFrame')?.contentDocument?.dispatchEvent(new Event('rdu-output-changed'));
 notice(()=>T('Sortie confirmée · ','Output confirmed · ')+names[op.target]);
 }finally{monitor.finish(confirmed)}
});
function updateSummary(){
 if(plan)$('summary').textContent=plan.target===plan.source?T('Appliquer les réglages de ','Apply settings for ')+names[plan.target]:names[plan.source]+' → '+names[plan.target];
}
function syncDeep(){
 const frame=$('deepFrame');
 if(!frame?.contentDocument)return;
 frame.title=T('Deep Diastema · Régie V1','Deep Diastema · V1 console');
 frame.contentDocument.dispatchEvent(new CustomEvent('rdu-language',{detail:document.documentElement.lang}));
}
// The browser alone checks public GitHub releases. No station API or audio state.
function releaseNotice(){
 const repo='radiodeepunderground/RDU-Audio';
 const installed=document.querySelector('.rdu-version').textContent.split(' · ').pop();
 $('installedVersion').textContent='Lite · '+installed;
 const opt=$('autoUpdates'),button=$('checkUpdates'),link=$('releaseLink');
 const key='rdu.lite.releases.',day=86400000;
 function read(name){try{return localStorage.getItem(key+name)}catch{return null}}
 function write(name,value){try{localStorage.setItem(key+name,value)}catch{}}
 function parts(tag){
   const m=typeof tag==='string' && /^v(\d{1,6})\.(\d{1,6})\.(\d{1,6})(?:-beta\.(\d{1,6}))?(?:-installer\.(\d{1,6}))?$/.exec(tag);
   return m && [+m[1],+m[2],+m[3],m[4]===undefined?Infinity:+m[4],+(m[5]||0)];
 }
 function newer(a,b){
   const x=parts(a),y=parts(b);
   if(!x||!y)return false;
   for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]>y[i];
   return false;
 }
 let latest=null,state='idle',last=0;
 opt.checked=read('enabled')==='1';
 function draw(){
   const available=newer(latest,installed);
   link.hidden=!available;
   if(available){
     link.href='https://github.com/'+repo+'/releases/tag/'+latest;
     link.textContent=T('Nouvelle version disponible','New version available')+' · '+latest;
   }
   $('updateStatus').textContent={
     idle:'',checking:T('Vérification…','Checking…'),
     failed:T('Vérification indisponible. Réessayer plus tard.','Check unavailable. Try again later.'),
     ready:available?'':T('Aucune version plus récente détectée.','No newer version found.')
   }[state];
   button.disabled=state==='checking';
 }
 async function check(){
   if(state==='checking')return;
   last=Date.now();state='checking';draw();
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);
   try{
     const response=await fetch('https://api.github.com/repos/'+repo+'/releases?per_page=30',{
       credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal:controller.signal
     });
     if(!response.ok)throw Error();
     const releases=await response.json();
     if(!Array.isArray(releases))throw Error();
     let best=null;
     for(const r of releases){
       if(r?.draft!==false || !r.published_at || !parts(r.tag_name))continue;
       if(!best || newer(r.tag_name,best))best=r.tag_name;
     }
     if(!best)throw Error();
     latest=best;state='ready';
   }catch{state='failed'}
   finally{
     clearTimeout(timer);
     if(opt.checked)write('cache',JSON.stringify({last,latest,state}));
     draw();
   }
 }
 function daily(){
   if(!opt.checked||document.hidden||state==='checking')return;
   let cached;
   try{cached=JSON.parse(read('cache'))}catch{}
   if(cached && Number.isFinite(cached.last) && cached.last>=last && cached.last<=Date.now()
      && ['ready','failed'].includes(cached.state) && (parts(cached.latest)||cached.state==='failed')){
     last=cached.last;latest=parts(cached.latest)?cached.latest:null;state=cached.state;draw();
   }
   if(Date.now()-last>=day || Date.now()<last)check();
 }
 opt.onchange=()=>{
   write('enabled',opt.checked?'1':'0');
   if(opt.checked)check();else write('cache','');
 };
 button.onclick=check;
 document.addEventListener('visibilitychange',daily);
 window.addEventListener('storage',e=>{
   if(e.key===key+'enabled'||e.key===null)opt.checked=read('enabled')==='1';
 });
 setInterval(daily,3600000);
 return {draw,daily};
}
const updates=releaseNotice();

const staticLabels=[...document.querySelectorAll('[data-en],[data-aria-en],[data-title-en]')].map(node=>{
 const {textContent,title}=node,ariaLabel=node.getAttribute('aria-label');
 return ()=>{
   if(node.dataset.en)node.textContent=T(textContent,node.dataset.en);
   if(node.dataset.ariaEn)node.setAttribute('aria-label',T(ariaLabel,node.dataset.ariaEn));
   if(node.dataset.titleEn)node.title=T(title,node.dataset.titleEn);
 };
});
function setLanguage(code,remember=true){
 if(!['en','fr'].includes(code))return;
 english=code==='en';
 if(remember)try{localStorage.setItem('rdu.language',code)}catch{}
 document.documentElement.lang=code;
 $('language').value=code;
 staticLabels.forEach(update=>update());
 $('role').textContent=T('Régie de test','Test console');
 $('selector').querySelector('[value=empty]').textContent=names.empty;
 $('notice').textContent=noticeText();
 updateSummary();
 const focus=document.activeElement.id;
 if(data && id && panel)display(false,true);
 else if(data)indicators(true);
 else {
   if(lockReason)showLock();
   else $('active').textContent=sessionEnded?T('Session interrompue','Session ended'):
     $('active').classList.contains('warn')?T('À vérifier','Check status'):T('Vérification…','Checking…');
   status();
 }
 if(focus==='ctl-fr' || focus==='ctl-en')$(focus)?.focus({preventScroll:true});
 syncDeep();
 monitor.translate();
 updates.draw();
 window.frameElement?.dispatchEvent(new CustomEvent('rdu-language',{detail:code}));
}
$('language').onchange=e=>setLanguage(e.target.value);
let preferred;
try{preferred=localStorage.getItem('rdu.language')}catch{}
const inherited=window.frameElement?.closest('[lang]')?.lang || navigator.language;
setLanguage(['en','fr'].includes(preferred)?preferred:/^fr(?:-|$)/i.test(inherited)?'fr':'en',false);
run(refresh);
updates.daily();
setInterval(()=>{if(panel)poll()},400);
setInterval(()=>{if(!panel)poll()},3500);
window.addEventListener('pageshow',poll);
