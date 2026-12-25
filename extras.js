/* Keepline extras: signup, plan, demo payment, Supabase-link wizard, account sheet. POC build. */
(function(){
"use strict";
var CFG=window.KEEPLINE_CONFIG||{},URL_=CFG.SUPABASE_URL,KEY=CFG.SUPABASE_ANON_KEY;
var PRICE=449,PRICE_TXT="\u20B9"+PRICE;
var KEYSTORE="sb-"+(URL_||"").replace(/^https?:\/\//,"").split(".")[0]+"-auth-token";
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function tok(){try{var j=JSON.parse(localStorage.getItem(KEYSTORE)||"null");return (j&&(j.access_token||(j.currentSession&&j.currentSession.access_token)))||null}catch(e){return null}}
function rpc(fn,args){
  var t=tok();
  return fetch(URL_+"/rest/v1/rpc/"+fn,{method:"POST",headers:{"apikey":KEY,"Authorization":"Bearer "+(t||KEY),"Content-Type":"application/json"},body:JSON.stringify(args||{})})
   .then(function(r){return r.text().then(function(x){var d=null;try{d=x?JSON.parse(x):null}catch(e){}if(!r.ok)throw new Error((d&&(d.message||d.hint))||("Request failed ("+r.status+")"));return d})});
}
function getRows(path){var t=tok();return fetch(URL_+"/rest/v1/"+path,{headers:{"apikey":KEY,"Authorization":"Bearer "+(t||KEY)}}).then(function(r){return r.ok?r.json():[]}).catch(function(){return []})}
function sleep(ms){return new Promise(function(r){setTimeout(r,ms)})}

var st=document.createElement("style");
st.textContent=[
".klx-scrim{position:fixed;inset:0;background:rgba(30,22,14,.45);z-index:9000;display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto}",
".klx-box{background:#fffdf9;border-radius:24px;max-width:460px;width:100%;padding:26px 24px 22px;box-shadow:0 24px 80px rgba(0,0,0,.25);position:relative;max-height:94vh;overflow:auto;font-family:inherit;color:#2a2118}",
".klx-box h2{margin:0 0 4px;font-size:22px;letter-spacing:-.01em}",
".klx-box p.s{margin:0 0 16px;color:#7a6c5d;font-size:14px;line-height:1.45}",
".klx-x{position:absolute;right:14px;top:14px;border:0;background:#f3ece3;width:32px;height:32px;border-radius:50%;cursor:pointer;font-size:16px;color:#5b4e41}",
".klx-box label{display:block;font-size:12px;font-weight:600;color:#7a6c5d;margin:12px 0 5px;text-transform:uppercase;letter-spacing:.04em}",
".klx-box input{width:100%;box-sizing:border-box;border:1.5px solid #e7ddd0;background:#fff;border-radius:14px;padding:13px 14px;font:inherit;font-size:15px;color:#2a2118;outline:none}",
".klx-box input:focus{border-color:#F26A1B}",
".klx-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}",
".klx-chip{border:1px solid #e7ddd0;background:#fff;border-radius:999px;padding:6px 11px;font-size:13px;cursor:pointer;color:#5b4e41;font-family:inherit}",
".klx-chip:hover{border-color:#F26A1B;color:#F26A1B}",
".klx-btn{display:block;width:100%;border:0;border-radius:999px;padding:14px 18px;font:inherit;font-weight:700;font-size:15px;cursor:pointer;background:#F26A1B;color:#fff;margin-top:16px}",
".klx-btn.ghost{background:#f3ece3;color:#4a3d30}",
".klx-btn.small{width:auto;display:inline-block;padding:8px 14px;font-size:13px;margin:0}",
".klx-btn[disabled]{opacity:.55;cursor:default}",
".klx-err{color:#c0392b;font-size:13px;min-height:18px;margin-top:8px}",
".klx-opt{display:block;width:100%;text-align:left;border:1.5px solid #e7ddd0;background:#fff;border-radius:18px;padding:15px 16px;margin-top:10px;cursor:pointer;font:inherit;color:#2a2118}",
".klx-opt:hover{border-color:#F26A1B}.klx-opt.on{border-color:#F26A1B;background:#fff4ec}",
".klx-opt b{display:block;font-size:15px}.klx-opt span{display:block;font-size:13px;color:#7a6c5d;margin-top:3px;line-height:1.4}",
".klx-tag{display:inline-block;background:#fff0e5;color:#c4500f;border-radius:999px;font-size:11px;font-weight:700;padding:3px 9px;margin-left:6px;vertical-align:middle}",
".klx-poc{background:#fff4d6;border-radius:12px;padding:9px 12px;font-size:12px;color:#7a5b00;margin-top:12px;line-height:1.4}",
".klx-steps{list-style:none;margin:12px 0 0;padding:0}",
".klx-steps li{display:flex;gap:10px;align-items:center;padding:8px 0;font-size:14px;color:#9a8b7a}",
".klx-steps li.run{color:#2a2118;font-weight:600}.klx-steps li.done{color:#2a2118}",
".klx-dot{width:20px;height:20px;border-radius:50%;border:2px solid #e7ddd0;flex:none;display:flex;align-items:center;justify-content:center;font-size:11px;color:#fff}",
".klx-steps li.run .klx-dot{border-color:#F26A1B;border-top-color:transparent;animation:klxs .8s linear infinite}",
".klx-steps li.done .klx-dot{background:#2e9e5b;border-color:#2e9e5b}",
"@keyframes klxs{to{transform:rotate(360deg)}}",
".klx-bar{height:8px;background:#f0e7db;border-radius:99px;overflow:hidden;margin-top:14px}.klx-bar i{display:block;height:100%;background:#F26A1B;width:0;transition:width .4s}",
".klx-eta{font-size:13px;color:#7a6c5d;margin-top:8px}",
".klx-row{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid #f0e7db;font-size:14px}",
".klx-slots{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:8px}",
".klx-slots .klx-chip{padding:10px;text-align:center;border-radius:14px}.klx-slots .klx-chip.on{background:#F26A1B;color:#fff;border-color:#F26A1B}",
".klx-pm{display:flex;gap:8px;margin-top:10px}.klx-pm .klx-chip{flex:1;padding:12px;border-radius:14px;text-align:center}.klx-pm .klx-chip.on{border-color:#F26A1B;background:#fff4ec;color:#c4500f;font-weight:700}",
".klx-dots{display:flex;gap:5px;margin-bottom:14px}.klx-dots i{height:4px;flex:1;background:#eadfd1;border-radius:9px}.klx-dots i.on{background:#F26A1B}",
"em.plan{font-style:normal;font-size:10px;font-weight:700;background:#f0e7db;color:#6b5a48;border-radius:99px;padding:2px 7px;margin-left:6px;vertical-align:middle;letter-spacing:.03em}",
"em.plan.pro{background:#F26A1B;color:#fff}",
".plockwrap{position:relative;margin-top:14px;border-radius:24px;overflow:hidden;min-height:420px}",
".plockbody{filter:blur(9px);pointer-events:none;user-select:none;opacity:.9}",
".plockcta{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(250,246,240,.35)}",
".plockbox{background:#fffdf9;border-radius:22px;padding:22px 22px 20px;max-width:340px;text-align:center;box-shadow:0 18px 60px rgba(0,0,0,.18)}",
".plockbox b{display:block;font-size:18px;margin:8px 0 6px}.plockbox p{margin:0 0 14px;color:#7a6c5d;font-size:14px;line-height:1.45}",
".plockic{display:inline-flex;width:44px;height:44px;border-radius:50%;background:#fff0e5;color:#F26A1B;align-items:center;justify-content:center}",
".ptile.plock{filter:blur(6px);user-select:none;pointer-events:none}",
".altlogin{display:flex;flex-direction:column;gap:6px;align-items:center;margin-top:12px}.altlogin button{background:none;border:0;color:#7a6c5d;font:inherit;font-size:13px;text-decoration:underline;cursor:pointer;padding:4px}",
".altlogin button:last-child{color:#F26A1B;font-weight:700;text-decoration:none;font-size:14px}",
".user[data-act=account]{cursor:pointer}"
].join("\n");
document.head.appendChild(st);

var box=null;
function openModal(html,onclose){
  closeModal();
  var s=document.createElement("div");s.className="klx-scrim";
  s.innerHTML='<div class="klx-box" role="dialog" aria-modal="true"><button class="klx-x" data-x aria-label="Close">\u2715</button><div data-body></div></div>';
  s.addEventListener("mousedown",function(e){if(e.target===s&&s._closable!==false)closeModal()});
  s.querySelector("[data-x]").onclick=function(){closeModal()};
  document.body.appendChild(s);box=s;s._onclose=onclose;
  setBody(html);return s;
}
function setBody(html){if(box)box.querySelector("[data-body]").innerHTML=html}
function lockModal(on){if(box){box._closable=!on;var x=box.querySelector("[data-x]");if(x)x.style.display=on?"none":""}}
function closeModal(){if(box){var f=box._onclose;box.remove();box=null;if(f)try{f()}catch(e){}}}
function $(sel){return box?box.querySelector(sel):null}
function dots(n,of){var o="";for(var i=0;i<of;i++)o+='<i class="'+(i<n?"on":"")+'"></i>';return '<div class="klx-dots">'+o+'</div>'}
function toastMsg(m){var t=document.querySelector(".toast");if(t){t.textContent=m;t.classList.add("show");setTimeout(function(){t.classList.remove("show")},2600)}else alert(m)}

function ideas(company,name){
  var c=(company||"brand").toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,10)||"brand",n=(name||"boss").toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,8)||"boss";
  var r=function(a){return a[Math.floor(Math.random()*a.length)]},k=String(Math.floor(Math.random()*90)+10);
  return ["ceo."+c,n+"."+c,r(["main","big","chief","real"])+"."+r(["boss","energy","vibes","mode"])+k,c+".hq"+k,"sigma."+n+k,r(["no","zero","pure"])+"_"+r(["cap","stress","chaos"])+"."+c].map(function(x){return x.slice(0,24)});
}

var W={};
function signup(){W={name:"",company:"",user:"",plan:"link",pw:"",dbg:0};step1()}
function step1(){
  var sug=ideas(W.company,W.name);
  openModal(dots(1,4)+'<h2>Create your account</h2><p class="s">Takes under a minute. You can invite your team after.</p>'
   +'<label>Your name</label><input id="k-name" autocomplete="name" placeholder="e.g. Aarav Mehta" value="'+esc(W.name)+'">'
   +'<label>Company name</label><input id="k-co" autocomplete="organization" placeholder="e.g. Mehta Foods" value="'+esc(W.company)+'">'
   +'<label>Username</label><input id="k-un" autocapitalize="off" spellcheck="false" placeholder="e.g. ceo.mehtafoods" value="'+esc(W.user)+'">'
   +'<div class="klx-chips" id="k-sug"></div><div class="klx-err" id="k-err"></div>'
   +'<button class="klx-btn" id="k-next">Continue</button>');
  function paint(){var el=$("#k-sug");if(!el)return;el.innerHTML='<span style="font-size:12px;color:#9a8b7a;align-self:center">Try:</span>'+sug.map(function(s){return '<button class="klx-chip" data-u="'+esc(s)+'">'+esc(s)+'</button>'}).join("")}
  paint();
  box.addEventListener("click",function(e){var u=e.target.getAttribute&&e.target.getAttribute("data-u");if(u){$("#k-un").value=u}});
  ["#k-name","#k-co"].forEach(function(q){$(q).addEventListener("blur",function(){W.name=$("#k-name").value;W.company=$("#k-co").value;sug=ideas(W.company,W.name);paint()})});
  $("#k-next").onclick=async function(){
    var n=$("#k-name").value.trim(),c=$("#k-co").value.trim(),u=$("#k-un").value.trim().toLowerCase(),er=$("#k-err");
    if(!n||!c){er.textContent="Please fill your name and company.";return}
    if(!/^[a-z0-9_.]{3,24}$/.test(u)){er.textContent="Username: 3 to 24 characters, letters, numbers, dot or underscore.";return}
    this.disabled=true;er.textContent="Checking username...";
    try{var ok=await rpc("username_free",{p_username:u});if(!ok){er.textContent="That username is taken or reserved. Try another.";this.disabled=false;return}}
    catch(e){er.textContent=e.message;this.disabled=false;return}
    W.name=n;W.company=c;W.user=u;step2();
  };
}
function step2(){
  openModal(dots(2,4)+'<h2>Choose how to store your data</h2><p class="s">Free plan stores nothing heavy on our side. Pick one.</p>'
   +'<button class="klx-opt '+(W.plan==="link"?"on":"")+'" data-p="link"><b>Link your Supabase (Free)<span class="klx-tag">one click</span></b><span>Your data lives in your own Supabase account, so it costs us no storage and costs you nothing. Takes about 10 seconds.</span></button>'
   +'<button class="klx-opt '+(W.plan==="premium"?"on":"")+'" data-p="premium"><b>Premium '+PRICE_TXT+'/month</b><span>Full Performance analytics, unlimited comments and replies, and a 1:1 setup meeting. We host everything for you.</span></button>'
   +'<button class="klx-btn" id="k-next">Continue</button><button class="klx-btn ghost" id="k-back">Back</button>');
  box.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-p]");if(b){W.plan=b.getAttribute("data-p");[].forEach.call(box.querySelectorAll("[data-p]"),function(x){x.classList.toggle("on",x===b)})}});
  $("#k-next").onclick=step3;$("#k-back").onclick=step1;
}
function step3(){
  openModal(dots(3,4)+'<h2>Set your password</h2><p class="s">You will sign in with <b>'+esc(W.user)+'</b> and this password.</p>'
   +'<label>Password</label><input id="k-pw" type="password" autocomplete="new-password" placeholder="At least 8 characters">'
   +'<label>Repeat password</label><input id="k-pw2" type="password" autocomplete="new-password" placeholder="Repeat">'
   +'<div class="klx-err" id="k-err"></div><button class="klx-btn" id="k-next">Create account</button><button class="klx-btn ghost" id="k-back">Back</button>');
  $("#k-back").onclick=step2;
  $("#k-next").onclick=async function(){
    var p=$("#k-pw").value,p2=$("#k-pw2").value,er=$("#k-err");
    if(p.length<8){er.textContent="Use at least 8 characters.";return}
    if(p!==p2){er.textContent="The two passwords do not match.";return}
    this.disabled=true;er.textContent="Creating your workspace...";
    try{
      var r=await rpc("signup_brand",{p_name:W.name,p_company:W.company,p_username:W.user,p_password:p});
      var email=(r&&r.email)||(W.user+"@keepline.test");
      var cl=window.supabase.createClient(URL_,KEY);
      var s=await cl.auth.signInWithPassword({email:email,password:p});
      if(s.error)throw s.error;
      W.signed=true;W.pw=null;
    }catch(e){er.textContent=e.message||"Could not create the account.";this.disabled=false;return}
    if(W.plan==="premium")payFlow(true);else linkFlow(true);
  };
}
function stepTeam(){
  openModal(dots(4,4)+'<h2>Add your team</h2><p class="s">Operators update the daily numbers. Add your marketing or sales manager. You can skip and do it later.</p>'
   +'<div id="k-team"></div><label>Operator username</label><input id="k-ou" autocapitalize="off" placeholder="e.g. riya.sales">'
   +'<label>Display name</label><input id="k-od" placeholder="e.g. Riya (Sales)">'
   +'<label>Temporary password</label><input id="k-op" type="password" autocomplete="new-password" placeholder="At least 8 characters">'
   +'<div class="klx-err" id="k-err"></div><button class="klx-btn ghost" id="k-add">Add operator</button><button class="klx-btn" id="k-done">Go to my dashboard</button>');
  var added=[];
  $("#k-add").onclick=async function(){
    var u=$("#k-ou").value.trim().toLowerCase(),d=$("#k-od").value.trim(),p=$("#k-op").value,er=$("#k-err");
    if(!/^[a-z0-9_.]{3,24}$/.test(u)){er.textContent="Operator username: 3 to 24 characters, letters, numbers, dot or underscore.";return}
    if(p.length<8){er.textContent="Password needs at least 8 characters.";return}
    this.disabled=true;er.textContent="Adding...";
    try{await rpc("add_operator",{p_username:u,p_password:p,p_display:d||u});added.push(d||u);er.textContent="";
      $("#k-team").innerHTML=added.map(function(a){return '<div class="klx-row"><span>'+esc(a)+'</span><span style="color:#2e9e5b">Added</span></div>'}).join("");
      $("#k-ou").value="";$("#k-od").value="";$("#k-op").value=""}
    catch(e){er.textContent=e.message}
    this.disabled=false;
  };
  $("#k-done").onclick=function(){location.reload()};
}

