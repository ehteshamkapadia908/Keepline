/* Keepline tools: CEO to-do list + timers (loop, sound, push). Needs window.KLAPI from app.js. */
(function(){
"use strict";
var A=window.KLAPI;if(!A||window.KLT)return;
var h=A.h;
var T={timers:[],todos:[],skew:0,ac:null,tk:null,inited:false,ch:null,kind:"",f:{min:10,label:"",loop:false},rings:[],alarm:null,title0:"",showDone:false,dirty:0};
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
function pattern(a,when,nodes){for(var g=0;g<3;g++){var b=when+g*1.2;beepAt(a,b,880,.16,nodes);beepAt(a,b+.24,880,.16,nodes);beepAt(a,b+.48,1175,.3,nodes)}}
function ringTime(t,k){return startMs(t)+k*t.secs*1000}
/* sound is queued on the audio clock ahead of time, so it still rings on time in a background tab */
function sched(t){
  var a=T.ac;if(!a||a.state!=="running"||!running(t))return;
  if(!t._nodes)t._nodes=[];
  var cur=cyc(t),from=Math.max(t._sch||0,cur)+1,to=t.loop?cur+10:1;
  for(var k=from;k<=to;k++){var d=(ringTime(t,k)-nowMs())/1000;if(d<-1)continue;pattern(a,a.currentTime+Math.max(d,0),t._nodes);t._sch=k}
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
  var r=await db().from("timers").select("*").order("id",{ascending:false}).limit(30);
  if(r.error)return;
  var old={};T.timers.forEach(function(t){old[t.id]=t});
  T.timers=(r.data||[]).map(function(row){var o=old[row.id];row._seen=o?o._seen:cyc(row);row._sch=o?o._sch:0;row._nodes=o?o._nodes:[];return row});
  Object.keys(old).forEach(function(id){var n=T.timers.filter(function(t){return String(t.id)===id})[0];if(!n||(!running(n)&&running(old[id])&&n.status==="stopped"))unsched(old[id])});
  if(audioOn())schedAll();
  paintList();
}
async function tStart(){
  var mins=T.f.min;if(!(mins>0)){A.toast("Enter the minutes first.");return}
  var secs=Math.round(mins*60);if(secs<10||secs>86400){A.toast("Pick between 10 seconds and 24 hours.");return}
  unlock();var t0=Date.now();
  var r=await db().from("timers").insert({secs:secs,label:(T.f.label||"").trim().slice(0,60),loop:!!T.f.loop}).select().single();
  if(r.error){A.toast("Could not start the timer: "+r.error.message);return}
  var row=r.data;T.skew=Date.parse(row.started_at)-(t0+Date.now())/2;
  row._seen=0;row._sch=0;row._nodes=[];T.timers.unshift(row);
  sched(row);paintList();tick();A.toast("Timer started.");
}
async function tStop(id){
  var t=T.timers.filter(function(x){return x.id===id})[0];if(!t)return;
  t.status="stopped";unsched(t);paintList();tick();
  var r=await db().from("timers").update({status:"stopped"}).eq("id",id);
  if(r.error){A.toast("Could not stop it: "+r.error.message);loadTimers()}
}
async function tDel(id){
  T.timers=T.timers.filter(function(x){return x.id!==id});paintList();
  var r=await db().from("timers").delete().eq("id",id);if(r.error){A.toast("Could not remove it.");loadTimers()}
}
async function tClear(){
  T.timers=T.timers.filter(running);paintList();
  var r=await db().from("timers").delete().neq("status","running");if(r.error)loadTimers()
}
function tAgain(id){
  var t=T.timers.filter(function(x){return x.id===id})[0];if(!t)return;
  T.f.min=t.secs/60;T.f.label=t.label||"";T.f.loop=!!t.loop;tStart();
}
function fire(t,c){
  var late=elapsed(t)-c*t.secs,played=(t._sch||0)>=c;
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
  if(r.error)return;T.todos=r.data||[];paintList();
}
async function tdAdd(){
  var i=el("td-in"),d=el("td-due");if(!i)return;var v=i.value.trim();if(!v){i.focus();return}
  i.value="";var due=d&&d.value?d.value:null;
  var r=await db().from("todos").insert({body:v.slice(0,300),due:due}).select().single();
  if(r.error){i.value=v;A.toast("Could not add the task: "+r.error.message);return}
  T.todos.push(r.data);paintList();i.focus();
}
async function tdTick(id){
  var t=T.todos.filter(function(x){return x.id===id})[0];if(!t)return;
  var nd=!t.done;t.done=nd;t.done_at=nd?new Date().toISOString():null;paintList();
  var r=await db().from("todos").update({done:nd,done_at:t.done_at}).eq("id",id);
  if(r.error){A.toast("Could not save that.");loadTodos()}
}
async function tdDel(id){
  T.todos=T.todos.filter(function(x){return x.id!==id});paintList();
  var r=await db().from("todos").delete().eq("id",id);if(r.error){A.toast("Could not delete it.");loadTodos()}
}
async function tdClear(){
  T.todos=T.todos.filter(function(x){return !x.done});paintList();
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
  var run=T.timers.filter(running),fin=T.timers.filter(function(t){return !running(t)});
  var out=run.length?'<div class="tlh">Running</div>'+run.map(cardHTML).join(""):'<div class="nempty">'+svg("clock",24)+'<b>No timer running</b><span>Pick a time above and press Start.</span></div>';
  if(fin.length)out+='<div class="tlh">Finished <button class="tdtog red" data-tl="t-clear">Clear</button></div>'+fin.slice(0,6).map(cardHTML).join("");
  return out;
}
function startLbl(){var b=el("tl-startlbl");if(b){var m=T.f.min;b.textContent=m>0?"Start "+durText(Math.round(m*60)):"Start timer"}}
function chipsHTML(){
  var pr=[5,10,15,25,30,45,60],mine=loadPre();
  return pr.map(function(m){return '<button class="tlchip'+(T.f.min===m?" on":"")+'" data-tl="t-pre" data-m="'+m+'">'+m+' min</button>'}).join("")
   +mine.map(function(p,i){return '<span class="tlchip mine"><button data-tl="t-mine" data-i="'+i+'">'+h(p.l||durText(Math.round(p.m*60)))+(p.l?' \u00b7 '+h(durText(Math.round(p.m*60))):'')+(p.k?' \u00b7 loop':'')+'</button><button data-tl="t-minedel" data-i="'+i+'" aria-label="Remove preset">'+svg("x",12)+'</button></span>'}).join("");
}
function timerBody(){
  return '<div class="tlform"><div class="tlchips" id="tl-chips">'+chipsHTML()+'</div>'
   +'<div class="tlrow"><label>Minutes<input id="tl-min" type="number" inputmode="decimal" min="0.5" max="1440" step="any" value="'+(T.f.min>0?T.f.min:"")+'"></label><label class="grow">Label (optional)<input id="tl-label" type="text" maxlength="60" placeholder="Deep work, call prep..." value="'+h(T.f.label)+'"></label></div>'
   +'<label class="tlloop"><input id="tl-loop" type="checkbox"'+(T.f.loop?" checked":"")+'><span>'+svg("loop",16)+' Loop: ring again and again every time it ends</span></label>'
   +'<div class="tlbtns"><button class="btn accent" data-tl="t-start">'+svg("play",15)+'<span id="tl-startlbl"></span></button><button class="btn ghost small" data-tl="t-save">Save as preset</button></div>'
   +(A.S.pushOn?'':'<p class="tlhint">Notifications are off on this device. Turn them on with the bell icon so a timer can ring when this tab is closed.</p>')
   +'</div><div id="tlist">'+timerListHTML()+'</div>';
}
function todoBody(){
  return '<div class="tdadd"><input id="td-in" type="text" maxlength="300" placeholder="Add a task, press Enter" autocomplete="off"><input id="td-due" type="date" aria-label="Due date"><button class="btn accent small" data-tl="td-add">Add</button></div><div id="tlist">'+todoListHTML()+'</div>';
}
function paint(){var b=document.querySelector("#tldraw .tlbody");if(!b)return;b.innerHTML=T.kind==="todo"?todoBody():timerBody();if(T.kind==="timer")startLbl()}
function paintList(){
  var l=el("tlist");if(l){var a=document.activeElement;if(a&&l.contains(a)&&/INPUT|TEXTAREA/.test(a.tagName))return;l.innerHTML=T.kind==="todo"?todoListHTML():timerListHTML()}
  badges();
}
function openDrawer(kind){
  if(kind==="todo"&&!ceo())return;
  closeDrawer(true);["ckdraw","ndraw","nwrap"].forEach(function(i){var o=el(i);if(o)o.remove()});
  T.kind=kind;unlock();
  var w=document.createElement("div");w.id="tldraw";
  w.innerHTML='<div class="nscrim" data-tl="close"></div><aside class="ndrawer" role="dialog" aria-modal="true" aria-label="'+(kind==="todo"?"To-do list":"Timer")+'"><div class="ndh"><span class="nic big">'+svg(kind==="todo"?"todo":"clock",20)+'</span><div><small>'+(kind==="todo"?"Only you can see this":"Rings even when this tab is closed")+'</small><b>'+(kind==="todo"?"My to-do list":"Timer")+'</b></div><button class="circ" data-tl="close" aria-label="Close">'+svg("x",17)+'</button></div><div class="ndb tlbody"></div></aside>';
  document.body.appendChild(w);paint();
  requestAnimationFrame(function(){w.classList.add("on")});
  if(kind==="timer")loadTimers();else{loadTodos();setTimeout(function(){var i=el("td-in");if(i&&window.innerWidth>700)i.focus()},260)}
}
function closeDrawer(now){var w=el("tldraw");if(!w)return;T.kind="";if(now){w.remove();return}w.classList.remove("on");setTimeout(function(){w.remove()},230)}

/* ---------- header bits ---------- */
function badges(){
  var run=T.timers.filter(function(t){return running(t)&&(t.loop||cyc(t)<1)}),nearest=null;
  run.forEach(function(t){var r=remain(t);if(nearest===null||r<nearest)nearest=r});
  var tl=document.querySelector(".tmrlive");if(tl){var s=nearest===null?"":fmt(nearest);if(tl.textContent!==s)tl.textContent=s}
  var tb=document.querySelector(".tbell.tmr");if(tb)tb.classList.toggle("on",nearest!==null);
  var tdb=document.querySelector(".tdbadge");
  if(tdb){var n=T.todos.filter(function(t){return !t.done&&t.due&&dayDiff(t.due)<=0}).length,v=n?(n>9?"9+":String(n)):"";if(tdb.textContent!==v)tdb.textContent=v}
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
  if(T.dirty){T.dirty=0;paintList()}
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
  loadTimers().catch(function(){});if(ceo())loadTodos().catch(function(){});
  sub();clearInterval(T.tk);T.tk=setInterval(tick,500);
}
function reset(){
  T.inited=false;clearInterval(T.tk);T.tk=null;clearInterval(T.alarm);T.alarm=null;
  T.timers.forEach(unsched);T.timers=[];T.todos=[];T.rings=[];
  if(T.ch&&db()){try{db().removeChannel(T.ch)}catch(e){}}T.ch=null;
  var o=el("tring");if(o)o.remove();closeDrawer(true);
  if(T.title0){document.title=T.title0;T.title0=""}
}
function btns(isCeo){
  return (isCeo?'<button class="tbell tdo" data-tl="todo" aria-label="My to-do list" title="My to-do list">'+svg("todo",18)+'<i class="nbadge tdbadge"></i></button>':'')
   +'<button class="tbell tmr'+(isCeo?'':' solo')+'" data-tl="timer" aria-label="Timer" title="Timer">'+svg("clock",18)+'<span class="tmrlive"></span></button>';
}
window.KLT={btns:btns,init:init,reset:reset};

/* ---------- events ---------- */
["pointerdown","click","touchend","keydown"].forEach(function(ev){document.addEventListener(ev,function(){if(T.inited)unlock()},{passive:true})});
document.addEventListener("click",function(e){
  var b=e.target.closest?e.target.closest("[data-tl]"):null;if(!b)return;
  var a=b.getAttribute("data-tl"),id=+b.getAttribute("data-id")||0;
  if(a==="timer"){openDrawer("timer");return}
  if(a==="todo"){openDrawer("todo");return}
  if(a==="close"){closeDrawer();return}
  if(a==="ring-ok"){dismiss();return}
  if(a==="ring-stop"){tStop(id);dismiss();return}
  if(a==="t-start"){tStart();return}
  if(a==="t-stop"){tStop(id);return}
  if(a==="t-again"){tAgain(id);return}
  if(a==="t-del"){tDel(id);return}
  if(a==="t-clear"){tClear();return}
  if(a==="t-pre"){T.f.min=+b.getAttribute("data-m");var m=el("tl-min");if(m)m.value=T.f.min;var c=el("tl-chips");if(c)c.innerHTML=chipsHTML();startLbl();return}
  if(a==="t-mine"){var p=loadPre()[+b.getAttribute("data-i")];if(!p)return;T.f.min=p.m;T.f.label=p.l||"";T.f.loop=!!p.k;paint();return}
  if(a==="t-minedel"){var v=loadPre();v.splice(+b.getAttribute("data-i"),1);savePre(v);var c2=el("tl-chips");if(c2)c2.innerHTML=chipsHTML();return}
  if(a==="t-save"){
    if(!(T.f.min>0)){A.toast("Enter the minutes first.");return}
    var v2=loadPre();v2=v2.filter(function(x){return !(x.m===T.f.min&&(x.l||"")===(T.f.label||"").trim()&&!!x.k===!!T.f.loop)});
    v2.unshift({m:T.f.min,l:(T.f.label||"").trim().slice(0,30),k:!!T.f.loop});savePre(v2);
    var c3=el("tl-chips");if(c3)c3.innerHTML=chipsHTML();A.toast("Preset saved.");return}
  if(a==="td-add"){tdAdd();return}
  if(a==="td-tick"){tdTick(id);return}
  if(a==="td-del"){tdDel(id);return}
  if(a==="td-tog"){T.showDone=!T.showDone;paintList();return}
  if(a==="td-clear"){tdClear();return}
});
document.addEventListener("keydown",function(e){
  if(e.key==="Escape"){if(T.rings.length)dismiss();else if(el("tldraw"))closeDrawer();return}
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
+'.tbell.tdo,.tbell.tmr{margin-right:8px}'
+'.tbell.tmr.on{background:#FFF1E8;color:#F26A1B}'
+'.tmrlive{position:absolute;left:50%;top:100%;transform:translate(-50%,5px);font-size:11px;font-weight:700;background:#141414;color:#fff;padding:1px 7px;border-radius:9px;white-space:nowrap;font-variant-numeric:tabular-nums;z-index:3;pointer-events:none}'
+'.tmrlive:empty{display:none}'
+'#tldraw .nscrim{position:fixed;inset:0;z-index:80;background:rgba(20,20,20,.28);opacity:0;transition:opacity .2s}'
+'#tldraw.on .nscrim{opacity:1}#tldraw.on .ndrawer{transform:none}'
+'.tlform{background:#F6F6F4;border-radius:16px;padding:14px;margin:4px 0 14px;display:flex;flex-direction:column;gap:10px}'
+'.tlchips{display:flex;flex-wrap:wrap;gap:6px}'
+'.tlchip{border:1px solid #E4E3DF;background:#fff;color:inherit;border-radius:999px;padding:7px 12px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:4px}'
+'.tlchip.on{background:#F26A1B;border-color:#F26A1B;color:#fff}'
+'.tlchip.mine{padding:0;overflow:hidden;gap:0}.tlchip.mine button{border:0;background:none;font:inherit;font-weight:600;color:inherit;cursor:pointer;padding:7px 8px 7px 12px}.tlchip.mine button+button{padding:7px 10px 7px 4px;color:#8a8a85;display:grid;place-items:center}'
+'.tlrow{display:flex;gap:10px;flex-wrap:wrap}.tlrow label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600;color:#6b6b66;width:96px}.tlrow label.grow{flex:1;min-width:140px;width:auto}'
+'.tlrow input{border:1px solid #E4E3DF;border-radius:12px;padding:10px 12px;font:inherit;font-size:15px;background:#fff;color:#141414;width:100%}.tlrow input:focus,.tdadd input:focus{outline:none;border-color:#F26A1B}'
+'.tlloop{display:flex;align-items:center;gap:10px;font-size:14px;cursor:pointer}.tlloop input{width:18px;height:18px;accent-color:#F26A1B;flex:none}.tlloop span{display:inline-flex;align-items:center;gap:6px}'
+'.tlbtns{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.tlbtns .btn.accent{flex:1;justify-content:center}'
+'.tlhint{margin:0;font-size:12px;color:#8a8a85;line-height:1.45}'
+'.tlh{display:flex;align-items:center;justify-content:space-between;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#8a8a85;margin:14px 0 8px}'
+'.tlcard{border:1px solid #ECEBE7;border-radius:18px;padding:14px;margin:0 0 10px;display:grid;grid-template-columns:1fr auto;gap:6px 12px;align-items:center}'
+'.tlcard.fin{opacity:.78}.tlc1 b{font-size:15px;display:block}.tlc1 small{font-size:12px;color:#8a8a85}'
+'.tlclock{font-size:30px;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.01em;text-align:right}.tlclock.fin{font-size:15px;color:#8a8a85}'
+'.tlbar{grid-column:1/-1;height:6px;border-radius:3px;background:#EFEEEA;overflow:hidden}.tlbar i{display:block;height:100%;width:0;background:#F26A1B;border-radius:3px}'
+'.tlacts{grid-column:1/-1;display:flex;gap:8px;align-items:center;justify-content:flex-end}'
+'.tdadd{display:flex;gap:8px;margin:4px 0 14px;flex-wrap:wrap}.tdadd input[type=text]{flex:1;min-width:150px}'
+'.tdadd input{border:1px solid #E4E3DF;border-radius:12px;padding:10px 12px;font:inherit;font-size:14px;background:#fff;color:#141414}'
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
+'@media (max-width:700px){'
+' .top{grid-template-areas:"lg bl us so" "nv nv nv nv" "ck ck ck ck" "td td tm tm"!important}'
+' .top .right>.tbell.tdo:not(.tck),.top .right>.tbell.tmr:not(.tck){display:flex;width:auto;height:52px;border-radius:20px;background:#fff;box-shadow:var(--shadow);gap:10px;align-items:center;justify-content:center;font-weight:600;font-size:16px}'
+' .top .right>.tbell.tdo:not(.tck){grid-area:td;margin:0 6px 0 0}.top .right>.tbell.tmr:not(.tck){grid-area:tm;margin:0 0 0 6px}'
+' .top .right>.tbell.tmr.solo:not(.tck){grid-area:auto;grid-row:4;grid-column:1/-1;margin:0}'
+' .top .right>.tbell.tdo::after{content:"To-do";order:1}.top .right>.tbell.tmr::after{content:"Timer";order:1}'
+' .top .right>.tbell.tdo .nbadge{position:static;order:2;margin-left:2px;box-shadow:none}'
+' .top .right>.tbell.tmr .tmrlive{position:static;transform:none;margin-left:2px;order:2}'
+'}';
var st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
if(A.S.role){try{A.render()}catch(e){}init()}
})();
