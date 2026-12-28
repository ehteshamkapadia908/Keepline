/* Keepline tools: CEO to-do list + timers (loop, sound, push). Needs window.KLAPI from app.js. */
(function(){
"use strict";
var A=window.KLAPI;if(!A||window.KLT)return;
var h=A.h;
var T={timers:[],todos:[],skew:0,ac:null,tk:null,inited:false,ch:null,open:false,ctab:"ck",f:{min:10,label:"",loop:false},rings:[],alarm:null,title0:"",showDone:false,dirty:0,noteT:null,obs:null};
var P={
 clock:'<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4.2l2.6 1.6M9.5 2.5h5M12 6V2.5"/>',
 todo:'<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="m8.5 12.3 2.5 2.6 4.6-5.2"/>',
 x:'<path d="M6 6l12 12M18 6 6 18"/>',
 check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
 stop:'<rect x="6.5" y="6.5" width="11" height="11" rx="2.5"/>',
 play:'<path d="M8 5.5v13l10.5-6.5z"/>',
 loop:'<path d="M17 3l3 3-3 3M4 11V9.5A3.5 3.5 0 0 1 7.5 6H20M7 21l-3-3 3-3M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4"/>'
};
function svg(n,s){s=s||18;return '<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+P[n]+'</svg>'}
function db(){return A.sb}
function el(id){return document.getElementById(id)}
function ceo(){return A.S.role==="ceo"}
function p2(n){return (n<10?"0":"")+n}
function nowMs(){return Date.now()+T.skew}
function fmt(sec){sec=Math.max(0,Math.ceil(sec-1e-6));var hh=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;return (hh?hh+":"+p2(m):m)+":"+p2(s)}
function durText(s){if(s%3600===0)return (s/3600)+(s===3600?" hour":" hours");if(s%60===0)return (s/60)+" min";return s+" sec"}
function startMs(t){return Date.parse(t.started_at)}
function elapsed(t){return (nowMs()-startMs(t))/1000}
function cyc(t){return Math.floor(elapsed(t)/t.secs)}
function remain(t){var e=elapsed(t);return t.loop?t.secs-(((e%t.secs)+t.secs)%t.secs):Math.max(0,t.secs-e)}
function running(t){return t.status==="running"}
function todayISO(){var d=new Date();return d.getFullYear()+"-"+p2(d.getMonth()+1)+"-"+p2(d.getDate())}
var MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function dayDiff(iso){return Math.round((Date.parse(iso+"T00:00:00")-Date.parse(todayISO()+"T00:00:00"))/864e5)}
function dlab(iso){var n=dayDiff(iso),d=new Date(iso+"T00:00:00"),s=d.getDate()+" "+MON[d.getMonth()];return n<0?"Overdue \u00b7 "+s:(n===0?"Today":(n===1?"Tomorrow":s))}

/* ---------- audio ---------- */
function ac(){
  if(!T.ac){var C=window.AudioContext||window.webkitAudioContext;if(!C)return null;try{T.ac=new C()}catch(e){return null}}
  return T.ac;
}
function audioOn(){return !!T.ac&&T.ac.state==="running"}
function beepAt(a,when,f,dur,nodes){
  var o=a.createOscillator(),g=a.createGain();o.type="sine";o.frequency.value=f;
  g.gain.setValueAtTime(0.0001,when);g.gain.exponentialRampToValueAtTime(0.4,when+0.02);g.gain.exponentialRampToValueAtTime(0.0001,when+dur);
  o.connect(g);g.connect(a.destination);o.start(when);o.stop(when+dur+0.05);
  if(nodes){nodes.push(o);o.onended=function(){var i=nodes.indexOf(o);if(i>-1)nodes.splice(i,1)}}
}
function pattern(a,when,nodes,n){for(var g=0;g<(n||3);g++){var b=when+g*1.2;beepAt(a,b,880,.16,nodes);beepAt(a,b+.24,880,.16,nodes);beepAt(a,b+.48,1175,.3,nodes)}}
function ringTime(t,k){return startMs(t)+k*t.secs*1000}
/* sound is queued on the audio clock ahead of time, so it still rings on time in a background tab */
function sched(t){
  var a=T.ac;if(!a||a.state!=="running"||!running(t))return;
  if(!t._nodes)t._nodes=[];
  var cur=cyc(t),from=Math.max(t._sch||0,cur)+1,to=t.loop?cur+10:1;
  for(var k=from;k<=to;k++){var d=(ringTime(t,k)-nowMs())/1000;if(d<-1)continue;pattern(a,a.currentTime+Math.max(d,0),t._nodes,t.kind==="hourly"?1:3);t._sch=k}
}
function unsched(t){(t._nodes||[]).slice().forEach(function(o){try{o.stop()}catch(e){}});t._nodes=[];t._sch=0}
function schedAll(){T.timers.forEach(sched)}
function unlock(){
  var a=ac();if(!a)return;
  if(a.state==="running")return;
  try{var p=a.resume();if(p&&p.then)p.then(schedAll)}catch(e){}
}

/* ---------- timers ---------- */
function loadPre(){try{var v=JSON.parse(localStorage.getItem("kl_tpre")||"[]");return Array.isArray(v)?v:[]}catch(e){return[]}}
function savePre(v){try{localStorage.setItem("kl_tpre",JSON.stringify(v.slice(0,8)))}catch(e){}}
async function loadTimers(){
  if(!db())return;
  var rs=await Promise.all([db().from("timers").select("*").eq("status","running").order("id",{ascending:false}),db().from("timers").select("*").eq("kind","timer").neq("status","running").order("id",{ascending:false}).limit(8)]);
  if(rs[0].error||rs[1].error)return;
  var old={};T.timers.forEach(function(t){old[t.id]=t});
  T.timers=(rs[0].data||[]).concat(rs[1].data||[]).map(function(row){var o=old[row.id];row._seen=o?o._seen:cyc(row);row._sch=o?o._sch:0;row._nodes=o?o._nodes:[];return row});
  Object.keys(old).forEach(function(id){var n=T.timers.filter(function(t){return String(t.id)===id})[0];if(!n||(!running(n)&&running(old[id])&&n.status==="stopped"))unsched(old[id])});
  if(audioOn())schedAll();
  paintAll();
}
function hourRow(){return T.timers.filter(function(t){return t.kind==="hourly"&&running(t)})[0]}
async function hourToggle(){
  var h0=hourRow();unlock();
  if(h0){T.timers=T.timers.filter(function(x){return x!==h0});unsched(h0);paintAll();var d0=await db().from("timers").delete().eq("id",h0.id);if(d0.error){A.toast("Could not turn it off.");loadTimers()}else A.toast("Hourly chime is off.");return}
  var d=new Date();d.setMinutes(0,0,0);
  var r=await db().from("timers").insert({secs:3600,loop:true,kind:"hourly",label:"Hourly chime",started_at:new Date(d.getTime()-T.skew).toISOString()}).select().single();
  if(r.error){A.toast("Could not turn it on: "+r.error.message);return}
  var row=r.data;row._seen=cyc(row);row._sch=0;row._nodes=[];T.timers.unshift(row);sched(row);paintAll();A.toast("Hourly chime is on. It rings at the start of every hour.");
}
async function tStart(){
  var mins=T.f.min;if(!(mins>0)){A.toast("Enter the minutes first.");return}
  var secs=Math.round(mins*60);if(secs<10||secs>86400){A.toast("Pick between 10 seconds and 24 hours.");return}
  unlock();var t0=Date.now();
  var r=await db().from("timers").insert({kind:"timer",secs:secs,label:(T.f.label||"").trim().slice(0,60),loop:!!T.f.loop}).select().single();
  if(r.error){A.toast("Could not start the timer: "+r.error.message);return}
  var row=r.data;T.skew=Date.parse(row.started_at)-(t0+Date.now())/2;
  row._seen=0;row._sch=0;row._nodes=[];T.timers.unshift(row);
  sched(row);paintAll();tick();A.toast("Timer started.");
}
async function tStop(id){
  var t=T.timers.filter(function(x){return x.id===id})[0];if(!t)return;
  t.status="stopped";unsched(t);paintAll();tick();
  var r=await db().from("timers").update({status:"stopped"}).eq("id",id);
  if(r.error){A.toast("Could not stop it: "+r.error.message);loadTimers()}
}
async function tDel(id){
  T.timers=T.timers.filter(function(x){return x.id!==id});paintAll();
  var r=await db().from("timers").delete().eq("id",id);if(r.error){A.toast("Could not remove it.");loadTimers()}
}
async function tClear(){
  T.timers=T.timers.filter(running);paintAll();
  var r=await db().from("timers").delete().neq("status","running");if(r.error)loadTimers()
}
function tAgain(id){
  var t=T.timers.filter(function(x){return x.id===id})[0];if(!t)return;
  T.f.min=t.secs/60;T.f.label=t.label||"";T.f.loop=!!t.loop;tStart();
}
function chimeNote(t,c,played,late){
  var d=new Date(startMs(t)+c*3600000);var hh=d.getHours(),ap=hh>=12?"PM":"AM";hh=hh%12||12;
  var n=el("tlnote");if(n){n.innerHTML=svg("clock",16)+'<span>'+hh+':'+p2(d.getMinutes())+' '+ap+' \u00b7 Hourly chime</span><button data-tl="note-x" aria-label="Dismiss">'+svg("x",13)+'</button>';n.hidden=false;clearTimeout(T.noteT);T.noteT=setTimeout(function(){n.hidden=true},15000)}
  var a=T.ac;if(a&&a.state==="running"&&late<8&&!played)pattern(a,a.currentTime+.05,null,1);
  if(navigator.vibrate){try{navigator.vibrate([200,100,200])}catch(e){}}
}
function fire(t,c){
  var late=elapsed(t)-c*t.secs,played=(t._sch||0)>=c;
  if(t.kind==="hourly"){chimeNote(t,c,played,late);return}
  T.rings=T.rings.filter(function(r){return r.id!==t.id});
  T.rings.unshift({id:t.id,label:t.label,secs:t.secs,loop:t.loop});
  renderRing();
  if(!T.title0)T.title0=document.title||"Keepline";document.title="\u23F0 Timer done \u2014 Keepline";
  if(navigator.vibrate){try{navigator.vibrate([300,150,300,150,600])}catch(e){}}
  var a=T.ac;
  if(a&&a.state==="running"&&late<8){
    if(!played)pattern(a,a.currentTime+.05);
    clearInterval(T.alarm);var n=0;
    T.alarm=setInterval(function(){if(!T.rings.length||++n>7){clearInterval(T.alarm);T.alarm=null;return}pattern(a,a.currentTime+.05)},4200);
  }
  if(document.hidden&&!A.S.pushOn&&window.Notification&&Notification.permission==="granted"&&navigator.serviceWorker){
    navigator.serviceWorker.ready.then(function(reg){reg.showNotification("Timer done"+(t.label?": "+t.label:""),{body:durText(t.secs)+(t.loop?" timer is looping":" timer finished"),icon:"icon-192.png",tag:"timer-"+t.id,renotify:true,requireInteraction:true,vibrate:[300,150,300,150,600]})}).catch(function(){});
  }
}
function dismiss(){
  T.rings=[];clearInterval(T.alarm);T.alarm=null;
  if(T.title0){document.title=T.title0;T.title0=""}
  renderRing();
}
function renderRing(){
  var o=el("tring");
  if(!T.rings.length){if(o)o.remove();return}
  if(!o){o=document.createElement("div");o.id="tring";document.body.appendChild(o)}
  var r=T.rings[0],more=T.rings.length-1;
  o.innerHTML='<div class="tringc" role="alertdialog" aria-label="Timer finished"><div class="tringic">'+svg("clock",30)+'</div><b>Time is up</b><p>'+(r.label?h(r.label)+" \u00b7 ":"")+h(durText(r.secs))+(r.loop?" \u00b7 looping":"")+'</p>'+(more?'<small>+'+more+' more finished</small>':'')
   +'<div class="tringb"><button class="btn accent" data-tl="ring-ok">OK</button>'+(r.loop?'<button class="btn ghost" data-tl="ring-stop" data-id="'+r.id+'">Stop loop</button>':'')+'</div></div>';
}

/* ---------- to-do ---------- */
async function loadTodos(){
  if(!db()||!ceo())return;
  var r=await db().from("todos").select("*").order("id",{ascending:true}).limit(500);
  if(r.error)return;T.todos=r.data||[];paintTodo();
}
async function tdAdd(){
  var i=el("td-in"),d=el("td-due");if(!i)return;var v=i.value.trim();if(!v){i.focus();return}
  i.value="";var due=d&&d.value?d.value:null;
  var r=await db().from("todos").insert({body:v.slice(0,300),due:due}).select().single();
  if(r.error){i.value=v;A.toast("Could not add the task: "+r.error.message);return}
  T.todos.push(r.data);paintTodo();i.focus();
}
async function tdTick(id){
  var t=T.todos.filter(function(x){return x.id===id})[0];if(!t)return;
  var nd=!t.done;t.done=nd;t.done_at=nd?new Date().toISOString():null;paintTodo();
  var r=await db().from("todos").update({done:nd,done_at:t.done_at}).eq("id",id);
  if(r.error){A.toast("Could not save that.");loadTodos()}
}
async function tdDel(id){
  T.todos=T.todos.filter(function(x){return x.id!==id});paintTodo();
  var r=await db().from("todos").delete().eq("id",id);if(r.error){A.toast("Could not delete it.");loadTodos()}
}
async function tdClear(){
  T.todos=T.todos.filter(function(x){return !x.done});paintTodo();
  var r=await db().from("todos").delete().eq("done",true);if(r.error)loadTodos()
}
function tdItem(t){
  var chip="";if(t.due&&!t.done){var n=dayDiff(t.due);chip='<small class="tdchip'+(n<0?" late":(n===0?" now":""))+'">'+h(dlab(t.due))+'</small>'}
  return '<div class="ckit tdi'+(t.done?" done":"")+'"><button class="ckbox'+(t.done?" on":"")+'" data-tl="td-tick" data-id="'+t.id+'" aria-label="'+(t.done?"Mark as not done":"Mark as done")+'">'+(t.done?svg("check",14):"")+'</button><div class="ckt"><span>'+h(t.body)+'</span>'+chip+'</div><button class="ckflagbtn" data-tl="td-del" data-id="'+t.id+'" aria-label="Delete task">'+svg("x",15)+'</button></div>';
}
function todoListHTML(){
  var open=T.todos.filter(function(t){return !t.done}).sort(function(a,b){var x=a.due||"9999",y=b.due||"9999";return x<y?-1:(x>y?1:a.id-b.id)});
  var done=T.todos.filter(function(t){return t.done}).sort(function(a,b){return (b.done_at||"")<(a.done_at||"")?-1:1});
  var out=open.length?open.map(tdItem).join(""):'<div class="nempty">'+svg("todo",24)+'<b>'+(done.length?"All done":"Nothing on your list")+'</b><span>Add a task above. Only you can see this list.</span></div>';
  if(done.length){out+='<div class="tdh"><button class="tdtog" data-tl="td-tog">Completed ('+done.length+') '+(T.showDone?"\u25B4":"\u25BE")+'</button>'+(T.showDone?'<button class="tdtog red" data-tl="td-clear">Clear completed</button>':'')+'</div>'+(T.showDone?done.map(tdItem).join(""):"")}
  return out;
}

/* ---------- timer list ---------- */
function cardHTML(t){
  var live=running(t),lbl=t.label?h(t.label):h(durText(t.secs));
  return '<div class="tlcard'+(live?"":" fin")+'"><div class="tlc1"><b>'+lbl+'</b><small>'+(t.label?h(durText(t.secs))+" \u00b7 ":"")+(t.loop?"loops":"one time")+'</small></div>'
   +(live?'<div class="tlclock" data-tcd="'+t.id+'">'+fmt(remain(t))+'</div>':'<div class="tlclock fin">'+(t.status==="done"?"Done":"Stopped")+'</div>')
   +(live?'<div class="tlbar"><i data-tpg="'+t.id+'"></i></div>':'')
   +'<div class="tlacts">'+(live?'<button class="btn ghost small" data-tl="t-stop" data-id="'+t.id+'">'+svg("stop",14)+'Stop</button>':'<button class="btn ghost small" data-tl="t-again" data-id="'+t.id+'">'+svg("play",14)+'Run again</button><button class="ckflagbtn" data-tl="t-del" data-id="'+t.id+'" aria-label="Remove">'+svg("x",15)+'</button>')+'</div></div>';
}
function timerListHTML(){
  var all=T.timers.filter(function(t){return t.kind!=="hourly"});
  var run=all.filter(running),fin=all.filter(function(t){return !running(t)});
  var out=run.length?'<div class="tlh">Running</div>'+run.map(cardHTML).join(""):'';
  if(fin.length)out+='<div class="tlh">Finished <button class="tdtog red" data-tl="t-clear">Clear</button></div>'+fin.slice(0,5).map(cardHTML).join("");
  return out;
}
function startLbl(){var b=el("tl-startlbl");if(b){var m=T.f.min;b.textContent=m>0?"Start "+durText(Math.round(m*60)):"Start timer"}}
function chipsHTML(){
  var pr=[5,10,15,25,30,45,60],mine=loadPre();
  return pr.map(function(m){return '<button class="tlchip'+(T.f.min===m?" on":"")+'" data-tl="t-pre" data-m="'+m+'">'+m+' min</button>'}).join("")
   +mine.map(function(p,i){return '<span class="tlchip mine"><button data-tl="t-mine" data-i="'+i+'">'+h(p.l||durText(Math.round(p.m*60)))+(p.l?' \u00b7 '+h(durText(Math.round(p.m*60))):'')+(p.k?' \u00b7 loop':'')+'</button><button data-tl="t-minedel" data-i="'+i+'" aria-label="Remove preset">'+svg("x",12)+'</button></span>'}).join("");
}
function hourHTML(){var on=!!hourRow();return '<div class="tlsec tlhour"><div><b>Hourly chime</b><small>'+(on?"On. Rings at the start of every hour.":"Rings at the start of every hour.")+'</small></div><button class="tlsw'+(on?" on":"")+'" role="switch" aria-checked="'+on+'" aria-label="Hourly chime" data-tl="hour-toggle"><i></i></button></div>'}
function panelBody(){
  return '<div class="tlph"><b>Timers</b><button class="circ" data-tl="fab-close" aria-label="Close">'+svg("x",16)+'</button></div>'
   +'<div id="tlhour">'+hourHTML()+'</div>'
   +'<div class="tlsec tlform"><div><b>Focus timer</b><small>Time-box a task, like refreshing search results and deciding if a company is worth reaching out to.</small></div><div class="tlchips" id="tl-chips">'+chipsHTML()+'</div>'
   +'<div class="tlrow"><label>Minutes<input id="tl-min" type="number" inputmode="decimal" min="0.5" max="1440" step="any" value="'+(T.f.min>0?T.f.min:"")+'"></label><label class="grow">Label (optional)<input id="tl-label" type="text" maxlength="60" placeholder="Search results, company ideas..." value="'+h(T.f.label)+'"></label></div>'
   +'<label class="tlloop"><input id="tl-loop" type="checkbox"'+(T.f.loop?" checked":"")+'><span>'+svg("loop",16)+' Loop: ring again every time it ends</span></label>'
   +'<div class="tlbtns"><button class="btn accent" data-tl="t-start">'+svg("play",15)+'<span id="tl-startlbl"></span></button><button class="btn ghost small" data-tl="t-save">Save preset</button></div>'
   +(A.S.pushOn?'':'<p class="tlhint">Notifications are off on this device. Turn them on with the bell icon so timers can ring when this tab is closed.</p>')
   +'</div><div id="tlist">'+timerListHTML()+'</div>';
}
function todoBody(){
  return '<div class="tdadd"><input id="td-in" type="text" maxlength="300" placeholder="Add a task" autocomplete="off"><input id="td-due" type="date" aria-label="Due date"><button class="btn accent small" data-tl="td-add">Add</button></div><div id="tdlist">'+todoListHTML()+'</div>';
}
function paintPanel(){var p=el("tlpanel");if(!p)return;p.hidden=!T.open;if(T.open&&!p.dataset.on){p.innerHTML=panelBody();p.dataset.on="1";startLbl()}if(!T.open)p.dataset.on=""}
function paintAll(){
  var l=el("tlist");if(l)l.innerHTML=timerListHTML();
  var hs=el("tlhour");if(hs)hs.innerHTML=hourHTML();
  badges();
}
function paintTodo(){var l=el("tdlist");if(l)l.innerHTML=todoListHTML();var t=document.querySelector(".tltabs");if(t)t.innerHTML=tabsHTML();badges()}
function openCount(){return T.todos.filter(function(t){return !t.done}).length}
function setPanel(on){T.open=on;if(on){unlock();var p=el("tlpanel");if(p)p.dataset.on="";paintPanel();loadTimers()}else paintPanel();var f=document.querySelector(".tlfab");if(f)f.classList.toggle("open",on)}
function mount(){
  if(el("tlw"))return;
  var w=document.createElement("div");w.id="tlw";
  w.innerHTML='<div class="tlpanel" id="tlpanel" hidden></div><div class="tlnote" id="tlnote" hidden></div><button class="tlfab" data-tl="fab" aria-label="Timers" title="Timers">'+svg("clock",22)+'<span class="tlfablive"></span></button>';
  document.body.appendChild(w);
}
function unmount(){var w=el("tlw");if(w)w.remove();T.open=false}

/* ---------- to-do tab inside the checklist drawer (CEO) ---------- */
function tabsHTML(){var n=openCount();return '<button class="'+(T.ctab==="todo"?"on":"")+'" data-tl="ctab" data-v="todo">My to-do'+(n?' <i class="tdn">'+n+'</i>':'')+'</button><button class="'+(T.ctab==="ck"?"on":"")+'" data-tl="ctab" data-v="ck">Checklist</button>'}
function setTab(w,tab){
  T.ctab=tab;w.classList.toggle("tdmode",tab==="todo");
  var t=w.querySelector(".tltabs");if(t)t.innerHTML=tabsHTML();
  var s=w.querySelector(".ndh small"),b=w.querySelector(".ndh b");
  if(tab==="todo"){if(s)s.dataset.o=s.dataset.o||s.textContent,s.textContent="Only you can see this";if(b)b.dataset.o=b.dataset.o||b.textContent,b.textContent="My to-do"}
  else{if(s&&s.dataset.o)s.textContent=s.dataset.o;if(b&&b.dataset.o)b.textContent=b.dataset.o}
  if(tab==="todo"){loadTodos();setTimeout(function(){var i=el("td-in");if(i&&window.innerWidth>700)i.focus()},120)}
}
function decorate(w){
  var dh=w.querySelector(".ndh"),cb=w.querySelector(".ckbody");if(!dh||!cb)return;
  var tabs=document.createElement("div");tabs.className="tltabs";dh.insertAdjacentElement("afterend",tabs);
  var tb=document.createElement("div");tb.className="ndb tdbody";tb.innerHTML=todoBody();cb.insertAdjacentElement("afterend",tb);
  setTab(w,T.ctab);
}
function watchCk(){
  if(T.obs||!ceo())return;
  T.obs=new MutationObserver(function(){var w=el("ckdraw");if(w&&!w.dataset.tlx&&ceo()){w.dataset.tlx="1";decorate(w)}});
  T.obs.observe(document.body,{childList:true});
}

/* ---------- header bits ---------- */
function badges(){
  var run=T.timers.filter(function(t){return t.kind!=="hourly"&&running(t)&&(t.loop||cyc(t)<1)}),nearest=null;
  run.forEach(function(t){var r=remain(t);if(nearest===null||r<nearest)nearest=r});
  var tl=document.querySelector(".tlfablive");if(tl){var s=nearest===null?"":fmt(nearest);if(tl.textContent!==s)tl.textContent=s}
  var tb=document.querySelector(".tlfab");if(tb){tb.classList.toggle("run",nearest!==null);tb.classList.toggle("hr",!!hourRow())}
  if(ceo()){
    var ck=document.querySelector(".tbell.tck");
    if(ck){var tdb=ck.querySelector(".tdbadge");if(!tdb){tdb=document.createElement("i");tdb.className="nbadge tdbadge";ck.appendChild(tdb)}
      var n=T.todos.filter(function(t){return !t.done&&t.due&&dayDiff(t.due)<=0}).length,v=n?(n>9?"9+":String(n)):"";if(tdb.textContent!==v)tdb.textContent=v}
  }
}
function tick(){
  T.timers.forEach(function(t){
    if(!running(t))return;
    var c=cyc(t);
    if(c>t._seen){t._seen=c;fire(t,c)}
    if(!t.loop&&c>=1){t.status="done";T.dirty=1;return}
    var rm=remain(t);
    var n=document.querySelector('[data-tcd="'+t.id+'"]');if(n){var s=fmt(rm);if(n.textContent!==s)n.textContent=s}
    var pg=document.querySelector('[data-tpg="'+t.id+'"]');if(pg)pg.style.width=Math.min(100,Math.max(0,(1-rm/t.secs)*100)).toFixed(1)+"%";
    if(t.loop&&audioOn()&&((t._sch||0)-c)<5)sched(t);
  });
  if(T.dirty){T.dirty=0;paintAll()}
  badges();
}
function sub(){
  if(T.ch||!db()||!db().channel)return;
  var a,b;
  T.ch=db().channel("kt")
   .on("postgres_changes",{event:"*",schema:"public",table:"timers"},function(){clearTimeout(a);a=setTimeout(loadTimers,300)})
   .on("postgres_changes",{event:"*",schema:"public",table:"todos"},function(){clearTimeout(b);b=setTimeout(loadTodos,300)})
   .subscribe();
}
function init(){
  if(T.inited||!A.S.role)return;T.inited=true;
  mount();watchCk();
  loadTimers().catch(function(){});if(ceo())loadTodos().catch(function(){});
  sub();clearInterval(T.tk);T.tk=setInterval(tick,500);
}
function reset(){
  T.inited=false;clearInterval(T.tk);T.tk=null;clearInterval(T.alarm);T.alarm=null;
  T.timers.forEach(unsched);T.timers=[];T.todos=[];T.rings=[];
  if(T.ch&&db()){try{db().removeChannel(T.ch)}catch(e){}}T.ch=null;
  if(T.obs){T.obs.disconnect();T.obs=null}
  var o=el("tring");if(o)o.remove();unmount();
  if(T.title0){document.title=T.title0;T.title0=""}
}
window.KLT={init:init,reset:reset,btns:function(){return ""}};

/* ---------- events ---------- */
["pointerdown","click","touchend","keydown"].forEach(function(ev){document.addEventListener(ev,function(){if(T.inited)unlock()},{passive:true})});
document.addEventListener("click",function(e){
  var tg=e.target;
  if(T.open&&tg.closest&&!tg.closest("#tlw")&&!tg.closest("#tring"))setPanel(false);
  var b=tg.closest?tg.closest("[data-tl]"):null;if(!b)return;
  var a=b.getAttribute("data-tl"),id=+b.getAttribute("data-id")||0;
  if(a==="fab"){setPanel(!T.open);return}
  if(a==="fab-close"){setPanel(false);return}
  if(a==="note-x"){var n=el("tlnote");if(n)n.hidden=true;return}
  if(a==="hour-toggle"){hourToggle();return}
  if(a==="ctab"){var w=el("ckdraw");if(w)setTab(w,b.getAttribute("data-v"));return}
  if(a==="ring-ok"){dismiss();return}
  if(a==="ring-stop"){tStop(id);dismiss();return}
  if(a==="t-start"){tStart();return}
  if(a==="t-stop"){tStop(id);return}
  if(a==="t-again"){tAgain(id);return}
  if(a==="t-del"){tDel(id);return}
  if(a==="t-clear"){tClear();return}
  if(a==="t-pre"){T.f.min=+b.getAttribute("data-m");var m=el("tl-min");if(m)m.value=T.f.min;var c=el("tl-chips");if(c)c.innerHTML=chipsHTML();startLbl();return}
  if(a==="t-mine"){var p=loadPre()[+b.getAttribute("data-i")];if(!p)return;T.f.min=p.m;T.f.label=p.l||"";T.f.loop=!!p.k;var pp=el("tlpanel");if(pp)pp.dataset.on="";paintPanel();return}
  if(a==="t-minedel"){var v=loadPre();v.splice(+b.getAttribute("data-i"),1);savePre(v);var c2=el("tl-chips");if(c2)c2.innerHTML=chipsHTML();return}
  if(a==="t-save"){
    if(!(T.f.min>0)){A.toast("Enter the minutes first.");return}
    var v2=loadPre();v2=v2.filter(function(x){return !(x.m===T.f.min&&(x.l||"")===(T.f.label||"").trim()&&!!x.k===!!T.f.loop)});
    v2.unshift({m:T.f.min,l:(T.f.label||"").trim().slice(0,30),k:!!T.f.loop});savePre(v2);
    var c3=el("tl-chips");if(c3)c3.innerHTML=chipsHTML();A.toast("Preset saved.");return}
  if(a==="td-add"){tdAdd();return}
  if(a==="td-tick"){tdTick(id);return}
  if(a==="td-del"){tdDel(id);return}
  if(a==="td-tog"){T.showDone=!T.showDone;paintTodo();return}
  if(a==="td-clear"){tdClear();return}
});
document.addEventListener("keydown",function(e){
  if(e.key==="Escape"){if(T.rings.length)dismiss();else if(T.open)setPanel(false);return}
  var t=e.target;if(!t||!t.id)return;
  if(e.key==="Enter"&&t.id==="td-in"){e.preventDefault();tdAdd()}
  if(e.key==="Enter"&&(t.id==="tl-min"||t.id==="tl-label")){e.preventDefault();tStart()}
});
document.addEventListener("input",function(e){
  var t=e.target;if(!t||!t.id)return;
  if(t.id==="tl-min"){T.f.min=parseFloat(t.value)||0;startLbl();var c=el("tl-chips");if(c)c.innerHTML=chipsHTML()}
  else if(t.id==="tl-label")T.f.label=t.value;
});
document.addEventListener("change",function(e){if(e.target&&e.target.id==="tl-loop")T.f.loop=e.target.checked});
document.addEventListener("visibilitychange",function(){if(!document.hidden&&T.inited){loadTimers().catch(function(){});if(ceo())loadTodos().catch(function(){})}});
try{if(db()&&db().auth)db().auth.onAuthStateChange(function(ev){if(ev==="SIGNED_OUT")reset()})}catch(e){}

/* ---------- styles ---------- */
var css=''
+'.nbadge:empty{display:none}'
+'#tlw{position:fixed;right:18px;bottom:18px;z-index:70;display:flex;flex-direction:column;align-items:flex-end;gap:10px;pointer-events:none}'
+'#tlw>*{pointer-events:auto}'
+'.tlfab{display:inline-flex;align-items:center;gap:8px;height:52px;min-width:52px;padding:0 15px;border-radius:999px;border:0;background:#141414;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.25);cursor:pointer;font:inherit;font-weight:700;font-size:15px;justify-content:center;position:relative}'
+'.tlfab.run,.tlfab.open{background:#F26A1B}'
+'.tlfab.hr::after{content:"";position:absolute;top:8px;right:8px;width:8px;height:8px;border-radius:50%;background:#F26A1B;box-shadow:0 0 0 2px #141414}.tlfab.run.hr::after,.tlfab.open.hr::after{background:#fff;box-shadow:0 0 0 2px #F26A1B}'
+'.tlfablive{font-variant-numeric:tabular-nums}.tlfablive:empty{display:none}'
+'.tlpanel{width:340px;max-width:calc(100vw - 28px);max-height:min(74vh,620px);overflow:auto;background:#fff;border-radius:22px;box-shadow:0 18px 60px rgba(0,0,0,.22);padding:14px 16px 16px}'
+'.tlpanel[hidden],.tlnote[hidden]{display:none}'
+'.tlph{display:flex;align-items:center;justify-content:space-between;margin:0 0 10px}.tlph b{font-size:17px}'
+'.tlsec{background:#F6F6F4;border-radius:16px;padding:12px 14px;margin:0 0 10px}.tlsec b{font-size:14px}.tlsec small{display:block;font-size:12px;color:#8a8a85;line-height:1.4;margin-top:2px}'
+'.tlhour{display:flex;align-items:center;justify-content:space-between;gap:12px}'
+'.tlsw{flex:none;width:46px;height:28px;border-radius:999px;border:0;background:#D6D5D0;position:relative;cursor:pointer;padding:0;transition:background .15s}.tlsw i{position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:transform .15s;box-shadow:0 1px 3px rgba(0,0,0,.25)}.tlsw.on{background:#F26A1B}.tlsw.on i{transform:translateX(18px)}'
+'.tlform{display:flex;flex-direction:column;gap:10px}'
+'.tlnote{display:flex;align-items:center;gap:8px;background:#141414;color:#fff;border-radius:999px;padding:9px 10px 9px 14px;font-size:13px;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,.25)}.tlnote button{border:0;background:rgba(255,255,255,.16);color:#fff;border-radius:50%;width:22px;height:22px;display:grid;place-items:center;cursor:pointer;padding:0}'
+'.tlchips{display:flex;flex-wrap:wrap;gap:6px}'
+'.tlchip{border:1px solid #E4E3DF;background:#fff;color:inherit;border-radius:999px;padding:6px 11px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:4px}'
+'.tlchip.on{background:#F26A1B;border-color:#F26A1B;color:#fff}'
+'.tlchip.mine{padding:0;overflow:hidden;gap:0}.tlchip.mine button{border:0;background:none;font:inherit;font-weight:600;color:inherit;cursor:pointer;padding:6px 8px 6px 11px}.tlchip.mine button+button{padding:6px 10px 6px 4px;color:#8a8a85;display:grid;place-items:center}'
+'.tlrow{display:flex;gap:10px;flex-wrap:wrap}.tlrow label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600;color:#6b6b66;width:84px}.tlrow label.grow{flex:1;min-width:120px;width:auto}'
+'.tlrow input{border:1px solid #E4E3DF;border-radius:12px;padding:9px 11px;font:inherit;font-size:15px;background:#fff;color:#141414;width:100%}.tlrow input:focus,.tdadd input:focus{outline:none;border-color:#F26A1B}'
+'.tlloop{display:flex;align-items:center;gap:10px;font-size:13px;cursor:pointer}.tlloop input{width:18px;height:18px;accent-color:#F26A1B;flex:none}.tlloop span{display:inline-flex;align-items:center;gap:6px}'
+'.tlbtns{display:flex;gap:8px;align-items:center}.tlbtns .btn.accent{flex:1;justify-content:center}'
+'.tlhint{margin:0;font-size:12px;color:#8a8a85;line-height:1.45}'
+'.tlh{display:flex;align-items:center;justify-content:space-between;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#8a8a85;margin:12px 0 8px}'
+'.tlcard{border:1px solid #ECEBE7;border-radius:18px;padding:12px 14px;margin:0 0 10px;display:grid;grid-template-columns:1fr auto;gap:6px 12px;align-items:center}'
+'.tlcard.fin{opacity:.78}.tlc1 b{font-size:15px;display:block;word-break:break-word}.tlc1 small{font-size:12px;color:#8a8a85}'
+'.tlclock{font-size:28px;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.01em;text-align:right}.tlclock.fin{font-size:15px;color:#8a8a85}'
+'.tlbar{grid-column:1/-1;height:6px;border-radius:3px;background:#EFEEEA;overflow:hidden}.tlbar i{display:block;height:100%;width:0;background:#F26A1B;border-radius:3px}'
+'.tlacts{grid-column:1/-1;display:flex;gap:8px;align-items:center;justify-content:flex-end}'
+'.tltabs{display:flex;gap:6px;padding:0 22px 6px}.tltabs button{flex:1;border:0;background:#F1F0ED;color:#3a3a38;border-radius:999px;padding:9px 12px;font:inherit;font-size:14px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px}.tltabs button.on{background:#141414;color:#fff}.tltabs .tdn{font-style:normal;font-size:11px;background:#F26A1B;color:#fff;border-radius:9px;padding:0 6px;line-height:17px}.tltabs .tdn:empty,.tltabs .tdn.z{display:none}'
+'#ckdraw .tdbody{display:none}#ckdraw.tdmode .tdbody{display:block}#ckdraw.tdmode .ckbody{display:none}'
+'.tdadd{display:flex;gap:8px;margin:4px 0 14px;flex-wrap:wrap}.tdadd input[type=text]{flex:1;min-width:130px}'
+'.tdadd input{border:1px solid #E4E3DF;border-radius:12px;padding:10px 12px;font:inherit;font-size:14px;background:#fff;color:#141414;min-width:0}'
+'.tdi .ckt{display:flex;flex-direction:column;gap:3px;word-break:break-word}'
+'.tdchip{font-size:11px;font-weight:700;color:#6b6b66;background:#F1F0ED;border-radius:999px;padding:2px 8px;align-self:flex-start}.tdchip.now{background:#FFF1E8;color:#F26A1B}.tdchip.late{background:#FDECEA;color:#C0392B}'
+'.tdh{display:flex;justify-content:space-between;align-items:center;margin:14px 0 6px}'
+'.tdtog{border:0;background:none;font:inherit;font-size:12px;font-weight:700;color:#6b6b66;cursor:pointer;padding:4px 0}.tdtog.red{color:#C0392B}'
+'#tring{position:fixed;inset:0;z-index:200;background:rgba(20,20,20,.45);display:grid;place-items:center;padding:20px}'
+'.tringc{background:#fff;border-radius:26px;padding:28px 26px 22px;max-width:340px;width:100%;text-align:center;box-shadow:0 30px 80px rgba(0,0,0,.3)}'
+'.tringic{width:64px;height:64px;border-radius:50%;background:#F26A1B;color:#fff;display:grid;place-items:center;margin:0 auto 12px;animation:tlshake .7s ease-in-out infinite}'
+'.tringc b{font-size:22px;display:block}.tringc p{margin:6px 0 4px;color:#6b6b66}.tringc small{color:#8a8a85}'
+'.tringb{display:flex;gap:8px;justify-content:center;margin-top:16px}.tringb .btn{flex:1;justify-content:center}'
+'@keyframes tlshake{0%,100%{transform:rotate(0)}20%{transform:rotate(-12deg)}40%{transform:rotate(12deg)}60%{transform:rotate(-8deg)}80%{transform:rotate(8deg)}}'
+'.frame{padding-bottom:96px}'
+'@media (max-width:700px){#tlw{right:12px;bottom:12px}.tlpanel{width:calc(100vw - 24px)}}';
var st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
if(A.S.role){try{A.render()}catch(e){}init()}
})();