var LINK_STEPS=[["Opening secure connection to Supabase",1100],["Verifying your Supabase account",1300],["Creating your Keepline project space",1700],["Preparing tables and access rules",1900],["Moving your workspace settings across",1300],["Final checks",900]];
async function runSteps(title,sub,steps){
  var total=steps.reduce(function(a,s){return a+s[1]},0);
  setBody('<h2>'+title+'</h2><p class="s">'+sub+'</p><div class="klx-bar"><i id="k-bar"></i></div><div class="klx-eta" id="k-eta">About '+Math.ceil(total/1000)+' seconds</div>'
    +'<ul class="klx-steps">'+steps.map(function(s,i){return '<li id="k-s'+i+'"><span class="klx-dot"></span>'+esc(s[0])+'</li>'}).join("")+'</ul>');
  lockModal(true);var el=0;
  for(var i=0;i<steps.length;i++){
    var li=$("#k-s"+i);if(li)li.className="run";
    await sleep(steps[i][1]);el+=steps[i][1];
    if(li){li.className="done";li.querySelector(".klx-dot").textContent="\u2713"}
    var b=$("#k-bar");if(b)b.style.width=Math.round(el*100/total)+"%";
    var e=$("#k-eta");if(e)e.textContent=el>=total?"Done":"About "+Math.max(1,Math.ceil((total-el)/1000))+" seconds left";
  }
  lockModal(false);
}
async function linkFlow(fromSignup){
  if(!box)openModal("");
  setBody('<h2>Link your Supabase</h2><p class="s">One click. Your data will live in your own account, free.</p>'
   +'<button class="klx-btn" id="k-go">Link my Supabase</button>'
   +'<div class="klx-poc"><b>POC preview.</b> This shows the full experience. The real connection (Supabase OAuth) is the next build, so nothing is moved to your Supabase yet.</div>'
   +(fromSignup?'<button class="klx-btn ghost" id="k-skip">Do this later</button>':""));
  var sk=$("#k-skip");if(sk)sk.onclick=stepTeam;
  $("#k-go").onclick=async function(){
    try{
      await runSteps("Linking your Supabase","Please keep this window open.",LINK_STEPS);
      await rpc("save_link_state",{p_state:{status:"linked_demo",at:new Date().toISOString()}}).catch(function(){});
    }catch(e){}
    if(fromSignup){setBody('<h2>Linked</h2><p class="s">Your workspace is connected. (POC: simulated.)</p><button class="klx-btn" id="k-n">Continue</button>');$("#k-n").onclick=stepTeam}
    else{setBody('<h2>Linked</h2><p class="s">Your workspace is connected. (POC: simulated.)</p><button class="klx-btn" id="k-n">Done</button>');$("#k-n").onclick=function(){location.reload()}}
  };
}

