/* Keepline: Find leads card for the Leads tab. Loaded after v1.js. Needs window.KLAPI and window.KLV1. */
(function(){
"use strict";
var A=window.KLAPI;if(!A||window.KLFIND)return;
var h=A.h;
/* settings: add a category here (and in the find-leads Edge Function) */
var CATS=[{id:"all",label:"All categories"},{id:"ui_ux",label:"UI/UX Design"},{id:"video_editing",label:"Video Editing"},{id:"graphic_design",label:"Graphic Design"}];
var WINS=[{h:1,label:"Last 1 hour",short:"last hour"},{h:3,label:"Last 3 hours",short:"last 3 hours"},{h:24,label:"Last 24 hours",short:"last 24 hours"},{h:168,label:"Last 7 days",short:"last 7 days"},{h:720,label:"Last 30 days",short:"last 30 days"}];
var MARKET=["Freelancer.com"];
/* LinkedIn search words per category. One click opens all the searches for the chosen category. */
var LI={ui_ux:{jobs:["UI UX designer","product designer"],posts:["hiring freelance UI UX designer","looking for UI UX designer","need a UI UX designer","freelance web designer needed","need app design figma"]},
 video_editing:{jobs:["video editor","motion graphics designer"],posts:["hiring freelance video editor","looking for video editor","need a video editor","reels editor needed","need motion graphics designer"]},
 graphic_design:{jobs:["graphic designer","brand designer"],posts:["hiring freelance graphic designer","looking for graphic designer","need a graphic designer","logo designer needed","need social media designer"]}};
var TPR={1:"r3600",3:"r10800",24:"r86400",168:"r604800",720:"r2592000"};
var STEPS=["Searching","Checking brands","Verifying emails","Done"];
var F={cat:"all",hrs:168,where:"any",more:false,picked:false,tab:"fresh",rows:[],loaded:false,loading:false,at:0,uid:null,busy:false,step:-1,ran:false,info:"",warn:"",confirm:null,msg:{},timers:[],ext:false,shots:[],reading:false,li:"",liBad:false};
var CAP="LinkedIn capture";
function db(){return A.sb}
function win(){return WINS.filter(function(w){return w.h===F.hrs})[0]||WINS[0]}
function safeUrl(u){return /^https?:\/\//i.test(String(u||""))?String(u):""}
function ago(iso){
  if(!iso)return "time unknown";
  var m=Math.round((Date.now()-Date.parse(iso))/60000);if(m<0)m=0;
  if(m<60)return m+" min ago";if(m<1440)return (Math.round(m/6)/10)+" h ago";return Math.round(m/1440)+" d ago";
}
function when(iso){try{return new Date(iso).toLocaleString()}catch(e){return ""}}

/* ---------- data ---------- */
async function load(){
  if(!db()||F.loading)return;F.loading=true;
  try{await db().rpc("lead_scrap_old",{p_hours:F.hrs})}catch(e){}
  var r=await db().from("scraped_leads").select("*").order("posted_at",{ascending:false,nullsFirst:false}).limit(500);
  F.loading=false;
  if(r.error){F.info="Could not load found leads: "+r.error.message;F.loaded=true;F.at=Date.now();A.render();return}
  F.rows=r.data||[];F.loaded=true;F.at=Date.now();
  if(!F.picked){var c=counts();if(F.tab==="fresh"&&!c.fresh&&c.needs)F.tab="needs"}
  A.render();
}
function ensure(){
  if(F.uid!==A.S.uid){F.uid=A.S.uid;F.rows=[];F.loaded=false;F.ran=false;F.info="";F.warn="";F.step=-1}
  if(F.uid&&!F.ext)tell({type:"ready"});
  if(!F.loaded&&!F.loading)load();
  else if(F.loaded&&!F.loading&&!F.busy&&Date.now()-F.at>30000)load();
}
function bucket(l){
  if(l.status==="scrap")return "scrap";
  if(l.source===CAP)return "li";
  if(l.email_status==="verified"&&l.email)return "fresh";
  return "needs";
}
function reason(l){
  if(l.email_status==="verified")return "";
  if(l.email_status==="invalid")return "Published email failed the check, so it is hidden";
  if(l.email_status==="risky")return "Email is risky (catch-all or unknown)";
  if(l.email_status==="not_found")return "No published email found";
  return "Email not checked yet";
}
/* the chosen category, place and time window filter the list; saved and contacted leads ignore the window */
function shown(l){
  if(F.cat!=="all"&&l.category!==F.cat)return false;
  if(F.where==="abroad"&&/^\s*india\s*(,\s*remote)?\s*$/i.test(l.country||""))return false;
  return l.status!=="new"||l.source===CAP||Date.parse(l.posted_at||l.found_at)>Date.now()-F.hrs*36e5;
}
function counts(){var c={fresh:0,needs:0,li:0,scrap:0};F.rows.forEach(function(l){if(shown(l))c[bucket(l)]++});return c}

/* ---------- run ---------- */
function clearTimers(){F.timers.forEach(clearTimeout);F.timers=[]}
async function run(){
  if(F.busy)return;
  F.busy=true;F.ran=true;F.info="";F.warn="";F.step=0;A.render();
  F.timers.push(setTimeout(function(){if(F.busy){F.step=1;A.render()}},6000));
  F.timers.push(setTimeout(function(){if(F.busy){F.step=2;A.render()}},14000));
  var res=null,err=null;
  try{
    res=await db().functions.invoke("find-leads",{body:{category:F.cat,hours:F.hrs}});
  }catch(e){err=e}
  var d=res&&res.data,e2=(res&&res.error)||err;
  if(e2&&!d){
    try{var ctx=e2.context;if(ctx&&ctx.json)d=await ctx.json()}catch(x){}
  }
  clearTimers();F.busy=false;
  if(!d||d.ok===false||d.error){
    F.step=-1;
    if(d&&d.reason==="busy")F.info="A search is already running for your team. Wait a minute and look again.";
    else if(d&&d.reason==="rate")F.info="Your team searched a moment ago. You can search again in about "+Math.max(1,Math.ceil((d.retry_after_s||60)/60))+" min.";
    else F.info=(d&&d.error)||"The search could not run right now. Try again in a few minutes.";
    A.render();return;
  }
  F.step=3;
  var bad=(d.sources||[]).filter(function(s){return !s.ok});
  var good=(d.sources||[]).filter(function(s){return s.ok}).map(function(s){return s.name});
  F.info="Checked "+good.join(", ")+"."+(d.added?" Added "+d.added+" new lead"+(d.added===1?"":"s")+".":" No new leads this time.");
  F.warn=bad.map(function(s){return s.name+" failed ("+s.error+"). The other sources were kept."}).join(" ");
  if((d.flags||[]).indexOf("credits_out")>=0)F.warn+=(F.warn?" ":"")+"Email check credits ran out, so some emails are marked Not checked.";
  if((d.flags||[]).indexOf("no_key")>=0)F.warn+=(F.warn?" ":"")+"Email checking is not set up yet, so no email can be marked Verified.";
  F.loaded=false;await load();
  var c=counts();F.tab=c.fresh?"fresh":(c.needs?"needs":"fresh");A.render();
}

/* ---------- LinkedIn screens sent by the Keepline Capture button ---------- */
function tell(d){d.to="keepline-capture";window.postMessage(d,location.origin)}
async function readShots(){
  if(F.reading)return;F.reading=true;
  while(F.shots.length){
    var s=F.shots[0],d=null;F.li="Reading a LinkedIn screen";F.liBad=false;A.render();
    try{
      var r=await db().functions.invoke("read-shot",{body:{image:s.image,page:s.page}});d=r.data;
      if(!d&&r.error&&r.error.context&&r.error.context.json)d=await r.error.context.json();
    }catch(e){}
    F.shots.shift();
    var ok=!!(d&&d.ok);
    F.liBad=!ok;
    F.li=!ok?((d&&d.error)||"That screen could not be read. Capture it again."):d.added?"Added "+d.added+" LinkedIn lead"+(d.added===1?"":"s")+".":d.found?"Those leads were already here.":"No hiring post for your categories on that screen.";
    tell({type:"done",ok:ok,added:ok?d.added:0});
    if(ok&&d.added){F.tab="li";F.cat="all";F.where="any";await load()}else A.render();
  }
  F.reading=false;
}
window.addEventListener("message",function(e){
  var d=e.data;if(e.source!==window||e.origin!==location.origin||!d||d.from!=="keepline-capture")return;
  if(d.type==="here"&&!F.ext){F.ext=true;if(F.uid){tell({type:"ready"});A.render()}else F.ext=false}
  if(d.type==="shot"){
    if(!A.S.uid){tell({type:"done",ok:false});return}
    F.shots.push({image:d.image,page:d.page});readShots();
  }
});

/* ---------- actions ---------- */
async function setStatus(id,st,note){
  var r=await db().rpc("lead_set_status",{p_id:id,p_status:st});
  if(r.error){A.toast("Could not update: "+r.error.message);return}
  F.rows.forEach(function(l){if(l.id===id){l.status=st}});
  if(note)F.msg[id]=note;A.render();
}
async function save(id){
  var r=await db().rpc("lead_save_to_leads",{p_id:id});
  if(r.error){A.toast("Could not save: "+r.error.message);return}
  F.rows.forEach(function(l){if(l.id===id){l.leads_v1_id=r.data;if(l.status==="new"||l.status==="scrap")l.status="saved"}});
  F.msg[id]="Saved to Leads. It now counts for you in the CEO vs Operator count.";A.render();
}
async function del(id){
  var r=await db().rpc("lead_delete",{p_id:id});F.confirm=null;
  if(r.error){A.toast("Could not delete: "+r.error.message);A.render();return}
  F.rows=F.rows.filter(function(l){return l.id!==id});A.render();
}
function copy(id,btn){
  var l=F.rows.filter(function(x){return x.id===id})[0];if(!l||!l.email)return;
  var done=function(){F.msg[id]="Email copied.";A.render()};
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(l.email).then(done,function(){fallback(l.email);done()})}
  else{fallback(l.email);done()}
}
function fallback(t){var a=document.createElement("textarea");a.value=t;a.style.position="fixed";a.style.opacity="0";document.body.appendChild(a);a.select();try{document.execCommand("copy")}catch(e){}a.remove()}
function openUrl(u){var s=safeUrl(u);if(s)window.open(s,"_blank","noopener,noreferrer")}
function linkedinUrls(){
  var all=[LI.ui_ux,LI.video_editing,LI.graphic_design],u=[]
   ,c=LI[F.cat]||{jobs:all.map(function(x){return x.jobs[0]}).slice(0,2),posts:all.map(function(x){return x.posts[0]}).concat([LI.ui_ux.posts[1],LI.video_editing.posts[1]])},e=encodeURIComponent;
  c.jobs.forEach(function(k){u.push("https://www.linkedin.com/jobs/search/?keywords="+e(k)+"&f_TPR="+(TPR[F.hrs]||"r3600")+"&f_WT=2&sortBy=DD")});
  u.push("https://www.linkedin.com/jobs/search/?keywords="+e(c.jobs[0])+"&f_TPR="+(TPR[F.hrs]||"r3600")+"&f_JT=C&sortBy=DD");
  c.posts.forEach(function(k){u.push("https://www.linkedin.com/search/results/content/?keywords="+e(k)+"&datePosted=%22past-24h%22&sortBy=%22date_posted%22")});
  return u;
}
function linkedin(){
  var u=linkedinUrls(),ok=0;
  u.forEach(function(x){var w=window.open(x,"_blank");if(w){try{w.opener=null}catch(e){}ok++}});
  if(ok<u.length)A.toast("Opened "+ok+" of "+u.length+" tabs. Allow pop-ups for this site, then press the button again.");
}


/* ---------- views ---------- */
function badge(l){
  var m={verified:["ok","Verified"],risky:["warn","Risky"],not_checked:["gray","Not checked"],not_found:["gray","No email found"],invalid:["gray","Email hidden"]}[l.email_status]||["gray","Not checked"];
  return '<span class="flb-badge '+m[0]+'">'+m[1]+'</span>';
}
function leadCard(l,b){
  var url=safeUrl(l.source_url),market=MARKET.indexOf(l.source)>=0;
  var o='<div class="fl-lead"><div class="fl-top"><div class="fl-t"><b>'+h(l.company||"Brand not named")+'</b><span>'+h(l.role_title||"")+'</span></div>'
   +'<div class="fl-when" title="'+h(when(l.posted_at))+'">'+h(ago(l.posted_at))+'<small>'+h(l.source||"")+'</small></div></div>'
   +'<div class="fl-meta">'+[l.country,l.budget,l.job_type].filter(Boolean).map(h).join(" · ")+(l.note?'<br>'+h(l.note):'')+'</div>'+(b==="li"&&l.summary?'<div class="fl-sum">'+h(l.summary)+'</div>':'')
   +'<div class="fl-mail">'+(l.email&&l.email_status!=="invalid"?'<span class="fl-em">'+h(l.email)+'</span> ':'')+badge(l)+(b==="needs"&&reason(l)?' <span class="fl-why">'+h(reason(l))+'</span>':'')+'</div>';
  if(market)o+='<div class="fl-note">Contact through the platform</div>';
  if(l.status==="saved")o+='<div class="fl-note ok">Saved to Leads</div>';
  if(l.status==="contacted")o+='<div class="fl-note ok">Marked contacted</div>';
  o+='<div class="fl-btns">';
  if(b==="scrap"){
    o+='<button class="flb" data-fl="restore" data-id="'+l.id+'">Restore</button>';
    o+=F.confirm===l.id?'<span class="fl-why">Delete for good?</span><button class="flb danger" data-fl="delyes" data-id="'+l.id+'">Yes, delete</button><button class="flb" data-fl="delno">Cancel</button>':'<button class="flb" data-fl="del" data-id="'+l.id+'">Delete</button>';
  }else{
    if(url)o+='<button class="flb main" data-fl="open" data-id="'+l.id+'">'+(url.indexOf("#kl-")>0?"Find on LinkedIn":"Open post")+'</button>';
    if(l.email&&l.email_status!=="invalid")o+='<button class="flb" data-fl="copy" data-id="'+l.id+'">Copy email</button>';
    o+='<button class="flb" data-fl="save" data-id="'+l.id+'"'+(l.leads_v1_id?' disabled':'')+'>'+(l.leads_v1_id?'Saved':'Save to Leads')+'</button>';
    o+='<button class="flb" data-fl="contacted" data-id="'+l.id+'"'+(l.status==="contacted"?' disabled':'')+'>Mark contacted</button>';
    o+='<button class="flb" data-fl="scrap" data-id="'+l.id+'">Scrap</button>';
  }
  o+='</div>';
  if(F.msg[l.id])o+='<div class="fl-note ok" aria-live="polite">'+h(F.msg[l.id])+'</div>';
  return o+'</div>';
}
function body(){
  if(!F.loaded)return '<div class="empty sm">Loading</div>';
  var items=F.rows.filter(function(l){return bucket(l)===F.tab&&shown(l)});
  var max=F.more?items.length:15;
  if(items.length)return items.slice(0,max).map(function(l){return leadCard(l,F.tab)}).join("")+(items.length>max?'<div style="text-align:center;padding-top:12px"><button class="flb" data-fl="more">Show '+(items.length-max)+' more</button></div>':"");
  if(F.tab==="fresh"){
    if(F.ran&&!F.busy)return '<div class="empty sm">No matching leads in the '+h(win().short)+'.'+(F.hrs<720?'<br><button class="flb" style="margin-top:10px" data-fl="win" data-h="'+(F.hrs<168?168:720)+'">Try last '+(F.hrs<168?"7":"30")+' days</button>':'')+'</div>';
    return '<div class="empty sm">No fresh leads yet. Only leads with a verified email show here. The others are in Needs check.</div>';
  }
  if(F.tab==="li")return '<div class="empty sm">No LinkedIn leads yet.<br>'+(F.ext?'Open a LinkedIn search, then press the Keepline Capture button in Chrome on any screen with good posts.':'Add the Keepline Capture button to Chrome first, then reload this page.')+'</div>';
  return '<div class="empty sm">Nothing here.</div>';
}
function card(){
  ensure();
  var c=counts();
  var w=WINS.map(function(x){return '<button class="v1pill'+(x.h===F.hrs?' on':'')+'" data-fl="win" data-h="'+x.h+'" aria-pressed="'+(x.h===F.hrs)+'">'+x.label+'</button>'}).join("");
  var cat=CATS.map(function(x){return '<option value="'+h(x.id)+'"'+(x.id===F.cat?' selected':'')+'>'+h(x.label)+'</option>'}).join("");
  var st=F.step<0?"":'<div class="fl-steps" aria-live="polite">'+STEPS.map(function(s,i){return '<span class="fl-st'+(i<F.step||(F.step===3&&i===3)?' done':(i===F.step?' on':''))+'">'+s+'</span>'}).join("")+'</div>';
  var tabs=[["fresh","Fresh"],["needs","Needs check"],["li","LinkedIn"],["scrap","Scrap"]].map(function(t){return '<button class="v1pill'+(F.tab===t[0]?' on':'')+'" data-fl="tab" data-t="'+t[0]+'" aria-pressed="'+(F.tab===t[0])+'">'+t[1]+' '+c[t[0]]+'</button>'}).join("");
  return '<section class="card c12" id="fl-card"><div class="cardhead"><div class="lbl"><i>'+A.ic("funnel",18)+'</i>Find leads</div></div>'
   +'<div class="fl-ctl"><label>Category<select id="fl-cat">'+cat+'</select></label><label>Where<select id="fl-where"><option value="any"'+(F.where==="any"?' selected':'')+'>Anywhere</option><option value="abroad"'+(F.where==="abroad"?' selected':'')+'>Outside India</option></select></label><div><div class="fl-l">Posted within</div><div class="v1pills">'+w+'</div></div></div>'
   +'<div class="fl-run"><button class="btn accent" data-fl="run"'+(F.busy?' disabled':'')+'>'+A.ic("sync",16)+(F.busy?'Searching':'Find leads')+'</button><button class="btn" data-fl="li">'+A.ic("ext",16)+'Open LinkedIn searches</button></div>'
   +st
   +(F.info?'<div class="fl-info" aria-live="polite">'+h(F.info)+'</div>':'')
   +(F.warn?'<div class="fl-warn">'+h(F.warn)+'</div>':'')
   +(F.li?'<div class="'+(F.liBad?'fl-warn':'fl-info')+'" aria-live="polite">'+h(F.li)+(F.shots.length>1?' ('+(F.shots.length-1)+' more waiting)':'')+'</div>':'')
   +'<div class="fl-tabs">'+tabs+'</div>'+body()
   +'<p class="v1hint" style="margin-top:12px">Found leads do not change the CEO vs Operator count until you press Save to Leads. Job boards update about once a day, so 1 and 3 hours are often empty. Sources: Himalayas, Remote OK, We Work Remotely, Jobicy, Dribbble and Hacker News. Each post opens on its own site.</p></section>';
}

/* ---------- events ---------- */
document.addEventListener("click",function(e){
  var b=e.target.closest?e.target.closest("[data-fl]"):null;if(!b||b.disabled)return;
  var a=b.getAttribute("data-fl"),id=+b.getAttribute("data-id");
  if(a==="run")return run();
  if(a==="li")return linkedin();
  if(a==="win"){F.hrs=+b.getAttribute("data-h");F.ran=false;F.more=false;A.render();return}
  if(a==="more"){F.more=true;A.render();return}
  if(a==="tab"){F.tab=b.getAttribute("data-t");F.picked=true;F.more=false;A.render();return}
  if(a==="open"){var l=F.rows.filter(function(x){return x.id===id})[0];if(l)openUrl(l.source_url);return}
  if(a==="copy")return copy(id,b);
  if(a==="save")return save(id);
  if(a==="contacted")return setStatus(id,"contacted","Marked contacted.");
  if(a==="scrap"){F.msg[id]="";return setStatus(id,"scrap")}
  if(a==="restore")return setStatus(id,"saved","Restored as saved.");
  if(a==="del"){F.confirm=id;A.render();return}
  if(a==="delno"){F.confirm=null;A.render();return}
  if(a==="delyes")return del(id);
});
document.addEventListener("change",function(e){if(e.target&&e.target.id==="fl-cat"){F.cat=e.target.value;F.more=false;A.render()}
  if(e.target&&e.target.id==="fl-where"){F.where=e.target.value;F.more=false;A.render()}});

var css=''
+'.fl-ctl{display:flex;gap:20px;flex-wrap:wrap;align-items:flex-end;margin:4px 0 14px}.fl-ctl label{display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:600;color:#6b6b66}.fl-l{font-size:12px;font-weight:600;color:#6b6b66;margin-bottom:5px}'
+'.fl-ctl select{border:1px solid #E4E3DF;border-radius:12px;padding:9px 12px;font:inherit;font-size:14px;background:#fff;color:#141414;min-width:160px}'
+'.fl-run{display:flex;gap:10px;flex-wrap:wrap}.fl-run .btn{display:inline-flex;align-items:center;gap:8px;justify-content:center}.fl-run .btn[disabled]{opacity:.6;cursor:default}'
+'.fl-steps{display:flex;gap:6px;flex-wrap:wrap;margin-top:14px}.fl-st{font-size:12px;font-weight:600;padding:5px 11px;border-radius:999px;background:#F1F0ED;color:#6b6b66}.fl-st.on{background:#FDE6D6;color:#8a3a0a}.fl-st.done{background:#E6F4EA;color:#1E6B3A}'
+'.fl-info{margin-top:12px;font-size:13px;color:#4a4a47}.fl-warn{margin-top:8px;font-size:13px;color:#8a3a0a;background:#FDF0E6;border-radius:10px;padding:8px 12px}'
+'.fl-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:18px 0 6px}'
+'.fl-lead{border-top:1px solid #F1F0ED;padding:14px 0}.fl-tabs+.fl-lead{border-top:0}'
+'.fl-top{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}.fl-t{display:flex;flex-direction:column;gap:2px;min-width:0;word-break:break-word}.fl-t b{font-size:15px}.fl-t span{font-size:13px;color:#4a4a47}'
+'.fl-when{flex:none;text-align:right;font-size:12px;font-weight:600;color:#4a4a47}.fl-when small{display:block;font-weight:400;color:#8a8a85;margin-top:2px}'
+'.fl-meta{font-size:12px;color:#8a8a85;margin-top:6px;line-height:1.5}.fl-mail{margin-top:8px;font-size:13px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;word-break:break-all}.fl-why{font-size:12px;color:#8a8a85}'
+'.flb-badge{font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;background:#F1F0ED;color:#6b6b66}.flb-badge.ok{background:#E6F4EA;color:#1E6B3A}.flb-badge.warn{background:#FDF0E6;color:#8a3a0a}'
+'.fl-sum{font-size:13px;color:#4a4a47;margin-top:6px;line-height:1.5}'
+'.fl-note{font-size:12px;color:#6b6b66;margin-top:6px}.fl-note.ok{color:#1E6B3A}'
+'.fl-btns{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;align-items:center}'
+'.flb{border:1px solid #E4E3DF;background:#fff;color:#141414;border-radius:999px;padding:7px 13px;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer}.flb:hover{background:#F8F7F4}.flb.main{background:#141414;color:#fff;border-color:#141414}.flb.danger{color:#C0392B;border-color:#F0C7C2}.flb[disabled]{opacity:.55;cursor:default}'
+'@media (max-width:700px){.fl-top{flex-direction:column}.fl-when{text-align:left}}';
var st=document.createElement("style");st.textContent=css;document.head.appendChild(st);

window.KLFIND={card:card};
})();
