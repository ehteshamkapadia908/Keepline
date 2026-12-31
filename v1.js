/* Keepline V1 testing mode: Leads tab (CEO and Operator both add), CEO vs Operator comparison, switches. Needs window.KLAPI. */
(function(){
"use strict";
var A=window.KLAPI;if(!A||window.KLV1)return;
var h=A.h;
var V={leads:[],period:"week",filter:"all",ch:null,loaded:false,loading:false,uid:null,f:{n:"",c:"",t:""}};
var COL={ceo:"#F26A1B",keeper:"#2F7BF5"};
function cfg(){return A.S.cfg||{}}
function on(){return !!cfg().v1}
function outreach(){return cfg().outreach_on!==false}
function db(){return A.sb}
function el(id){return document.getElementById(id)}
function me(){return A.S.role==="ceo"?"ceo":"keeper"}
function nm(r){return r==="ceo"?(cfg().ceo_name||"CEO"):(cfg().keeper_name||"Operator")}
function p2(n){return (n<10?"0":"")+n}
function istToday(){try{return new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Kolkata"})}catch(e){var d=new Date();return d.getFullYear()+"-"+p2(d.getMonth()+1)+"-"+p2(d.getDate())}}
function addDays(iso,n){var d=new Date(Date.parse(iso+"T00:00:00Z")+n*864e5);return d.getUTCFullYear()+"-"+p2(d.getUTCMonth()+1)+"-"+p2(d.getUTCDate())}
var DOW=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function dow(iso){return DOW[new Date(Date.parse(iso+"T00:00:00Z")).getUTCDay()]}
function dlab(iso){var t=istToday();if(iso===t)return "Today";if(iso===addDays(t,-1))return "Yesterday";var d=new Date(Date.parse(iso+"T00:00:00Z"));return d.getUTCDate()+" "+MON[d.getUTCMonth()]}

/* ---------- data ---------- */
function reset(){V.leads=[];V.loaded=false;V.loading=false;if(V.ch&&db()){try{db().removeChannel(V.ch)}catch(e){}}V.ch=null}
async function load(){
  if(!db())return;V.loading=true;
  var r=await db().from("leads_v1").select("*").order("created_at",{ascending:false}).limit(1000);
  V.loading=false;
  if(r.error)return;
  V.leads=r.data||[];V.loaded=true;
  var a=document.activeElement;if(a&&/^v1-/.test(a.id||""))return;
  A.render();
}
function sub(){
  if(V.ch||!db()||!db().channel)return;
  var t;
  V.ch=db().channel("kv1").on("postgres_changes",{event:"*",schema:"public",table:"leads_v1"},function(){clearTimeout(t);t=setTimeout(load,400)}).subscribe();
}
function ensure(){
  if(!on())return;
  if(V.uid!==A.S.uid){reset();V.uid=A.S.uid}
  if(!V.loaded&&!V.loading)load();
  sub();
}
async function add(){
  var n=(V.f.n||"").trim();if(!n){var i=el("v1-n");if(i)i.focus();return}
  var b=el("v1-add");if(b)b.disabled=true;
  var r=await db().from("leads_v1").insert({name:n.slice(0,120),company:(V.f.c||"").trim().slice(0,120),note:(V.f.t||"").trim().slice(0,300)}).select().single();
  if(b)b.disabled=false;
  if(r.error){A.toast("Could not add the lead: "+r.error.message);return}
  V.leads.unshift(r.data);V.f={n:"",c:"",t:""};A.render();
  var i2=el("v1-n");if(i2)i2.focus();A.toast("Lead added.");
}
async function del(id){
  var row=V.leads.filter(function(x){return x.id===id})[0];if(!row)return;
  V.leads=V.leads.filter(function(x){return x.id!==id});A.render();
  var r=await db().from("leads_v1").delete().eq("id",id);
  if(r.error){A.toast("Could not remove it.");load()}
}

/* ---------- numbers ---------- */
function inPeriod(r,p){var t=istToday();if(p==="all")return true;if(p==="today")return r.day===t;return r.day>=addDays(t,-6)&&r.day<=t}
function count(role,p){return V.leads.filter(function(r){return r.role===role&&inPeriod(r,p)}).length}
function verdict(c,o){
  if(!c&&!o)return "No leads in this period yet.";
  if(c===o)return "Level. Both have found "+c+".";
  return c>o?nm("ceo")+" is ahead by "+(c-o)+".":nm("keeper")+" is ahead by "+(o-c)+".";
}
function splitBar(c,o){
  var t=c+o,pc=t?Math.round(c/t*100):50;
  return '<div class="v1split'+(t?"":" empty")+'"><i style="width:'+pc+'%;background:'+COL.ceo+'"></i><i style="width:'+(100-pc)+'%;background:'+COL.keeper+'"></i></div>';
}
function weekChart(){
  var t=istToday(),days=[],max=1,i;
  for(i=6;i>=0;i--){var d=addDays(t,-i),c=0,o=0;V.leads.forEach(function(r){if(r.day===d){if(r.role==="ceo")c++;else o++}});if(c>max)max=c;if(o>max)max=o;days.push({d:d,c:c,o:o})}
  return '<div class="v1chart" role="img" aria-label="Leads per day, last 7 days">'+days.map(function(x){
    return '<div class="v1day"><div class="v1bars"><i class="c" style="height:'+Math.round(x.c/max*100)+'%" title="'+h(nm("ceo"))+': '+x.c+'"></i><i class="o" style="height:'+Math.round(x.o/max*100)+'%" title="'+h(nm("keeper"))+': '+x.o+'"></i></div><span>'+(x.d===t?"Today":dow(x.d))+'</span><em>'+(x.c+x.o||"")+'</em></div>';
  }).join("")+'</div>';
}

/* ---------- views ---------- */
function periodPills(){
  return [["today","Today"],["week","7 days"],["all","All time"]].map(function(p){return '<button class="v1pill'+(V.period===p[0]?" on":"")+'" data-v1="period" data-p="'+p[0]+'">'+p[1]+'</button>'}).join("");
}
function compareCard(){
  var c=count("ceo",V.period),o=count("keeper",V.period);
  return '<section class="card c12"><div class="cardhead"><div class="lbl"><i>'+A.ic("funnel",18)+'</i>Leads: '+h(nm("ceo"))+' vs '+h(nm("keeper"))+'</div><div class="v1pills">'+periodPills()+'</div></div>'
   +'<div class="v1cmp"><div class="v1who"><div class="v1nm"><span class="v1dot" style="background:'+COL.ceo+'"></span><b>'+h(nm("ceo"))+'</b></div><div class="v1big">'+c+'</div></div>'
   +'<div class="v1mid">'+splitBar(c,o)+'<p>'+h(verdict(c,o))+'</p></div>'
   +'<div class="v1who r"><div class="v1nm"><span class="v1dot" style="background:'+COL.keeper+'"></span><b>'+h(nm("keeper"))+'</b></div><div class="v1big">'+o+'</div></div></div>'
   +'<div class="v1h">Last 7 days</div>'+weekChart()
   +'<div class="v1leg"><span><i style="background:'+COL.ceo+'"></i>'+h(nm("ceo"))+'</span><span><i style="background:'+COL.keeper+'"></i>'+h(nm("keeper"))+'</span></div></section>';
}
function addCard(){
  return '<section class="card c5"><div class="cardhead"><div class="lbl"><i>'+A.ic("plus",18)+'</i>Add a lead</div></div>'
   +'<div class="v1form"><label>Name or company<input id="v1-n" maxlength="120" placeholder="Who did you find?" autocomplete="off" value="'+h(V.f.n)+'"></label>'
   +'<label>Company (optional)<input id="v1-c" maxlength="120" autocomplete="off" value="'+h(V.f.c)+'"></label>'
   +'<label>Note (optional)<input id="v1-t" maxlength="300" placeholder="Where you found them, why they fit" autocomplete="off" value="'+h(V.f.t)+'"></label>'
   +'<button class="btn accent" id="v1-add" data-v1="add">'+A.ic("plus",16)+'Add lead</button>'
   +'<p class="v1hint">Added as '+h(nm(me()))+'. Both of you can add leads, and the count above compares you.</p></div></section>';
}
function leadRow(r){
  var mine=r.added_by===A.S.uid;
  return '<div class="v1row"><span class="v1dot" style="background:'+COL[r.role==="ceo"?"ceo":"keeper"]+'" title="'+h(nm(r.role==="ceo"?"ceo":"keeper"))+'"></span><div class="v1t"><b>'+h(r.name)+'</b>'
   +((r.company||r.note)?'<span>'+h([r.company,r.note].filter(Boolean).join(" \u00b7 "))+'</span>':'')
   +'<small>'+h(nm(r.role==="ceo"?"ceo":"keeper"))+' \u00b7 '+h(dlab(r.day))+'</small></div>'
   +(mine?'<button class="v1x" data-v1="del" data-id="'+r.id+'" aria-label="Remove lead">'+A.ic("x",15)+'</button>':'')+'</div>';
}
function listCard(){
  var rows=V.leads.filter(function(r){return V.filter==="all"||r.role===V.filter});
  var f=[["all","All"],["ceo",nm("ceo")],["keeper",nm("keeper")]].map(function(p){return '<button class="v1pill'+(V.filter===p[0]?" on":"")+'" data-v1="filter" data-p="'+p[0]+'">'+h(p[1])+'</button>'}).join("");
  var body=!V.loaded?'<div class="empty sm">Loading</div>':(rows.length?rows.slice(0,6).map(leadRow).join("")+(rows.length>6?'<div class="v1hint">Showing the latest 6 of '+rows.length+'.</div>':""):'<div class="empty sm">No saved leads yet. Press Save to Leads on a found lead.</div>');
  return '<section class="card c12"><div class="cardhead"><div class="lbl"><i>'+A.ic("list",18)+'</i>Saved leads</div><div class="v1pills">'+f+'</div></div>'+body+'</section>';
}
function view(){
  ensure();
  return A.titlebar("Leads",'<span class="pill plain">V1 testing</span>')+'<div class="grid">'+(window.KLFIND?KLFIND.card():"")+compareCard()+listCard()+'</div>';
}
function pulseCard(){
  if(!on())return "";
  ensure();
  var c=count("ceo","week"),o=count("keeper","week");
  return '<section class="card c12"><div class="cardhead"><div class="lbl"><i>'+A.ic("funnel",18)+'</i>Leads this week</div><button class="circ" data-act="nav" data-v="leads" aria-label="Open leads">'+A.ic("arrow",17)+'</button></div>'
   +'<div class="v1cmp"><div class="v1who"><div class="v1nm"><span class="v1dot" style="background:'+COL.ceo+'"></span><b>'+h(nm("ceo"))+'</b></div><div class="v1big">'+c+'</div></div><div class="v1mid">'+splitBar(c,o)+'<p>'+h(verdict(c,o))+'</p></div><div class="v1who r"><div class="v1nm"><span class="v1dot" style="background:'+COL.keeper+'"></span><b>'+h(nm("keeper"))+'</b></div><div class="v1big">'+o+'</div></div></div></section>';
}

/* ---------- hooks for app.js ---------- */
function tabs(t){
  if(!on())return t;
  var x=t.slice();
  if(!outreach())x=x.filter(function(a){return a[0]!=="today"});
  x.splice(x.length&&x[0][0]!=="items"?1:0,0,["leads","Leads","funnel"]);
  return x;
}
function fix(){
  var S=A.S;
  if(!S.role)return;
  if(S.view==="leads"&&!on())S.view=S.role==="ceo"?"pulse":"today";
  if(S.view==="today"&&on()&&!outreach())S.view="leads";
}
function hideOut(){return on()&&!outreach()}

/* ---------- switches in the account sheet ---------- */
function sw(id,title,desc,val){return '<div class="v1sw"><div><b>'+title+'</b><small>'+desc+'</small></div><button class="v1tog'+(val?" on":"")+'" role="switch" aria-checked="'+(val?"true":"false")+'" data-v1="'+id+'"><i></i></button></div>'}
function swHTML(){
  return '<div id="v1-sw"><label style="margin-top:14px">Version</label>'
   +sw("sw-v1","V1 testing mode","Adds a Leads tab where the CEO and Operator both add leads and compare.",on())
   +(on()?sw("sw-out","Daily outreach","Turn off to remove the outreach check-in. Either of you can switch it.",outreach()):"")+'</div>';
}
function decorate(scrim){
  if(scrim.dataset.v1)return;
  var labs=[].slice.call(scrim.querySelectorAll("label")),pw=labs.filter(function(l){return /change password/i.test(l.textContent)})[0];
  if(!pw)return;
  scrim.dataset.v1="1";
  var d=document.createElement("div");d.innerHTML=swHTML();pw.parentNode.insertBefore(d.firstChild,pw);
}
function watch(){
  new MutationObserver(function(ms){
    ms.forEach(function(m){[].forEach.call(m.addedNodes,function(n){
      if(n.nodeType!==1)return;
      if(n.classList&&n.classList.contains("klx-scrim")){var go=function(k){decorate(n);if(!n.dataset.v1&&k>0)setTimeout(function(){go(k-1)},250)};go(8)}
    })});
  }).observe(document.body,{childList:true});
}
async function setFlags(v1,out){
  var r=await db().rpc("set_v1_flags",{p_v1:v1,p_outreach:out});
  if(r.error){A.toast("Could not save: "+r.error.message);return false}
  if(v1!=null)A.S.cfg.v1=v1;if(out!=null)A.S.cfg.outreach_on=out;
  fix();A.render();
  var box=document.getElementById("v1-sw");if(box){var d=document.createElement("div");d.innerHTML=swHTML();box.replaceWith(d.firstChild)}
  return true;
}

/* ---------- events ---------- */
document.addEventListener("click",function(e){
  var b=e.target.closest?e.target.closest("[data-v1]"):null;if(!b)return;
  var a=b.getAttribute("data-v1");
  if(a==="add"){add();return}
  if(a==="del"){del(+b.getAttribute("data-id"));return}
  if(a==="period"){V.period=b.getAttribute("data-p");A.render();return}
  if(a==="filter"){V.filter=b.getAttribute("data-p");A.render();return}
  if(a==="sw-v1"){setFlags(!on(),null);return}
  if(a==="sw-out"){setFlags(null,!outreach());return}
});
document.addEventListener("input",function(e){
  var t=e.target;if(!t||!t.id)return;
  if(t.id==="v1-n")V.f.n=t.value;else if(t.id==="v1-c")V.f.c=t.value;else if(t.id==="v1-t")V.f.t=t.value;
});
document.addEventListener("keydown",function(e){
  if(e.key==="Enter"&&e.target&&/^v1-[nct]$/.test(e.target.id||"")){e.preventDefault();add()}
});
try{if(db()&&db().auth)db().auth.onAuthStateChange(function(ev){if(ev==="SIGNED_OUT"){reset();V.uid=null}})}catch(e){}
watch();

var css=''
+'.v1pills{display:flex;gap:6px;flex-wrap:wrap}'
+'.v1pill{border:0;background:#F1F0ED;color:#3a3a38;border-radius:999px;padding:7px 13px;font:inherit;font-size:13px;font-weight:600;cursor:pointer}.v1pill.on{background:#141414;color:#fff}'
+'.v1cmp{display:grid;grid-template-columns:1fr minmax(160px,1.4fr) 1fr;gap:18px;align-items:center;margin:6px 0 4px}'
+'.v1who{display:flex;flex-direction:column;gap:2px}.v1who.r{text-align:right;align-items:flex-end}'
+'.v1who b{font-size:14px;color:#6b6b66;font-weight:600}.v1big{font-size:54px;line-height:1;font-weight:600;letter-spacing:-.03em}'
+'.v1dot{flex:none;display:inline-block;width:10px;height:10px;border-radius:50%}.v1nm{display:flex;align-items:center;gap:8px}.v1who.r .v1nm{flex-direction:row-reverse}'
+'.v1mid p{margin:10px 0 0;text-align:center;font-size:14px;font-weight:600}'
+'.v1split{display:flex;height:12px;border-radius:6px;overflow:hidden;background:#EFEEEA}.v1split i{display:block;height:100%}.v1split.empty i{background:#E4E3DF!important}'
+'.v1h{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#8a8a85;margin:18px 0 10px}'
+'.v1chart{display:grid;grid-template-columns:repeat(7,1fr);gap:8px;align-items:end}'
+'.v1day{display:flex;flex-direction:column;align-items:center;gap:4px}.v1bars{display:flex;gap:4px;align-items:flex-end;height:96px;width:100%;justify-content:center}'
+'.v1bars i{display:block;width:34%;max-width:22px;min-height:3px;border-radius:6px 6px 2px 2px}.v1bars i.c{background:'+COL.ceo+'}.v1bars i.o{background:'+COL.keeper+'}'
+'.v1day span{font-size:12px;color:#8a8a85}.v1day em{font-style:normal;font-size:12px;font-weight:700;min-height:14px}'
+'.v1leg{display:flex;gap:16px;justify-content:center;margin-top:12px;font-size:13px;color:#6b6b66}.v1leg i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px}'
+'.v1form{display:flex;flex-direction:column;gap:12px}.v1form label{display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:600;color:#6b6b66}'
+'.v1form input{border:1px solid #E4E3DF;border-radius:12px;padding:11px 12px;font:inherit;font-size:15px;background:#fff;color:#141414;width:100%;box-sizing:border-box}.v1form input:focus{outline:none;border-color:#F26A1B}'
+'.v1form .btn{justify-content:center}.v1hint{margin:0;font-size:12px;color:#8a8a85;line-height:1.45}'
+'.v1row{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-top:1px solid #F1F0ED}.v1row:first-of-type{border-top:0}.v1row .v1dot{margin-top:6px}'
+'.v1t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;word-break:break-word}.v1t b{font-size:15px}.v1t span{font-size:13px;color:#4a4a47}.v1t small{font-size:12px;color:#8a8a85}'
+'.v1x{flex:none;border:0;background:none;color:#B5B4AF;width:30px;height:30px;border-radius:50%;cursor:pointer;display:grid;place-items:center;padding:0}.v1x:hover{background:#F1F0ED;color:#E5584D}'
+'.v1sw{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:12px 0;border-bottom:1px solid #f0e7db}.v1sw b{display:block;font-size:14px}.v1sw small{display:block;font-size:12px;color:#7a6c5d;line-height:1.4;margin-top:2px;max-width:290px}'
+'.v1tog{flex:none;width:46px;height:28px;border-radius:999px;border:0;background:#D6D5D0;position:relative;cursor:pointer;padding:0;transition:background .15s}.v1tog i{position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:transform .15s;box-shadow:0 1px 3px rgba(0,0,0,.25)}.v1tog.on{background:#F26A1B}.v1tog.on i{transform:translateX(18px)}'
+'@media (max-width:700px){.v1cmp{grid-template-columns:1fr 1fr;gap:14px 10px}.v1mid{grid-column:1/-1;grid-row:2}.v1big{font-size:44px}.v1cmp .v1who{align-items:flex-start;text-align:left}.v1cmp .v1who.r{align-items:flex-end;text-align:right}}';
var st=document.createElement("style");st.textContent=css;document.head.appendChild(st);

window.KLV1={view:view,tabs:tabs,fix:fix,hideOut:hideOut,pulseCard:pulseCard,on:on,reset:reset};
})();