function payFlow(fromSignup){
  var method="upi";
  if(!box)openModal("");
  function paint(){
    setBody((fromSignup?dots(4,4):"")+'<h2>Go Premium</h2><p class="s">'+PRICE_TXT+' per month. Cancel anytime.</p>'
     +'<div class="klx-row"><span>Keepline Premium</span><b>'+PRICE_TXT+'</b></div>'
     +'<label>Pay with</label><div class="klx-pm"><button class="klx-chip '+(method==="upi"?"on":"")+'" data-m="upi">UPI</button><button class="klx-chip '+(method==="card"?"on":"")+'" data-m="card">Card</button><button class="klx-chip '+(method==="nb"?"on":"")+'" data-m="nb">Netbanking</button></div>'
     +'<button class="klx-btn" id="k-pay">Pay '+PRICE_TXT+'</button>'
     +'<div class="klx-poc"><b>Demo payment.</b> No money moves and no card or UPI details are collected. The real Razorpay checkout replaces this screen later.</div>'
     +(fromSignup?'<button class="klx-btn ghost" id="k-skip">Maybe later</button>':""));
    [].forEach.call(box.querySelectorAll("[data-m]"),function(b){b.onclick=function(){method=b.getAttribute("data-m");paint()}});
    var sk=$("#k-skip");if(sk)sk.onclick=stepTeam;
    $("#k-pay").onclick=async function(){
      try{
        await runSteps("Processing payment","Demo checkout, nothing is charged.",[["Contacting payment gateway (demo)",900],["Confirming "+method.toUpperCase()+" payment",1400],["Activating Premium",900]]);
        await rpc("demo_set_plan",{p_plan:"premium"});
      }catch(e){setBody('<h2>Could not activate</h2><p class="s">'+esc(e.message)+'</p><button class="klx-btn ghost" id="k-c">Close</button>');$("#k-c").onclick=closeModal;return}
      meetFlow(fromSignup);
    };
  }
  paint();
}
function meetFlow(fromSignup){
  var days=[],d=new Date(),sel=null;
  while(days.length<4){d=new Date(d.getTime()+864e5);if(d.getDay()!==0)days.push(new Date(d))}
  var times=["10:00 AM","12:00 PM","3:00 PM","5:30 PM"],pick=[];
  days.forEach(function(x){times.forEach(function(t){pick.push(x.toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short"})+", "+t+" IST")})});
  var show=pick.slice(0,8);
  setBody('<h2>Premium is active</h2><p class="s">Book a 1:1 setup call. We will link everything on both sides and give you access to change your password.</p>'
   +'<div class="klx-slots">'+show.map(function(s,i){return '<button class="klx-chip" data-s="'+i+'">'+esc(s)+'</button>'}).join("")+'</div>'
   +'<label>Anything we should know? (optional)</label><input id="k-note" placeholder="e.g. we use Google Calendar">'
   +'<div class="klx-err" id="k-err"></div><button class="klx-btn" id="k-book" disabled>Request this slot</button>'
   +'<button class="klx-btn ghost" id="k-skip">Skip for now</button>');
  [].forEach.call(box.querySelectorAll("[data-s]"),function(b){b.onclick=function(){sel=show[+b.getAttribute("data-s")];[].forEach.call(box.querySelectorAll("[data-s]"),function(x){x.classList.toggle("on",x===b)});$("#k-book").disabled=false}});
  var after=function(){if(fromSignup)stepTeam();else location.reload()};
  $("#k-skip").onclick=after;
  $("#k-book").onclick=async function(){
    this.disabled=true;
    try{await rpc("request_meeting",{p_slot:sel,p_note:$("#k-note").value||""});setBody('<h2>Requested</h2><p class="s">'+esc(sel)+'. We will confirm by message.</p><button class="klx-btn" id="k-n">Continue</button>');$("#k-n").onclick=after}
    catch(e){$("#k-err").textContent=e.message;this.disabled=false}
  };
}

async function account(){
  var brand=null,team=[],role=null;
  try{brand=(await getRows("brands?select=*&limit=1"))[0]||null}catch(e){}
  try{team=await getRows("members?select=user_id,username,display_name,role&order=role")}catch(e){}
  try{role=await rpc("app_role")}catch(e){}
  if(!brand){toastMsg("Account details unavailable");return}
  var prem=brand.plan==="premium",ceo=role==="ceo";
  var html='<h2>'+esc(brand.name||"Account")+'</h2><p class="s">'+(brand.code?"ID "+esc(brand.code)+" \u00B7 ":"")+(prem?"Premium plan":"Free plan")+(brand.link_state&&brand.link_state.status?" \u00B7 Supabase linked (POC)":"")+'</p>';
  if(ceo){
    html+=(prem?"":'<button class="klx-btn" id="k-up">Upgrade to Premium '+PRICE_TXT+'</button>')
     +(brand.link_state&&brand.link_state.status?"":'<button class="klx-btn ghost" id="k-lk">Link my Supabase (free)</button>')
     +(prem&&!brand.meeting_req?'<button class="klx-btn ghost" id="k-mt">Request a setup meeting</button>':"")
     +(brand.meeting_req?'<div class="klx-poc">Meeting requested: '+esc(brand.meeting_req.slot||"")+'</div>':"");
    html+='<label>Team</label>'+(team.length?team.map(function(m){return '<div class="klx-row"><span>'+esc(m.display_name||m.username)+' <small style="color:#9a8b7a">'+esc(m.role==="ceo"?"CEO":"Operator")+'</small></span>'+(m.role!=="ceo"?'<button class="klx-btn small ghost" data-rm="'+esc(m.user_id)+'">Remove</button>':"")+'</div>'}).join(""):'<div class="s" style="color:#9a8b7a;font-size:13px">No team listed yet.</div>')
     +'<button class="klx-btn ghost" id="k-ao">Add an operator</button>';
  }
  html+='<label>Change password</label><input id="k-np" type="password" autocomplete="new-password" placeholder="New password (8+ characters)"><div class="klx-err" id="k-err"></div><button class="klx-btn ghost" id="k-cp">Update password</button>';
  openModal(html);
  var q=function(i,f){var e=$(i);if(e)e.onclick=f};
  q("#k-up",function(){payFlow(false)});q("#k-lk",function(){linkFlow(false)});q("#k-mt",function(){meetFlow(false)});
  q("#k-ao",function(){stepTeam()});
  [].forEach.call(box.querySelectorAll("[data-rm]"),function(b){b.onclick=async function(){if(!confirm("Remove this operator? They will lose access."))return;try{await rpc("remove_operator",{p_user:b.getAttribute("data-rm")});account()}catch(e){$("#k-err").textContent=e.message}}});
  q("#k-cp",async function(){
    var p=$("#k-np").value,er=$("#k-err");if(p.length<8){er.textContent="Use at least 8 characters.";return}
    this.disabled=true;
    try{var t=tok(),r=await fetch(URL_+"/auth/v1/user",{method:"PUT",headers:{"apikey":KEY,"Authorization":"Bearer "+t,"Content-Type":"application/json"},body:JSON.stringify({password:p})});
      if(!r.ok){var j=await r.json().catch(function(){return{}});throw new Error(j.msg||j.message||"Could not update")}
      er.style.color="#2e9e5b";er.textContent="Password updated.";$("#k-np").value=""}
    catch(e){er.style.color="";er.textContent=e.message}
    this.disabled=false;
  });
}

function upsell(msg){
  openModal('<h2>Premium feature</h2><p class="s">'+esc(msg||"This needs Premium.")+'</p><button class="klx-btn" id="k-up">See Premium '+PRICE_TXT+'</button><button class="klx-btn ghost" id="k-c">Not now</button>');
  $("#k-up").onclick=function(){payFlow(false)};$("#k-c").onclick=closeModal;
}

window.KLX={signup:signup,upgrade:function(){payFlow(false)},account:account,upsell:upsell};
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&box&&box._closable!==false)closeModal();if((e.key==="Enter"||e.key===" ")&&e.target&&e.target.getAttribute&&e.target.getAttribute("data-act")==="account"){e.preventDefault();account()}});
})();
