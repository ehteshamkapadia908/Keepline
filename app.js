(function(){
"use strict";
/* ---------- setup ---------- */
var CFG=window.KEEPLINE_CONFIG||{};
var ready=!!(CFG.SUPABASE_URL&&CFG.SUPABASE_ANON_KEY&&CFG.SUPABASE_URL.indexOf("YOUR-")<0&&window.supabase);
var sb=ready?window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_ANON_KEY):null;
var EMAIL={ceo:"ceo@keepline.test",keeper:"keeper@keepline.test"};
var STAGES=["Talking","Meeting set","Met","Converted"];
var STAGE_CLS={"Talking":"s-talk","Meeting set":"s-meet","Met":"s-met","Converted":"s-work","Lost":"s-drop"};
var ACTIONS=["Meeting","Call","Message","Get update","Follow up"];
var PLATS=["LinkedIn","WhatsApp","Email","X (Twitter)","Phone call","Other"];
function dkind(a){return a==="Meeting"||a==="Call"?"url":a==="Message"?"tel":"plat"}
function dfield(a,v){
  var k=dkind(a);
  if(k==="url")return '<label for="ldet">'+(a==="Call"?"Call URL":"Meeting URL")+'</label><input id="ldet" type="url" inputmode="url" autocapitalize="off" placeholder="'+(a==="Call"?"https://...  (Zoom, Meet, Teams)":"https://meet.google.com/...")+'" value="'+h(v)+'">';
  if(k==="tel")return '<label for="ldet">Phone number</label><input id="ldet" type="tel" inputmode="tel" placeholder="+91 98765 43210" value="'+h(v)+'">';
  return '<label for="ldet">Update on which platform</label><select id="ldet"><option value="">Choose a platform</option>'+PLATS.map(function(p){return '<option'+(p===v?" selected":"")+'>'+p+'</option>'}).join("")+'</select>';
}
function clip(t,n){return t.length>n?t.slice(0,n-1)+"\u2026":t}
function p2(n){return (n<10?"0":"")+n}
function calTimes(l){
  var d=(l.next||"").replace(/-/g,"");
  if(l.time&&/^\d\d:\d\d/.test(l.time)){
    var hh=+l.time.slice(0,2),mm=+l.time.slice(3,5),e=new Date(2000,0,1,hh,mm+30);
    return {s:d+"T"+p2(hh)+p2(mm)+"00",e:d+"T"+p2(e.getHours())+p2(e.getMinutes())+"00",allday:false};
  }
  var n=new Date(l.next+"T00:00:00");n.setDate(n.getDate()+1);
  return {s:d,e:n.getFullYear()+p2(n.getMonth()+1)+p2(n.getDate()),allday:true};
}
function calInfo(l){
  var k=dkind(l.action),v=l.detail||"";
  return {title:l.action+": "+l.name+(l.company?" ("+l.company+")":""),
    loc:k==="url"?v:(k==="tel"?v:""),
    desc:[l.note,k==="url"&&v?"Link: "+v:"",k==="tel"&&v?"Phone: "+v:"",k==="plat"&&v?"On: "+v:"","Added from Keepline"].filter(Boolean).join("\n")};
}
function gcalUrl(l){
  var t=calTimes(l),c=calInfo(l);
  return "https://calendar.google.com/calendar/render?action=TEMPLATE&text="+encodeURIComponent(c.title)+"&dates="+t.s+"/"+t.e+"&details="+encodeURIComponent(c.desc)+(c.loc?"&location="+encodeURIComponent(c.loc):"");
}
function icsUrl(l){
  var t=calTimes(l),c=calInfo(l),esc=function(x){return String(x).replace(/\\/g,"\\\\").replace(/;/g,"\\;").replace(/,/g,"\\,").replace(/\n/g,"\\n")};
  var n=new Date(),st=n.getUTCFullYear()+p2(n.getUTCMonth()+1)+p2(n.getUTCDate())+"T"+p2(n.getUTCHours())+p2(n.getUTCMinutes())+p2(n.getUTCSeconds())+"Z";
  var L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Keepline//EN","BEGIN:VEVENT","UID:keepline-"+l.id+"-"+t.s+"@keepline","DTSTAMP:"+st,
    t.allday?"DTSTART;VALUE=DATE:"+t.s:"DTSTART:"+t.s,t.allday?"DTEND;VALUE=DATE:"+t.e:"DTEND:"+t.e,"SUMMARY:"+esc(c.title),"DESCRIPTION:"+esc(c.desc)];
  if(c.loc)L.push("LOCATION:"+esc(c.loc));
  L.push("END:VEVENT","END:VCALENDAR");
  return "data:text/calendar;charset=utf-8,"+encodeURIComponent(L.join("\r\n"));
}
function ddisp(l){
  var v=l.detail||"",k=dkind(l.action),x="";
  if(v){
    if(k==="url"){if(/^https?:\/\//i.test(v))x='<a class="dlink" href="'+h(v)+'" target="_blank" rel="noopener" title="'+h(v)+'">'+ic("link",14,2)+h(clip(v.replace(/^https?:\/\//i,"").replace(/\/$/,""),34))+'</a>'}
    else if(k==="tel"){x='<a class="dlink" href="tel:'+h(v.replace(/[^0-9+]/g,""))+'">'+ic("phone",14,2)+h(v)+'</a>'}
    else x='<span class="muted dplat">on '+h(v)+'</span>';
  }
  if(l.next&&open_(l)&&diff(l.next)>=0)x+='<button class="calbtn" data-act="cal" data-id="'+l.id+'" title="Add to calendar" aria-label="Add to calendar">'+ic("cal",15)+'</button>';
  return x?'<div class="dline">'+x+'</div>':"";
}
var AVC=["#F26A1B","#2F7BF5","#7A4DE0","#1E9E5A","#D6477A","#0F9BB0","#B7791F"];
var S={role:null,view:"pulse",filter:"All",editTargets:false,booting:true,error:"",loginRole:"ceo",loginErr:"",busy:false,
  hist:[],latest:null,comments:[],_thread:0,perf:"daily",cfg:{ceo_name:"CEO",keeper_name:"Operator",leads:[],reach:[]},items:[],flags:[],checkin:null,requests:[],
  today:{leads:[],reach:[]},saved:null,away:{on:false,back:"",note:""},submittedAt:null,_ed:null};
try{var lr=localStorage.getItem("kl_role");if(lr==="ceo"||lr==="keeper")S.loginRole=lr}catch(e){}
try{S.loginMode=localStorage.getItem("kl_mode")||(localStorage.getItem("kl_role")?"role":"user")}catch(e){S.loginMode="user"}
var KEEPER=function(){return S.cfg.keeper_name||"Operator"},CEO=function(){return S.cfg.ceo_name||"CEO"};
/* ---------- helpers ---------- */
function h(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
var LOGO="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAPAAAAAwCAMAAAAYYwcUAAAAYFBMVEX7nwD5ZwEXFxbWMgH7VwH6WgH+DwD5WwEWFhYWFhUWFhX//wD5rAW8NwCtWwD8rgLWMAF/KgB/fwDkOQX8rga+IwCqqgAAAAAWFhb7WAD7ZQD3SgD7dgD9VgAWFhX7hwBpORSuAAAAIHRSTlP3EiD8nFwC1s9dkQEeBgOiZQMCiFn9AwD7+/38/Qmt/NBa4+0AAAY6SURBVHja1ZqJWqQ4EIBJOoRLW0fdpele4vu/5aRyVk7odtCd+mb8kADyp1JnaGaQaZrnp4+Xl6YgnZN24vNfLY3ilbgF2E+Q/7RcQdp5/euBn/bjXq/sp4D52zTBSgQhK/kC8L/zU1Ph/cS4/wsNc2VV/FFgUuJFuJiX/BDlCkL0bJOWPErckOlpczlff5yXzGu3gMiDeWXygK2PETfT/LJbvZI3+iNUS/Yk/aPAZLHAnF3hiJ0fA54/9lpvzn7FRUnANupzl+EYYHskD8lDwC971ZvqNwtsecc/vKQT4MfcZ/P0Fd4M8GB4xXwU8Po1DX/kcffxpsDH8GJgMhsbfsx/Ni/71Ct5n+dt4IN4Q6dFWAdemj/mtMq4EW/28RHwUbwYGPRKTDyWOQg33Py8Pq9pAsbJusoQTngeuKTeEm8EbHl7ekAc9sBcMU9hWhIfmBTUHdq52Eqd67whcJaXDsMoxDikc5AZ8fGbhmMB8HwmhGgDI0rAXRPSSgEnzr127emWgLPjMXBOv/JvVHgD4BwvNRfA6TAu0xGN2Dt69at8lLtNDClwqwtVd8SITr6UK2tdzgm4rDPn4SJlDVvLGYDLvBiYZng9lHp5msNF9+hH9OFt6q7US6uyrdUwM7Fci/dm8kq2YJHIbx644K02eBFwhpf2l0iG+ogBFpdkNkJg/f4OmJEQTPu1YBYs8TTXYu+yyeuBHUKN141mRhTxJSuS+Iy9dAzcRWSQgjm3jqUjhCPcz4x2l0L8jYFzvMKZofROgf7HzIi6Mw8ss9RfNeCES4YqQrz1MmfJUvll9SrZqvctsEgLhiEwXHvF6Ees4Y4udlNvuIP01t510XkLmElX7ExWeTaD266qfnbKL1mv4WXIy1eA+5TX6LzPmLuIjH10dhHbOkpk1hpwp4OsLyu4ubxbTT+IWBVnC307U9fu9Fpd0bOIll6iYLTELQuNJ8fMjRtBQ4NTcVXD8iz0Q+zvbLZHkImCOI0TDZxVL/CeJDHfDYw1PCY5pjCTMkSqR9em8ybsg2vApg8jDdcB22u8aDtuATgTixTvSckeLx17Ye+IhRC90GLXuLkHzve9GnerP62uBzsHNWAynXVq5Yc657CsmLmQwHEmGfKebqTit8SlRFxwuBKrLw1RmslM9wDb9pYfIktBuqbLrmaznhVwjVhkYiZ+0VxQ3QQO/kJvlnstDpN7gVNczyuBuzKxDxxRZVgEvhwAnGq4LQEvAHyt6BeAgZjUgal3qCMGtvbrZbTxKjNSXtL3Apuru0SYBE7VG/HeliKxQN457Fb2xU6eKI7Q1GntseEycKvLR9kAIPofIU1X5b1pkXk33+54BOmWSEtF88NMTECq/9M0LI07wlLGho2XjvteMouywHiZX2+nCFgS82zKFQAHCfWQRGbR64J+SLCELXsvhWylnnhkgM0BSjzWjqksUwMved6bF3j+ZtcSl4hJ1qR01Y++sBqCWKtG4hLTnhC8llpmlrRLpYlNLZkKy61e0tu8N3jKdpvWvTEuiaBn4wsB5N70CPUj3rWPNOgSDPOdwKtZ06Z4eG47Y6sAvOzgvemU/J42rX/7vu+D5NMHph4NDWG2gm8S9HwvsA9MuDyEaqnbs54V8LJnqwVttNBsZVsK0qKSntF6PZzV8MwyQRjq4W7Z8FcAq4EzxOlWC3LVQ54qS9xX8tEh6kvvAZb96JSYQceDXTf8MwJO969SYIpq4zipGovtn5Ei4KFPktW7gWc+8ZiYneV1TRvw/lNcz87Nb+0e4uBE8buPQWsaj7h2pk0xx/iuENh3LXUfCgG7IfgwImhbygYu5BIN2VjP2G2lxLmtb4o3xKFRA1VgphOfGUEzJcChoTHdUG9Ve0731qGVqU++2c67G1ITAN2OVjksiEe6LS33h92arvJaPbsgf4SEqeXXPyGA/QbZ7SEqZzKbMI3t/uzSrzIYfhxx5nsCvzmkRO8Yqe9b3JcuK95MskPh902EE/dRizYE6ZhOW8AlV/09wI9/5MSxihq50mFR1/VrgG9f2Ij+MeDkGw8Ovu1a0u8SL+nlyE/xvgUYiNvuVFcwQm7/emDw18+viHapyZEm/G3AoLOVv76/v7MNkeHs13EvQ3slhwL/BmodqheFq0D5AAAAAElFTkSuQmCC";
function info(t){return '<span class="info" tabindex="0" role="img" aria-label="'+h(t)+'" data-tip="'+h(t)+'">'+ic("info",14,2)+'</span>'}
function pad(n){return n<10?"0"+n:""+n}
function todayISO(){var d=new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
function diff(s){return Math.round((Date.parse(s)-Date.parse(todayISO()))/864e5)}
var DOW=["SUN","MON","TUE","WED","THU","FRI","SAT"],MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
var DOWL=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"],MONL=["January","February","March","April","May","June","July","August","September","October","November","December"];
function dp(s){var d=new Date(Date.parse(s));return {dow:DOW[d.getUTCDay()],day:d.getUTCDate(),mon:MON[d.getUTCMonth()]}}
function fmt(s){var p=dp(s);return p.dow.charAt(0)+p.dow.slice(1).toLowerCase()+" "+p.day+" "+p.mon}
function when(s){if(!s)return "No date";var n=diff(s);if(n<0)return Math.abs(n)+(Math.abs(n)===1?" day":" days")+" overdue";if(n===0)return "Today";if(n===1)return "Tomorrow";return fmt(s)}
function longToday(){var d=new Date();return DOWL[d.getDay()].slice(0,3)+", "+d.getDate()+" "+MON[d.getMonth()]+" "+d.getFullYear()}
function clock(iso){var d=new Date(iso),hh=d.getHours(),m=d.getMinutes(),ap=hh>=12?"pm":"am";hh=hh%12||12;return hh+":"+pad(m)+" "+ap}
function ini(n){return n.split(/\s+/).map(function(w){return w[0]}).slice(0,2).join("").toUpperCase()}
function avc(n){var t=0;for(var i=0;i<n.length;i++)t+=n.charCodeAt(i);return AVC[t%AVC.length]}
function av(n,cls){return '<span class="av '+(cls||"")+'" style="background:'+avc(n)+'">'+h(ini(n))+'</span>'}
function clone(o){return JSON.parse(JSON.stringify(o))}
var IC={list:'<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',bell:'<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9zM10 20a2 2 0 0 0 4 0"/>',grid:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M3 15h18M9 3v18"/>',sync:'<path d="M20 11a8 8 0 0 0-14.5-4M4 4v4h4M4 13a8 8 0 0 0 14.5 4M20 20v-4h-4"/>',left:'<path d="M15 6l-6 6 6 6"/>',right:'<path d="M9 6l6 6-6 6"/>',ext:'<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r=".6" fill="currentColor"/>',
 pulse:'<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
 star:'<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9L3.5 9.7l5.9-.8z"/>',
 check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
 flag:'<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',
 link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
 phone:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
 cal:'<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/>',
 chat:'<path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/>',
 arrow:'<path d="M7 17 17 7M9 7h8v8"/>',
 bolt:'<path d="M13 3 5 13h6l-1 8 8-10h-6z"/>',
 target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>',
 funnel:'<path d="M4 5h16l-6 8v5l-4 2v-7z"/>',
 eye:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
 moon:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
 out:'<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/>',
 chart:'<path d="M5 20V11M12 20V4M19 20v-6"/>',
 x:'<path d="M6 6l12 12M18 6 6 18"/>'
};
function ic(n,s,w){s=s||18;return '<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(w||1.8)+'" stroke-linecap="round" stroke-linejoin="round">'+IC[n]+'</svg>'}
function item(id){return S.items.filter(function(l){return l.id===id})[0]}
function sum(a,f){return a.reduce(function(x,c){return x+c[f]},0)}
function active(l){return l.stage==="Talking"||l.stage==="Meeting set"||l.stage==="Met"}
function open_(l){return l.stage!=="Lost"}
function openFlag(kind,ref){return S.flags.filter(function(f){return f.open&&f.kind===kind&&String(f.ref)===String(ref)})[0]}
function openFlags(){return S.flags.filter(function(f){return f.open})}
function overdue(){return S.items.filter(function(l){return open_(l)&&l.next&&diff(l.next)<0}).sort(function(a,b){return Date.parse(a.next)-Date.parse(b.next)})}
function upcoming(){return S.items.filter(function(l){return open_(l)&&l.next}).sort(function(a,b){return Date.parse(a.next)-Date.parse(b.next)})}
function meetingsSoon(){return S.items.filter(function(l){return open_(l)&&l.action==="Meeting"&&l.next&&diff(l.next)>=0&&diff(l.next)<=1})}
function stagePill(s){return '<span class="chip '+STAGE_CLS[s]+'">'+h(s)+'</span>'}
function isDirty(){return JSON.stringify(S.today)!==JSON.stringify(S.saved||blank())}
function blank(){
  return {leads:S.cfg.leads.map(function(c){return {id:c.id,name:c.name,n:0}}),
          reach:S.cfg.reach.map(function(c){return {id:c.id,name:c.name,sub:c.sub||"",target:c.target,n:0}}),noleads:false};
}
function shape(p){
  var pl=(p&&p.leads)||[],pr=(p&&p.reach)||[];
  return {leads:S.cfg.leads.map(function(c){var o=pl.filter(function(x){return x.id===c.id})[0];return {id:c.id,name:c.name,n:o?o.n:0}}),
          reach:S.cfg.reach.map(function(c){var o=pr.filter(function(x){return x.id===c.id})[0];return {id:c.id,name:c.name,sub:c.sub||"",target:c.target,n:o?o.n:0}}),
          noleads:!!(p&&p.noleads)};
}
function pendingReq(){return S.requests.filter(function(r){return r.status==="pending"})[0]}
function diffReq(r){
  var o=[],c=S.cfg;
  function by(a){var m={};a.forEach(function(x){m[x.id]=x});return m}
  var or=by(c.reach),nr=by(r.reach),ol=by(c.leads),nl=by(r.leads);
  r.reach.forEach(function(x){var p=or[x.id];if(!p)o.push("Add "+x.name+" to reach-outs ("+x.target+" a day)");else{if(p.name!==x.name)o.push("Rename "+p.name+" to "+x.name);if(p.target!==x.target)o.push(x.name+" target "+p.target+" to "+x.target)}});
  c.reach.forEach(function(p){if(!nr[p.id])o.push("Remove "+p.name+" from reach-outs")});
  r.leads.forEach(function(x){var p=ol[x.id];if(!p)o.push("Add "+x.name+" to new leads");else if(p.name!==x.name)o.push("Rename "+p.name+" to "+x.name)});
  c.leads.forEach(function(p){if(!nl[p.id])o.push("Remove "+p.name+" from new leads")});
  return o;
}
function tmin(t){var m=/(\d{1,2}):(\d\d)/.exec(t||"");return m?(+m[1])*60+(+m[2]):-1}
function status(){
  var items=[],now=new Date(),nm=now.getHours()*60+now.getMinutes();
  /* things for the rest of today, plus anything past its date and still not marked attended */
  S.items.filter(function(l){return open_(l)&&l.next&&diff(l.next)<=0}).sort(function(a,b){
    var da=Date.parse(a.next),db=Date.parse(b.next);return da!==db?da-db:tmin(a.time)-tmin(b.time)}).forEach(function(l){
    var d=diff(l.next),a=(l.action||"Next step"),tm=tmin(l.time);
    if(d<0){var n=Math.abs(d);items.push({txt:l.name+": what happened? ("+a.toLowerCase()+", "+n+(n===1?" day":" days")+" ago)",cls:"c-bad"})}
    else if(tm>=0&&tm<nm)items.push({txt:l.name+": what happened at "+l.time+"?",cls:"c-warn"});
    else items.push({txt:l.name+": "+a.toLowerCase()+(l.time?" at "+l.time:" today"),cls:"s-talk"});
  });
  if(S.role==="ceo"&&pendingReq())items.push({txt:"1 change waiting for your approval",cls:"c-warn"});
  var n=items.length;
  /* open flags are shown, but they are not counted as things to look at */
  var of=openFlags();
  if(of.length)items.push({txt:of.length+(of.length===1?" flag":" flags")+" open, waiting on "+KEEPER(),cls:"c-gray"});
  return {items:items,head:n===0?"Everything is on track":(n===1?"1 thing to look at":n+" things to look at"),n:n};
}
function gauge(pct){
  var N=27,cx=140,cy=136,r=104,on=Math.round(N*Math.min(pct,1)),out="";
  for(var i=0;i<N;i++){
    var th=180-(180*i/(N-1)),rad=th*Math.PI/180,x=cx+r*Math.cos(rad),y=cy-r*Math.sin(rad);
    var sc=.62+.38*Math.sin(rad),w=13*sc+2,hh=26*sc+3,col;
    if(i<on)col="#F26A1B";else if(i<on+3&&pct<1)col="#FFD6BC";else col="#E9E8E5";
    out+='<rect x="'+(-w/2)+'" y="'+(-hh/2)+'" width="'+w+'" height="'+hh+'" rx="'+(w/2)+'" fill="'+col+'" transform="translate('+x.toFixed(1)+' '+y.toFixed(1)+') rotate('+(90-th).toFixed(1)+')"/>';
  }
  return '<svg viewBox="0 0 280 150" width="100%" role="img" aria-label="Reach-out progress">'+out+'</svg>';
}
function flagBtn(kind,id,f){
  return '<button class="circ flag '+(f?"on":"")+'" data-act="flag" data-k="'+kind+'" data-id="'+h(id)+'" aria-label="'+(f?"Flag open":"Raise a red flag")+'" title="'+(f?"Flag open":"Raise a red flag")+'">'+ic("flag",16)+'</button>';
}
/* ---------- data layer ---------- */
function mapItem(r){return {id:r.id,name:r.name,company:r.company||"",from:r.found_on||"",stage:r.stage,action:r.action||"",next:r.next_date||"",time:r.next_time||"",note:r.note||"",detail:r.next_detail||"",created:r.created_at||"",updated:r.updated_at||""}}
function mapFlag(r){return {id:r.id,kind:r.kind,ref:r.ref,title:r.title,note:r.note||"",open:!!r.open}}
async function loadAll(keepDraft){
  var d=todayISO();
  var pre=[loadNotifs().catch(function(){}),loadCL().catch(function(){})];if(!S._setLoaded){S._setLoaded=1;pre.push(loadSheetSetting().catch(function(){}))}
  var wasDirty=S.saved!==undefined&&S.role==="keeper"&&isDirty();
  var res=await Promise.all([
    sb.from("config").select("*").limit(1).single(),
    sb.from("items").select("*").order("id"),
    sb.from("flags").select("*").order("id"),
    sb.from("checkins").select("*").eq("day",d).maybeSingle(),
    sb.from("change_requests").select("*").order("id",{ascending:false}).limit(5),
    sb.from("checkins").select("day,status,payload,submitted_at").eq("status","submitted").not("payload","is",null).order("day",{ascending:false}).limit(1),
    sb.from("item_comments").select("*").order("id").limit(3000),
    sb.from("brands").select("*").limit(1).maybeSingle()
  ]);
  for(var i=0;i<res.length;i++){if(res[i].error)throw res[i].error}
  var raw=[];for(var j=0;j<res.length;j++)raw.push(res[j].data);
  applyRaw(raw,keepDraft&&wasDirty);
  if(S.view==="perf")pre.push(loadHist());
  await Promise.all(pre);
  cacheSave(raw);
}
function applyRaw(r,keep){
  S.cfg=r[0];S.items=(r[1]||[]).map(mapItem);S.flags=(r[2]||[]).map(mapFlag);S.checkin=r[3];S.requests=r[4]||[];S.latest=(r[5]&&r[5][0])||null;S.comments=(r[6]||[]).map(mapCmt);S.brand=r[7]||null;
  var c=S.checkin;
  S.away=c&&c.status==="away"?{on:true,back:c.back_on||"",note:c.away_note||""}:{on:false,back:"",note:""};
  S.saved=c&&c.payload?shape(c.payload):null;
  S.submittedAt=c&&c.submitted_at?c.submitted_at:null;
  if(!keep)S.today=clone(S.saved||blank());
}
function cacheSave(raw){try{if(!S.uid)return;var r2=raw.slice();r2[6]=(raw[6]||[]).slice(-400);localStorage.setItem("kl_c1",JSON.stringify({u:S.uid,t:Date.now(),role:S.role,raw:r2,notifs:(S.notifs||[]).slice(0,40),cl:S.cl||[]}))}catch(e){}}
function cacheRead(uid){try{var c=JSON.parse(localStorage.getItem("kl_c1")||"null");if(c&&c.u===uid&&c.raw&&c.raw.length>=8&&Date.now()-c.t<6048e5)return c}catch(e){}return null}
async function loadHist(){
  var r=await sb.rpc("perf_hist");
  if(r.error)throw r.error;S.hist=r.data||[];
}
var rt=null;
function live(){
  if(rt||!sb.channel)return;
  var t;rt=sb.channel("kl").on("postgres_changes",{event:"*",schema:"public"},function(){clearTimeout(t);t=setTimeout(function(){if(S._thread)threadSync();refresh()},400)}).subscribe();
  setInterval(function(){if(S._thread&&!document.hidden)threadSync()},6000);
}
async function guard(fn){
  try{await fn()}catch(e){console.error(e);var pm=e&&e.message&&/PREMIUM_REQUIRED/.test(e.message);if(pm&&window.KLX)window.KLX.upsell(e.message.replace(/^.*PREMIUM_REQUIRED:\s*/,""));else toast("Could not save: "+(e&&e.message?e.message:"unknown error"));try{await loadAll(true)}catch(x){}render()}
}
/* ---------- notifications (web push) ---------- */
var FN=((window.KEEPLINE_CONFIG&&window.KEEPLINE_CONFIG.SUPABASE_URL)||"").replace(/\/$/,"")+"/functions/v1/send-push";
function pushOK(){return "serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window}
function isIOS(){return /iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1)}
function isStandalone(){return (window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true}
function b64u(s){var p="=".repeat((4-s.length%4)%4),b=(s+p).replace(/-/g,"+").replace(/_/g,"/"),r=atob(b),o=new Uint8Array(r.length);for(var i=0;i<r.length;i++)o[i]=r.charCodeAt(i);return o}
async function swReg(){if(!("serviceWorker" in navigator))return null;try{return await navigator.serviceWorker.register("sw.js")}catch(e){return null}}
async function pushSub(){var r=await swReg();if(!r)return null;await navigator.serviceWorker.ready;return await r.pushManager.getSubscription()}
async function savePushSub(sub){var j=sub.toJSON();var r=await sb.from("push_subs").upsert({endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth,role:S.role,ua:(navigator.userAgent||"").slice(0,200)},{onConflict:"endpoint"});if(r.error)throw r.error}
function sameKey(sub,key){try{var k=sub.options&&sub.options.applicationServerKey;if(!k)return false;var u=new Uint8Array(k),s="";for(var i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")===key}catch(e){return false}}
async function pushEnable(){
  if(!pushOK())throw new Error(isIOS()&&!isStandalone()?"On iPhone, first add Keepline to your Home Screen, then open it from there.":"This browser does not support notifications.");
  var perm=Notification.permission==="granted"?"granted":await Notification.requestPermission();
  if(perm!=="granted")throw new Error(perm==="denied"?"Notifications are blocked for this site. Allow them in your browser's site settings, then try again.":"Notifications were not allowed.");
  var reg=await swReg();if(!reg)throw new Error("Could not start the notification service.");await navigator.serviceWorker.ready;
  var kr=await fetch(FN+"?action=pubkey");if(!kr.ok)throw new Error("The notification service is not ready yet.");var key=(await kr.json()).key;
  var sub=await reg.pushManager.getSubscription();
  if(sub&&!sameKey(sub,key)){try{await sub.unsubscribe()}catch(e){}sub=null}
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(key)});
  await savePushSub(sub);S.pushOn=true;
}
async function pushDisable(){var sub=await pushSub();if(sub){try{await sb.from("push_subs").delete().eq("endpoint",sub.endpoint)}catch(e){}try{await sub.unsubscribe()}catch(e){}}S.pushOn=false}
async function pushInit(){
  if(!pushOK()){S.pushOn=false;render();return}
  try{var sub=await pushSub();if(sub&&Notification.permission==="granted"){var okk=true;try{var kr=await fetch(FN+"?action=pubkey");var kj=await kr.json();okk=sameKey(sub,kj.key)}catch(e){}if(okk){await savePushSub(sub);S.pushOn=true}else{try{await sub.unsubscribe()}catch(e){}try{await sb.from("push_subs").delete().eq("endpoint",sub.endpoint)}catch(e){}S.pushOn=false}}else S.pushOn=false}catch(e){S.pushOn=false}
  render();
}
function pushDismissed(){try{return Date.now()-(+localStorage.getItem("kl_push_later")||0)<3*864e5}catch(e){return false}}
function pushCard(){
  if(!S.role||S.pushOn!==false||pushDismissed())return "";
  var can=pushOK(),ios=isIOS()&&!isStandalone();
  if(!can&&!ios)return "";
  if(can&&Notification.permission==="denied")return "";
  return '<div class="banner pushcard"><span class="ic">'+ic("bell",18)+'</span><p><b>Get notified on this device</b><br><span>'+(can?'Updates, comments and meeting reminders, even when Keepline is closed.':'On iPhone, add Keepline to your Home Screen to turn on notifications.')+'</span></p>'
   +'<button class="btn accent small" data-act="'+(can?"push-on":"push-open")+'">'+(can?"Turn on":"How to")+'</button><button class="btn ghost small" data-act="push-later">Not now</button></div>';
}
function pushWhat(){
  var l=S.role==="ceo"?["Operator\u2019s daily update or away note","New comments from the Operator","Updates waiting for your approval","Meeting reminders, 10 minutes before"]:["New comments from the CEO","Flags raised by the CEO","Approved or declined updates","Meeting reminders, 10 minutes before"];
  return '<ul class="pushlist">'+l.map(function(x){return '<li>'+h(x)+'</li>'}).join("")+'</ul>';
}
function pushModal(){
  var can=pushOK(),body;
  if(!can){
    body=isIOS()?'<p class="sub">iPhone only allows notifications for apps added to the Home Screen.</p><ol class="pushlist num"><li>Open Keepline in <b>Safari</b>.</li><li>Tap <b>Share</b>, then <b>Add to Home Screen</b>.</li><li>Open Keepline from your Home Screen and tap the bell.</li></ol>':'<p class="sub">This browser does not support notifications. Try Chrome, Edge, Firefox or Safari.</p>';
    modal('<h3>Notifications</h3>'+body+'<div class="macts"><button class="btn ghost" data-act="close">Close</button></div>');return;
  }
  if(S.pushOn){
    modal('<h3>Notifications are on</h3><p class="sub">This device will get:</p>'+pushWhat()+'<div class="macts"><button class="btn ghost" data-act="push-off">Turn off</button><button class="btn ghost" data-act="push-test">Send a test</button><button class="btn accent" data-act="close">Done</button></div>');
  }else if(Notification.permission==="denied"){
    modal('<h3>Notifications are blocked</h3><p class="sub">Your browser is blocking notifications for this site. Click the lock icon next to the address, set Notifications to Allow, then reload.</p><div class="macts"><button class="btn ghost" data-act="close">Close</button></div>');
  }else{
    modal('<h3>Turn on notifications</h3><p class="sub">This device will get:</p>'+pushWhat()+'<div class="macts"><button class="btn ghost" data-act="close">Not now</button><button class="btn accent" data-act="push-on">Turn on</button></div>');
  }
}

/* ---------- notification feed ---------- */
var NK={checkin:["Daily update","chart"],cm:["Comment","chat"],flag:["Flag","flag"],req:["Approval","check"],fx:["Meeting","cal"],it:["Meeting","cal"],ck:["Checklist","list"]};
function nkind(t){t=t||"";var ks=["checkin","cm","flag","req","fx","it","ck"];for(var i=0;i<ks.length;i++)if(t.indexOf(ks[i])===0)return ks[i];return "x"}
function nmeta(n){return NK[nkind(n.tag)]||["Notification","bell"]}
function nSeen(){try{return +localStorage.getItem("kl_nseen_"+S.role)||0}catch(e){return 0}}
function nSetSeen(x){try{localStorage.setItem("kl_nseen_"+S.role,String(x))}catch(e){}}
function nUnread(){var s=nSeen();return (S.notifs||[]).filter(function(n){return n.id>s}).length}
function nBadge(){var c=nUnread();return c?'<i class="nbadge">'+(c>9?"9+":c)+'</i>':''}
function nAgo(iso){var d=(Date.now()-Date.parse(iso))/1000;if(d<60)return "Just now";if(d<3600)return Math.floor(d/60)+" min ago";if(d<86400)return Math.floor(d/3600)+" h ago";var x=new Date(iso);return x.getDate()+" "+MON[x.getMonth()]+", "+clock(iso)}
function nFull(iso){var x=new Date(iso);return DOWL[x.getDay()].slice(0,3)+", "+x.getDate()+" "+MON[x.getMonth()]+" "+x.getFullYear()+" \u00b7 "+clock(iso)}
async function loadNotifs(){var r=await sb.from("notifs").select("*").order("id",{ascending:false}).limit(40);if(r.error)return;S.notifs=r.data||[];if(document.getElementById("ndrop"))nDropRender()}
function nRow(n,prev){var m=nmeta(n);return '<button class="nrow'+(n.id>prev?" new":"")+'" data-act="n-view" data-id="'+n.id+'"><span class="nic">'+ic(m[1],16)+'</span><span class="ntx"><b>'+h(n.title||"Keepline")+'</b><span>'+h(clip(n.body,90))+'</span><small>'+h(nAgo(n.created_at))+'</small></span></button>'}
function nDropRender(){var d=document.getElementById("ndrop");if(!d)return;var l=S.notifs||[],p=S.nPrev||0;d.querySelector(".nlist").innerHTML=l.length?l.slice(0,15).map(function(n){return nRow(n,p)}).join(""):'<div class="nempty">'+ic("bell",24)+'<b>Nothing yet</b><span>Updates, comments and reminders will show up here.</span></div>'}
function nDropClose(){var w=document.getElementById("nwrap");if(w)w.remove()}
function nDropOpen(){nDropClose();var l=S.notifs||[];S.nPrev=nSeen();if(l.length)nSetSeen(l[0].id);var w=document.createElement("div");w.id="nwrap";w.innerHTML='<div class="nscrim" data-act="n-close"></div><div id="ndrop" class="ndrop" role="dialog" aria-label="Notifications"><div class="nhead"><b>Notifications</b><button data-act="n-settings">Settings</button></div><div class="nlist"></div></div>';document.body.appendChild(w);nDropRender();render()}
function nGo(k){var c=S.role==="ceo";if(k==="fx"||k==="it")return {l:"Open calendar",v:"cal"};if(k==="checkin"||k==="req")return c?{l:k==="req"?"Review update":"Open Pulse",v:"pulse"}:(k==="req"?{l:"Open check-in",v:"today"}:null);if(k==="ck")return {l:"Open checklist",v:"ck"};if(k==="cm"||k==="flag")return {l:"Open Important",v:"items"};return null}
function nDrawerClose(){var w=document.getElementById("ndraw");if(w){w.classList.remove("on");setTimeout(function(){w.remove()},230)}}
function nDrawer(id){var n=(S.notifs||[]).filter(function(x){return x.id===id})[0];if(!n)return;nDropClose();var o=document.getElementById("ndraw");if(o)o.remove();var k=nkind(n.tag),m=nmeta(n),g=nGo(k);
  var more=(S.notifs||[]).filter(function(x){return x.id!==n.id&&nkind(x.tag)===k}).slice(0,4);
  var w=document.createElement("div");w.id="ndraw";
  w.innerHTML='<div class="nscrim" data-act="n-dclose"></div><aside class="ndrawer" role="dialog" aria-modal="true" aria-label="Notification"><div class="ndh"><span class="nic big">'+ic(m[1],20)+'</span><div><small>'+h(m[0])+'</small><b>'+h(n.title||"Keepline")+'</b></div><button class="circ" data-act="n-dclose" aria-label="Close">'+ic("x",17)+'</button></div>'
   +'<div class="ndb"><p>'+h(n.body)+'</p><div class="ndmeta">'+h(nFull(n.created_at))+'</div>'+(more.length?'<h4>Earlier</h4>'+more.map(function(x){return nRow(x,nSeen())}).join(""):'')+'</div>'
   +'<div class="ndf">'+(g?'<button class="btn accent" data-act="n-go" data-k="'+k+'">'+h(g.l)+'</button>':'')+'<button class="btn ghost" data-act="n-dclose">Close</button></div></aside>';
  document.body.appendChild(w);requestAnimationFrame(function(){w.classList.add("on")})}
/* ---------- checklist ---------- */
function ckItem(id){var f=null;(S.cl||[]).forEach(function(l){l.items.forEach(function(i){if(i.id===id)f=i})});return f}
function clPend(l){return l.items.some(function(i){return !!i.done!==!!i.sent_done})}
function clActive(l){if(!l.items.length)return l.status==="open";return !l.items.every(function(i){return i.done})||clPend(l)}
function ckBadge(){if(S.role!=="keeper")return "";var n=0;(S.cl||[]).forEach(function(l){if(clActive(l)&&diff(l.due)<=0)l.items.forEach(function(i){if(!i.done)n++})});return n?'<i class="nbadge">'+(n>9?"9+":n)+'</i>':''}
async function loadCL(){var ab=await Promise.all([sb.from("cl_lists").select("*").order("due",{ascending:true}).order("id",{ascending:true}),sb.from("cl_items").select("*").order("pos").order("id")]);var a=ab[0],b=ab[1];if(a.error||b.error)return;S.cl=(a.data||[]).map(function(l){l.items=(b.data||[]).filter(function(i){return i.list_id===l.id});return l});if(document.getElementById("ckdraw"))ckRender()}
function ckItemHTML(it,ceo,open){
  var chk=ceo?'<span class="ckbox'+(it.done?' on':'')+'">'+(it.done?ic("check",14,2.6):'')+'</span>':'<button class="ckbox'+(it.done?' on':'')+'" data-act="ck-tick" data-id="'+it.id+'"'+(open?'':' disabled')+' aria-label="Mark done">'+(it.done?ic("check",14,2.6):'')+'</button>';
  var fl=it.flagged?'<div class="ckflagnote">'+ic("flag",13)+h(it.flag_note||(ceo?"Flagged":CEO()+" flagged this"))+'</div>':'';
  var act=ceo?'<button class="ckflagbtn'+(it.flagged?' on':'')+'" data-act="'+(it.flagged?'ck-unflag':'ck-flag')+'" data-id="'+it.id+'" aria-label="'+(it.flagged?'Clear flag':'Flag this task')+'" title="'+(it.flagged?'Clear flag':'Flag this task')+'">'+ic("flag",15)+'</button>':'';
  var ff=(ceo&&S.ckFlag===it.id)?'<div class="ckflagform"><input id="ckfn" maxlength="140" placeholder="What is missing? (optional)"><button class="btn accent small" data-act="ck-flag-ok" data-id="'+it.id+'">Flag</button><button class="btn ghost small" data-act="ck-flag-x">Cancel</button></div>':'';
  return '<div class="ckit'+(it.done?' done':'')+(it.flagged?' flagged':'')+'">'+chk+'<div class="ckt"><span>'+h(it.body)+'</span>'+fl+ff+'</div>'+act+'</div>';
}
function ckListHTML(l,ceo){
  var n=l.items.length,d=l.items.filter(function(i){return i.done}).length,open=clActive(l),pend=clPend(l),od=open&&diff(l.due)<0,ed=ceo&&S.ckEdit===l.id&&S.ckEd&&S.ckEd.id===l.id,E=S.ckEd;
  var chip='<span class="chip '+(od?'c-bad':(open?'s-talk':'c-good'))+'">'+h(when(l.due))+'</span>';
  var head=ed?'<input class="ckhin" data-ced="title" maxlength="80" value="'+h(E.title)+'" placeholder="Header"><div class="ckdue ckeditdue"><input type="date" data-ced="due" value="'+h(E.due)+'"></div>':'<div class="ckh"><div><b>'+h(l.title||"Checklist")+'</b><small>'+d+' of '+n+' done</small></div>'+chip+'</div>';
  var bar=ed?'':'<div class="ckbar"><i style="width:'+(n?Math.round(d*100/n):0)+'%"></i></div>';
  var items=ed?E.items.map(function(i,k){return '<div class="ckit"><span class="ckbox'+(i.done?' on':'')+'">'+(i.done?ic("check",14,2.6):'')+'</span><input class="ckin" data-ced="item" data-k="'+k+'" maxlength="300" value="'+h(i.body)+'"><button class="ckflagbtn" data-act="ck-ed-del" data-k="'+k+'" aria-label="Delete task" title="Delete task">'+ic("x",15)+'</button></div>'}).join("")+'<div class="ckit"><span class="ckbox"></span><input class="ckin" id="ckadd-'+l.id+'" data-cedadd="1" maxlength="300" placeholder="Add a task, press Enter"><button class="ckflagbtn" data-act="ck-ed-add" aria-label="Add task" title="Add task">'+ic("plus",15)+'</button></div>':l.items.map(function(i){return ckItemHTML(i,ceo,!ceo)}).join("");
  var foot;
  if(ed)foot='<div class="ckfoot"><span class="muted">Not saved yet</span><span class="ckbtns"><button class="btn ghost small" data-act="ck-ed-cancel">Cancel</button><button class="btn accent small" data-act="ck-ed-save">Save changes</button></span></div>';
  else if(ceo)foot='<div class="ckfoot"><span class="muted">'+(l.submitted_at?(open?'Updated by ':'Sent by ')+h(KEEPER())+' \u00b7 '+h(clock(l.submitted_at)):'Waiting for '+h(KEEPER()))+'</span><span class="ckbtns"><button class="btn ghost small" data-act="ck-edit" data-id="'+l.id+'">Edit</button><button class="btn ghost small" data-act="ck-del" data-id="'+l.id+'">Delete</button></span></div>';
  else if(open)foot='<div class="ckfoot"><span class="muted">'+(pend?'You have unsent updates':(l.submitted_at?'Sent to '+h(CEO())+' \u00b7 '+h(clock(l.submitted_at)):'Not sent yet'))+'</span><button class="btn accent small" data-act="ck-send" data-id="'+l.id+'"'+(pend?'':' disabled')+'>Send to '+h(CEO())+' ('+d+'/'+n+')</button></div>';
  else foot='<div class="ckfoot"><span class="muted">Sent to '+h(CEO())+(l.submitted_at?' \u00b7 '+h(clock(l.submitted_at)):'')+'</span></div>';
  return '<section class="cklist">'+head+bar+items+foot+'</section>';
}
function ckComposer(){
  if(!S.ckNew)return '<button class="btn accent ckadd" data-act="ck-new">'+ic("plus",16)+'New checklist</button>';
  var dr=S.ckDraft||{t:"",d:todayISO(),items:["","",""]},its=dr.items&&dr.items.length?dr.items:[""],tm=new Date(Date.now()+864e5),tmi=tm.getFullYear()+"-"+pad(tm.getMonth()+1)+"-"+pad(tm.getDate());
  var rows=its.map(function(x,i){return '<div class="ckit"><span class="ckbox"></span><input class="ckin" data-comp="1" data-i="'+i+'" maxlength="300" placeholder="Task" value="'+h(x)+'"><button class="ckflagbtn" data-act="ck-row-del" data-i="'+i+'" aria-label="Remove task">'+ic("x",15)+'</button></div>'}).join("");
  return '<div class="ckcomp"><label for="cktitle">Header</label><input id="cktitle" maxlength="80" placeholder="e.g. Friday follow-ups" value="'+h(dr.t||"")+'">'
   +'<label for="ckdue">Due</label><div class="ckdue"><input id="ckdue" type="date" value="'+h(dr.d||todayISO())+'"><button class="btn ghost small" data-act="ck-due" data-d="'+todayISO()+'">Today</button><button class="btn ghost small" data-act="ck-due" data-d="'+tmi+'">Tomorrow</button></div>'
   +'<label>Tasks</label><div class="ckrows">'+rows+'</div><button class="btn ghost small ckrowadd" data-act="ck-row-add">'+ic("plus",14)+'Add task</button>'
   +'<div class="macts"><button class="btn ghost" data-act="ck-newx">Cancel</button><button class="btn accent" data-act="ck-sendnew">Send to '+h(KEEPER())+'</button></div></div>';
}
function ckDraftSave(){var t=document.getElementById("cktitle");if(!t)return;var its=[].map.call(document.querySelectorAll("#ckdraw .ckin[data-comp]"),function(i){return i.value});S.ckDraft={t:t.value,d:document.getElementById("ckdue").value,items:its.length?its:[""]}}
function ckFocusRow(i){setTimeout(function(){var x=document.querySelector('#ckdraw .ckin[data-comp][data-i="'+i+'"]');if(x)x.focus()},30)}
function ckAddItem(lid){var inp=document.getElementById("ckadd-"+lid);if(!inp)return;var val=inp.value.trim();if(!val)return;var l=(S.cl||[]).filter(function(x){return x.id===lid})[0];var pos=l?l.items.reduce(function(m,i){return Math.max(m,i.pos)},-1)+1:0;inp.value="";guard(async function(){var r=await sb.from("cl_items").insert({list_id:lid,body:val,pos:pos});if(r.error)throw r.error;await loadCL();ckRender(true);setTimeout(function(){var x=document.getElementById("ckadd-"+lid);if(x)x.focus()},30)})}
function ckEdStart(l){S.ckEd={id:l.id,title:l.title||"",due:l.due,items:l.items.map(function(i){return {id:i.id,body:i.body,done:i.done,pos:i.pos}}),removed:[]};S.ckEdit=l.id}
function ckEdEnd(){S.ckEd=null;S.ckEdit=null}
function ckEdAdd(){var E=S.ckEd;if(!E)return;var inp=document.getElementById("ckadd-"+E.id);var val=inp?inp.value.trim():"";if(!val)return;E.items.push({id:null,body:val,done:false});ckRender(true);setTimeout(function(){var x=document.getElementById("ckadd-"+E.id);if(x)x.focus()},30)}
function ckEdSave(){var E=S.ckEd;if(!E)return;var pend=document.getElementById("ckadd-"+E.id);if(pend&&pend.value.trim()){E.items.push({id:null,body:pend.value.trim(),done:false});pend.value=""}
  var title=(E.title||"").trim();if(!title){toast("The header cannot be empty.");return}if(!E.due){toast("Pick a due date.");return}
  for(var q=0;q<E.items.length;q++){if(!(E.items[q].body||"").trim()){toast("A task cannot be empty. Use the x to remove it.");return}}
  if(!E.items.length){toast("Keep at least one task.");return}
  var l=(S.cl||[]).filter(function(x){return x.id===E.id})[0];if(!l){ckEdEnd();ckRender(true);return}
  guard(async function(){var r;
    if(title!==(l.title||"")||E.due!==l.due){r=await sb.from("cl_lists").update({title:title,due:E.due}).eq("id",E.id);if(r.error)throw r.error}
    var orig={};l.items.forEach(function(i){orig[i.id]=i});
    for(var k=0;k<E.items.length;k++){var it=E.items[k];if(it.id&&orig[it.id]&&orig[it.id].body!==it.body.trim()){r=await sb.from("cl_items").update({body:it.body.trim()}).eq("id",it.id);if(r.error)throw r.error}}
    if(E.removed.length){r=await sb.from("cl_items").delete().in("id",E.removed);if(r.error)throw r.error}
    var pos=l.items.reduce(function(m,i){return Math.max(m,i.pos)},-1)+1,ins=E.items.filter(function(i){return !i.id}).map(function(i){return {list_id:E.id,body:i.body.trim(),pos:pos++}});
    if(ins.length){r=await sb.from("cl_items").insert(ins);if(r.error)throw r.error}
    ckEdEnd();await loadCL();ckRender(true);toast("Checklist saved.")})}
document.addEventListener("input",function(e){var t=e.target,f=t&&t.getAttribute&&t.getAttribute("data-ced");if(!f||!S.ckEd)return;if(f==="title")S.ckEd.title=t.value;else if(f==="due")S.ckEd.due=t.value;else{var it=S.ckEd.items[+t.getAttribute("data-k")];if(it)it.body=t.value}});
document.addEventListener("keydown",function(e){if(e.key==="Enter"&&e.target&&e.target.getAttribute&&e.target.getAttribute("data-cedadd")){e.preventDefault();ckEdAdd()}});
function ckRender(force){
  var w=document.getElementById("ckdraw");if(!w)return;var a=document.activeElement;if(!force&&a&&w.contains(a)&&/INPUT|TEXTAREA/.test(a.tagName))return;
  ckDraftSave();var ceo=S.role==="ceo",ls=S.cl||[];
  var act=ls.filter(clActive),sent=ls.filter(function(l){return !clActive(l)}).sort(function(x,y){return Date.parse(y.due)-Date.parse(x.due)}).slice(0,6);
  var body=(ceo?ckComposer():'')+(act.length?act.map(function(l){return ckListHTML(l,ceo)}).join(""):'<div class="nempty">'+ic("check",24)+'<b>'+(ceo?"No open checklists":"You are all caught up")+'</b><span>'+(ceo?"Create one and it goes straight to "+h(KEEPER())+".":"New checklists from "+h(CEO())+" will show up here.")+'</span></div>')+(sent.length?'<h4>Sent</h4>'+sent.map(function(l){return ckListHTML(l,ceo)}).join(""):'');
  w.querySelector(".ckbody").innerHTML=body;
}
document.addEventListener("change",function(e){var t=e.target,f=t&&t.getAttribute&&t.getAttribute("data-ckf");if(!f)return;var id=+t.getAttribute("data-id");guard(async function(){var r,v1=t.value.trim();
  if(f==="title"){if(!v1){await loadCL();ckRender(true);toast("The header cannot be empty.");return}r=await sb.from("cl_lists").update({title:v1}).eq("id",id)}
  else if(f==="due"){if(!t.value)return;r=await sb.from("cl_lists").update({due:t.value}).eq("id",id)}
  else{if(!v1){await loadCL();ckRender(true);toast("A task cannot be empty. Use the x to delete it.");return}r=await sb.from("cl_items").update({body:v1}).eq("id",id)}
  if(r.error)throw r.error;await loadCL()})});
document.addEventListener("keydown",function(e){if(e.key!=="Enter"||e.shiftKey)return;var t=e.target;if(!t||!t.getAttribute)return;var la=t.getAttribute("data-ckadd");if(la){e.preventDefault();ckAddItem(+la);return}if(t.getAttribute("data-comp")!==null&&t.classList.contains("ckin")){e.preventDefault();ckDraftSave();var ix=+t.getAttribute("data-i");S.ckDraft.items.splice(ix+1,0,"");ckRender(true);ckFocusRow(ix+1)}});
function ckClose(){var w=document.getElementById("ckdraw");if(w){w.classList.remove("on");setTimeout(function(){w.remove()},230)}}
function ckOpen(){nDropClose();var o=document.getElementById("ckdraw");if(o)o.remove();var w=document.createElement("div");w.id="ckdraw";
  w.innerHTML='<div class="nscrim" data-act="ck-close"></div><aside class="ndrawer" role="dialog" aria-modal="true" aria-label="Checklist"><div class="ndh"><span class="nic big">'+ic("list",20)+'</span><div><small>'+(S.role==="ceo"?"Tasks for "+h(KEEPER()):"From "+h(CEO()))+'</small><b>Checklist</b></div><button class="circ" data-act="ck-close" aria-label="Close">'+ic("x",17)+'</button></div><div class="ndb ckbody"></div></aside>';
  document.body.appendChild(w);ckRender();requestAnimationFrame(function(){w.classList.add("on")})}
/* ---------- login / boot ---------- */
function roleOf(email){email=(email||"").toLowerCase();return email===EMAIL.ceo?"ceo":(email===EMAIL.keeper?"keeper":null)}
async function enter(session){
  S.uid=session.user.id;var cc=cacheRead(S.uid);
  S.role=roleOf(session.user.email)||(cc&&cc.role)||null;
  if(!S.role){try{var rr=await sb.rpc("app_role");S.role=rr.data||null}catch(e){S.role=null}}
  if(!S.role){await sb.auth.signOut();S.loginErr="This account has no access.";S.booting=false;render();return}
  S.view=S.role==="ceo"?"pulse":"today";S.filter="All";
  if(cc){var ok=false;try{applyRaw(cc.raw,false);S.notifs=cc.notifs||[];S.cl=cc.cl||[];ok=true}catch(e){ok=false}
    if(ok){S.booting=false;render();live();pushInit();if(window.KLT)KLT.init();try{await loadAll(true);render()}catch(e){}return}}
  try{await loadAll(false)}catch(e){S.error="Could not load data: "+(e.message||e)+". Did you run the SQL files in Supabase?"}
  S.booting=false;render();live();pushInit();if(window.KLT)KLT.init();
}
async function doLogin(){
  var um=S.loginMode==="user",pw=document.getElementById("pw").value,un=um?((document.getElementById("un")||{}).value||"").trim().toLowerCase():"";
  if(um){S.loginUn=un;if(!un){S.loginErr="Enter your username.";render();return}}
  if(!pw){S.loginErr="Enter the password.";render();return}
  S.busy=true;S.loginErr="";render();
  var r=await sb.auth.signInWithPassword({email:um?un.replace(/@.*$/,"")+"@keepline.test":EMAIL[S.loginRole],password:pw});
  S.busy=false;
  if(r.error||!r.data.session){S.loginErr=um?"Wrong username or password.":"Wrong password for "+(S.loginRole==="ceo"?"the CEO":"the Operator")+".";render();return}
  try{if(um)localStorage.setItem("kl_mode","user");else{localStorage.setItem("kl_role",S.loginRole);localStorage.setItem("kl_mode","role")}}catch(e){}
  await enter(r.data.session);
}
async function boot(){
  if(!ready){S.booting=false;render();return}
  var r=await sb.auth.getSession();
  if(r.data&&r.data.session){await enter(r.data.session)}else{S.booting=false;render()}
  setInterval(refresh,45000);
  document.addEventListener("visibilitychange",function(){if(!document.hidden)refresh()});
}
async function refresh(){
  if(!S.role||document.hidden||layer.innerHTML)return;
  var a=document.activeElement;if(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))return;
  try{await loadAll(true);render()}catch(e){}
}
/* ---------- views: shared ---------- */
function header(){
  var ceo=S.role==="ceo";
  var tabs=ceo?[["pulse","Pulse","pulse"],["items","Important","star"],["perf","Performance","chart"]]:[["today","Check-in","check"],["items","Important","star"],["perf","Performance","chart"]];
  if(window.KLV1)tabs=KLV1.tabs(tabs);
  var nav=tabs.map(function(t){return '<button data-act="nav" data-v="'+t[0]+'" class="'+(S.view===t[0]?"on":"")+'">'+ic(t[2],17)+t[1]+'</button>'}).join("");
  var nm=ceo?CEO():KEEPER();
  return '<div class="top"><div class="logo"><img src="'+LOGO+'" alt="Keepline"></div>'
   +'<nav class="nav" aria-label="Sections">'+nav+'</nav>'
   +'<div class="right"><button class="tbell tck'+(ceo?' ceo2':'')+'" data-act="ck-open" aria-label="'+(ceo?'My to-do and checklist':'Checklist')+'" title="'+(ceo?'My to-do and checklist':'Checklist')+'">'+ic("list",18)+ckBadge()+'</button><div class="user" data-act="account" role="button" tabindex="0" title="Account and plan"><button class="tbell bellin'+(S.pushOn?'':' off')+'" data-act="n-open" aria-label="Notifications" title="Notifications">'+ic("bell",18)+nBadge()+'</button><span class="av" style="background:'+(ceo?"#F26A1B":"#2F7BF5")+'">'+h(ini(nm))+'</span><div><b>'+h(nm)+'</b>'+(nm===(ceo?"CEO":"Operator")?'':'<small>'+(ceo?"CEO":"Operator")+'</small>')+'</div></div>'
   +'<button class="circ signout" data-act="signout" aria-label="Sign out" title="Sign out">'+ic("out",17)+'</button></div></div>';
}

/* ---------- calendar + sheet ---------- */
var FIXED=[{t:"Mashreq Bank team",s:"11:30",e:"12:00",d:[1,2,3,4,5]},{t:"Mashreq Bank team",s:"17:00",e:"18:00",d:[1,2,3,4,5]}];
var MONF=["January","February","March","April","May","June","July","August","September","October","November","December"];
function tmin(x){return x&&/^\d\d:\d\d/.test(x)?(+x.slice(0,2))*60+(+x.slice(3,5)):-1}
function t12(x){if(tmin(x)<0)return "";var hh=+x.slice(0,2),m=x.slice(3,5),ap=hh>=12?"pm":"am";hh=hh%12||12;return hh+":"+m+" "+ap}
function dayEvents(iso){
  var dow=new Date(iso+"T00:00:00").getDay(),ev=[];
  FIXED.forEach(function(f){if(f.d.indexOf(dow)>-1)ev.push({t:f.t,s:f.s,e:f.e,k:"fixed",m:tmin(f.e)-tmin(f.s)})});
  S.items.forEach(function(l){if(open_(l)&&l.next===iso)ev.push({t:l.name+(l.company?" \u00b7 "+l.company:""),s:l.time||"",e:"",k:"item",a:l.action||"Next step",m:30})});
  (S.gcal||[]).forEach(function(g){if(g.day===iso)ev.push({t:g.title,s:g.s||"",e:g.e||"",k:"google",m:(tmin(g.e)>=0&&tmin(g.s)>=0)?tmin(g.e)-tmin(g.s):30})});
  ev.sort(function(a,b){return (tmin(a.s)<0?9999:tmin(a.s))-(tmin(b.s)<0?9999:tmin(b.s))});
  return ev;
}
function busyLevel(ev){var m=0;ev.forEach(function(x){m+=x.m||30});return m>=240?3:(m>=120?2:(m>0?1:0))}
function calHTML(){
  var cm=S.calM||(S.calM={y:new Date().getFullYear(),m:new Date().getMonth()}),td=todayISO();
  var first=new Date(cm.y,cm.m,1),lead=(first.getDay()+6)%7,dim=new Date(cm.y,cm.m+1,0).getDate(),cells="";
  for(var i=0;i<lead;i++)cells+='<i class="cd off"></i>';
  for(var d=1;d<=dim;d++){
    var iso=cm.y+"-"+pad(cm.m+1)+"-"+pad(d),ev=dayEvents(iso),lv=busyLevel(ev),sel=(S.calSel||td)===iso;
    cells+='<button class="cd l'+lv+(iso===td?" today":"")+(sel?" sel":"")+'" data-act="cal-day" data-d="'+iso+'"><b>'+d+'</b>'+(ev.length?'<span>'+ev.length+'</span>':'')+'</button>';
  }
  var si=S.calSel||td,ev=dayEvents(si),ag=ev.length?ev.map(function(x){
    return '<div class="ev '+x.k+'"><span class="et">'+(x.s?h(t12(x.s))+(x.e?" \u2013 "+h(t12(x.e)):""):"All day")+'</span><div><b>'+h(x.t)+'</b>'+(x.a?'<small>'+h(x.a)+'</small>':(x.k==="google"?'<small>Google Calendar</small>':'<small>Fixed meeting</small>'))+'</div></div>'}).join(""):'<div class="muted" style="padding:10px 0">Nothing scheduled.</div>';
  var syncTxt=S.gcalAt?"Synced "+clock(S.gcalAt):"Not synced";
  return '<div class="calwrap"><div class="calhead"><h3>'+MONF[cm.m]+' '+cm.y+'</h3><div class="calnav"><button class="circ" data-act="cal-prev" aria-label="Previous month">'+ic("left",17)+'</button><button class="btn ghost small" data-act="cal-today">Today</button><button class="circ" data-act="cal-next" aria-label="Next month">'+ic("right",17)+'</button></div></div>'
   +'<div class="calgrid"><em>Mon</em><em>Tue</em><em>Wed</em><em>Thu</em><em>Fri</em><em>Sat</em><em>Sun</em>'+cells+'</div>'
   +'<div class="callegend"><span><i class="l1"></i>Light</span><span><i class="l2"></i>Busy</span><span><i class="l3"></i>Packed</span></div>'
   +'<div class="agenda"><div class="agh">'+h(fmt(si))+'</div>'+ag+'</div>'
   +'<div class="macts calacts"><span class="muted" style="font-size:13px;margin-right:auto">'+syncTxt+info("Sync fetches events from Google Calendar. Until Google is connected it shows Keepline items and fixed meetings only.")+'</span>'
   +'<button class="btn ghost" data-act="cal-sync">'+ic("sync",16)+'Sync</button><a class="btn accent" href="https://calendar.google.com/calendar/u/0/r" target="_blank" rel="noopener">'+ic("ext",16)+'Google Calendar</a><button class="btn ghost" data-act="close">Close</button></div></div>';
}
function openCal(){modal(calHTML())}
/* sheet */
function sheetId(u){var m=/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/.exec(u||"");return m?m[1]:""}
function sheetBar(){
  var u=S.sheet&&S.sheet.url;
  if(!u)return '<button class="btn ghost small" data-act="sheet-link">'+ic("grid",15)+'Link Google Sheet</button>';
  return '<a class="btn ghost small" href="'+h(u)+'" target="_blank" rel="noopener">'+ic("ext",15)+'Open sheet</a><button class="btn ghost small" data-act="sheet-sync">'+ic("sync",15)+'Sync'+(S.sheet.at?'<span class="muted" style="margin-left:6px;font-weight:400">'+h(clock(S.sheet.at))+'</span>':'')+'</button>';
}
function parseCSV(t){var r=[],row=[],c="",q=false;for(var i=0;i<t.length;i++){var ch=t[i];if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}else if(ch==='"')q=true;else if(ch===","){row.push(c);c=""}else if(ch==="\n"||ch==="\r"){if(ch==="\r"&&t[i+1]==="\n")i++;row.push(c);r.push(row);row=[];c=""}else c+=ch}if(c!==""||row.length){row.push(c);r.push(row)}return r}
function sheetModal(){
  var sh=S.sheet||{},rows=sh.rows||[];
  var tbl=rows.length?'<div class="sheetscroll"><table class="sheet"><thead><tr>'+rows[0].map(function(c){return '<th>'+h(c)+'</th>'}).join("")+'</tr></thead><tbody>'+rows.slice(1,201).map(function(r){return '<tr>'+r.map(function(c){return '<td>'+h(c)+'</td>'}).join("")+'</tr>'}).join("")+'</tbody></table></div>':'<div class="muted" style="padding:14px 0">The sheet is empty.</div>';
  modal('<div class="calwrap"><h3>Sheet preview</h3><p class="sub">'+(sh.at?'Synced '+h(clock(sh.at))+' \u00b7 ':'')+(rows.length?(rows.length-1)+' rows':'')+'</p>'+tbl
   +'<div class="macts"><button class="btn ghost" data-act="sheet-link">Change link</button><button class="btn ghost" data-act="sheet-sync">'+ic("sync",16)+'Sync again</button><a class="btn accent" href="'+h(sh.url||"#")+'" target="_blank" rel="noopener">'+ic("ext",16)+'Open in Google Sheets</a><button class="btn ghost" data-act="close">Close</button></div></div>');
}
function saveSheet(){try{localStorage.setItem("kl_sheet",JSON.stringify({url:S.sheet&&S.sheet.url||""}))}catch(e){}
  if(sb&&S.role)sb.from("settings").upsert({key:"sheet",value:{url:S.sheet&&S.sheet.url||""}}).then(function(){},function(){})}
async function loadSheetSetting(){
  try{var l=JSON.parse(localStorage.getItem("kl_sheet")||"null");if(l&&l.url&&!S.sheet)S.sheet={url:l.url}}catch(e){}
  try{var r=await sb.from("settings").select("value").eq("key","sheet").maybeSingle();if(r.data&&r.data.value&&r.data.value.url){S.sheet=Object.assign({},S.sheet||{},{url:r.data.value.url})}}catch(e){}
}
async function syncSheet(){
  var id=sheetId(S.sheet&&S.sheet.url);if(!id)throw new Error("Paste a valid Google Sheet link first.");
  var r=await fetch("https://docs.google.com/spreadsheets/d/"+id+"/gviz/tq?tqx=out:csv");
  if(!r.ok)throw new Error("Could not read the sheet. Set sharing to Anyone with the link: Viewer.");
  var t=await r.text();if(/^\s*<(!doctype|html)/i.test(t))throw new Error("Could not read the sheet. Set sharing to Anyone with the link: Viewer.");
  S.sheet.rows=parseCSV(t);S.sheet.at=new Date().toISOString();sheetModal();
}
function titlebar(t,extra){
  return '<div class="titlebar"><h1>'+t+'</h1><div class="tools">'+(extra||"")+'<button class="tcal datebtn" data-act="cal-open" title="Open calendar" aria-label="Open calendar">'+ic("cal",17)+h(longToday())+'</button></div></div>';
}
/* ---------- day mood ---------- */
function moodIcon(k){
  var sh='<ellipse cx="60" cy="102" rx="30" ry="5" fill="#000" opacity=".10"/>';
  var face=function(x,y,s){ s=s||"smile";
    var eyes=s==="sleep"?'<path d="M'+(x-13)+' '+y+' q4 4 8 0M'+(x+5)+' '+y+' q4 4 8 0" stroke="#3A2A20" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
      :'<ellipse cx="'+(x-9)+'" cy="'+y+'" rx="2.8" ry="3.4" fill="#2E2118"/><ellipse cx="'+(x+9)+'" cy="'+y+'" rx="2.8" ry="3.4" fill="#2E2118"/><circle cx="'+(x-8.2)+'" cy="'+(y-1.2)+'" r="1" fill="#fff"/><circle cx="'+(x+9.8)+'" cy="'+(y-1.2)+'" r="1" fill="#fff"/>';
    var mouth=s==="worry"?'<path d="M'+(x-4)+' '+(y+9)+' q4 -4 8 0" stroke="#2E2118" stroke-width="2.2" fill="none" stroke-linecap="round"/>'
      :(s==="sleep"?'<ellipse cx="'+x+'" cy="'+(y+8)+'" rx="2.2" ry="2.6" fill="#2E2118" opacity=".8"/>'
      :'<path d="M'+(x-5)+' '+(y+6)+' q5 6 10 0" stroke="#2E2118" stroke-width="2.4" fill="none" stroke-linecap="round"/>');
    return eyes+'<circle cx="'+(x-16)+'" cy="'+(y+6)+'" r="4.2" fill="#FF7A7A" opacity=".45"/><circle cx="'+(x+16)+'" cy="'+(y+6)+'" r="4.2" fill="#FF7A7A" opacity=".45"/>'+mouth};
  var defs='<defs><radialGradient id="mS" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#FFF1A8"/><stop offset=".45" stop-color="#FFC21A"/><stop offset="1" stop-color="#F5870A"/></radialGradient>'
   +'<linearGradient id="mC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#CFDDF2"/></linearGradient>'
   +'<linearGradient id="mR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9EFFA"/><stop offset="1" stop-color="#9FB3D3"/></linearGradient>'
   +'<linearGradient id="mD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5BB4FF"/><stop offset="1" stop-color="#2B7FE0"/></linearGradient>'
   +'<radialGradient id="mM" cx=".3" cy=".3" r=".9"><stop offset="0" stop-color="#FFF6C9"/><stop offset=".55" stop-color="#FFD960"/><stop offset="1" stop-color="#F2A93B"/></radialGradient></defs>';
  var rays=function(cx,cy,r1,r2,n){var o="";for(var i=0;i<n;i++){var t=i*2*Math.PI/n,x1=cx+r1*Math.cos(t),y1=cy+r1*Math.sin(t),x2=cx+r2*Math.cos(t),y2=cy+r2*Math.sin(t);o+='<line x1="'+x1.toFixed(1)+'" y1="'+y1.toFixed(1)+'" x2="'+x2.toFixed(1)+'" y2="'+y2.toFixed(1)+'" stroke="#FFB41F" stroke-width="6" stroke-linecap="round"/>'}return o};
  var cloud=function(dx,dy,fill,sc){return '<g transform="translate('+dx+' '+dy+') scale('+sc+')"><g fill="url(#'+fill+')"><circle cx="38" cy="62" r="19"/><circle cx="62" cy="50" r="25"/><circle cx="85" cy="62" r="19"/><rect x="38" y="62" width="47" height="19" rx="9"/></g>'
    +'<ellipse cx="62" cy="79" rx="36" ry="5" fill="#6C86B5" opacity=".18"/><ellipse cx="50" cy="40" rx="11" ry="6" fill="#fff" opacity=".75" transform="rotate(-25 50 40)"/></g>'};
  var body;
  if(k==="sun")body=sh+'<g>'+rays(60,52,34,43,8)+'</g><circle cx="60" cy="52" r="29" fill="url(#mS)"/><ellipse cx="49" cy="38" rx="10" ry="6" fill="#fff" opacity=".55" transform="rotate(-30 49 38)"/>'+face(60,52,"smile");
  else if(k==="part")body=sh+'<g>'+rays(84,36,22,29,8)+'</g><circle cx="84" cy="36" r="19" fill="url(#mS)"/><ellipse cx="78" cy="29" rx="6" ry="3.5" fill="#fff" opacity=".55" transform="rotate(-30 78 29)"/>'+cloud(-4,12,"mC",1)+face(58,74,"smile");
  else if(k==="rain")body=sh+cloud(0,-2,"mR",1)+'<g fill="url(#mD)"><path d="M44 84 q-4 8 0 10 q4 -2 0 -10z"/><path d="M62 88 q-4 8 0 10 q4 -2 0 -10z"/><path d="M80 84 q-4 8 0 10 q4 -2 0 -10z"/></g>'+face(62,64,"worry");
  else if(k==="sleep")body=sh+cloud(0,4,"mC",1)+face(62,72,"sleep")+'<text x="92" y="30" font-size="14" font-weight="700" fill="#8EA3C7" font-family="sans-serif">z</text><text x="100" y="18" font-size="10" font-weight="700" fill="#B3C2DC" font-family="sans-serif">z</text>';
  else body=sh+'<path d="M78 24a34 34 0 1 0 22 52 28 28 0 0 1-22-52z" fill="url(#mM)"/><ellipse cx="46" cy="40" rx="8" ry="5" fill="#fff" opacity=".55" transform="rotate(-35 46 40)"/>'+face(56,62,"sleep").replace(/<circle cx="[^"]+" cy="[^"]+" r="4.2"[^>]*\/>/g,"")+'<text x="92" y="30" font-size="13" font-weight="700" fill="#E0A03A" font-family="sans-serif">z</text>';
  return '<svg class="mood3d" viewBox="0 0 120 110" width="34" height="31" role="img" aria-hidden="true">'+defs+body+'</svg>';
}
function dayMood(st,sv,has,away,pct,hasTarget,lt){
  var hr=new Date().getHours();
  if(away)return {k:"moon",t:"Quiet day",s:KEEPER()+" is away"+(S.away.back?" until "+fmt(S.away.back):"")+". No outreach expected."};
  if(!has)return hr>=17?{k:"rain",t:"No update today",s:KEEPER()+" has not shared today\u2019s update."}:{k:"sleep",t:"Quiet so far",s:"Waiting for "+KEEPER()+"\u2019s update."};
  var sc=0,good=[],bad=[];
  if(hasTarget){if(pct>=1){sc+=2;good.push("outreach target hit")}else if(pct>=.8){sc+=1;good.push("outreach on pace")}else if(pct<.5){sc-=1;bad.push("outreach behind")}else bad.push("outreach slightly behind")}
  if(lt>0){sc+=1;good.push("new leads found")}else if(sv.noleads){good.push("no leads, confirmed")}else{sc-=1;bad.push("no leads reported")}
  if(st.n===0){sc+=1;good.push("nothing waiting on you")}else if(st.n>=2){sc-=1;bad.push("follow-ups waiting")}else bad.push("one follow-up waiting");
  if(st.items.some(function(i){return i.cls==="c-bad"})){sc-=1;bad.push("something overdue")}
  var k=sc>=3?"sun":(sc>=1?"part":"rain"),t=k==="sun"?"A healthy day":(k==="part"?"A steady day":"Needs a look");
  var ph=(k==="rain"?bad.concat(good):good.concat(bad)).slice(0,3).join(", ");
  return {k:k,t:t,s:ph.charAt(0).toUpperCase()+ph.slice(1)+"."};
}
function mtgToday(){
  var ev=dayEvents(todayISO()).filter(function(x){return x.k!=="item"||x.a==="Meeting"});
  if(!ev.length)return "";
  var g=[],ix={};ev.forEach(function(x){var key=x.t;if(!(key in ix)){ix[key]=g.length;g.push({t:x.t,ts:[]})}if(x.s)g[ix[key]].ts.push(t12(x.s))});
  return '<span class="chip c-meet"><span class="mi">'+ic("cal",14)+'</span>Meetings today: '+g.slice(0,2).map(function(x){return h(x.t)+(x.ts.length?" "+h(x.ts.join(", ")):"")}).join(" \u00b7 ")+(g.length>2?" +more":"")+'</span>';
}
/* ---------- CEO ---------- */
function ceoPulse(){
  var stale=!S.saved&&S.latest?S.latest:null,sv=S.saved||(stale?stale.payload:blank()),away=S.away.on,st=status(),has=!!S.saved;
  var issues=st.items.length?st.items.map(function(i){return '<span class="chip '+i.cls+'">'+h(i.txt)+'</span>'}).join(""):'<span class="chip c-good">Nothing needs you</span>';
  var fresh;
  if(away)fresh='<div class="fresh"><b class="g"></b>'+h(KEEPER())+' away until '+h(S.away.back?fmt(S.away.back):"further notice")+(S.away.note?' ('+h(S.away.note)+')':"")+'</div>';
  else if(has&&S.submittedAt)fresh='<div class="fresh"><b></b>'+h(KEEPER())+' \u00b7 '+h(clock(S.submittedAt))+'</div>';
  else fresh='<div class="fresh"><b class="g"></b>No check-in yet</div>';
  var imp=S.items.filter(active).length,ms=meetingsSoon();
  var msub=ms.length?ms.map(function(l){return h(l.name)+", "+(l.time?h(l.time)+" ":"")+(diff(l.next)===0?"today":"tomorrow")}).join("<br>"):"";
  var lt0=sum(sv.leads,"n"),rt0=sum(sv.reach,"n"),tt0=sum(sv.reach,"target"),dm=dayMood(st,sv,has,away,tt0?rt0/tt0:0,tt0>0,lt0);
  var hero='<section class="card c12"><div class="hero"><div class="heroL"><div class="heroT"><div class="lbl"><i>'+ic("eye",18)+'</i>Overview<span class="moodpill">'+moodIcon(dm.k)+h(dm.t)+'</span></div>'
   +'<h2>'+h(st.head)+'</h2><div class="issues">'+mtgToday()+issues+'</div></div></div>'
   +'<div class="stats2"><div class="stat"><span>Important conversations</span><div><div class="big">'+imp+'</div></div></div>'
   +'<div class="stat"><span>Meetings by tomorrow'+(ms.length?info(ms.map(function(l){return l.name+", "+(l.time?l.time+" ":"")+(diff(l.next)===0?"today":"tomorrow")}).join("; ")):'')+'</span><div><div class="big">'+ms.length+'</div>'+(ms.length?'':"")+'</div></div></div></div></section>';
  var lt=sum(sv.leads,"n"),rt=sum(sv.reach,"n"),tt=sum(sv.reach,"target"),pct=tt?rt/tt:0;
  var cls=pct>=.8?"c-good":"c-warn",txt=pct>=1?"Target hit":(pct>=.8?"On pace":"Behind");
  var chip=away?'<span class="chip c-gray">Away</span>':(has?'<span class="chip '+cls+'">'+txt+'</span>':'<span class="chip c-gray">Waiting</span>');
  var body="",note="";
  if(away){
    note='<div class="awaybox"><span class="circ">'+ic("moon",18)+'</span><div><b>'+h(KEEPER())+' away until '+h(S.away.back?fmt(S.away.back):"further notice")+'</b>'+info('No outreach is expected until they are back.')+'</div></div>';
  }else if(!has){
    note='<div class="awaybox"><span class="circ">'+ic("check",18)+'</span><div><b>No check-in yet</b>'+info(KEEPER()+' has not submitted today\'s numbers.')+'</div></div>';
  }
  if(has||stale){
    var lrows=sv.leads.map(function(c){return '<div class="lrow"><b>'+h(c.name)+'</b><em>'+c.n+'</em></div>'}).join("");
    var rrows=sv.reach.map(function(c){
      var p=Math.min(100,Math.round(c.n/c.target*100));
      return '<div class="ch"><b title="'+h(c.name)+'">'+h(c.name)+'</b><div class="bar"><i class="'+(c.n>=c.target?"full":"")+'" style="width:'+p+'%"></i></div><em>'+c.n+'/'+c.target+'</em></div>';
    }).join("");
    body='<div class="outgrid"><div class="blk"><div class="bh"><span class="bttl"><b>New leads</b>'+info('Potential clients found today.')+'</span>'+flagBtn("section","leads",openFlag("section","leads"))+'</div>'
     +'<div class="bignum">'+lt+'</div><div class="cap">'+(sv.noleads?'Confirmed none'+info(KEEPER()+' confirmed there were no leads today.'):'today')+'</div>'+lrows+'</div>'
     +'<div class="blk"><div class="bh"><span class="bttl"><b>Cold Outreach</b>'+info('Messages and calls sent to decision-makers today.')+'</span><span class="r">'+chip+flagBtn("section","reach",openFlag("section","reach"))+'</span></div>'
     +'<div class="reachbody"><div class="gauge">'+gauge(pct)+'<div class="mid"><div class="big">'+rt+'<small>/'+tt+'</small></div><span>completed</span></div></div><div class="chs" style="margin-top:0">'+rrows+'</div></div></div></div>';
  }
  if(note)body=note+(stale?'<div class="stale">Last update: '+h(fmt(stale.day))+(stale.submitted_at?" at "+h(clock(stale.submitted_at)):"")+'</div>':"")+body;
  var out='<section class="card c12"><div class="cardhead"><div class="lbl"><i>'+ic("target",18)+'</i>Outreach today</div><div class="cardnote">'+fresh+'</div></div>'+body+'</section>';
  var up=upcoming(),rows=up.slice(0,5).map(function(l){
    var n=diff(l.next),p=dp(l.next),cl=n<0?"late":(n===0?"today":""),f=openFlag("item",l.id);
    return '<div class="row"><div class="date '+cl+'"><small>'+p.dow+'</small><b>'+p.day+'</b></div>'
     +'<div class="who"><b>'+h(l.name)+'</b><span>'+h(l.company)+' · from '+h(l.from)+'</span><span class="note"><span class="act '+(n<0?"late":"")+'">'+h(l.action)+(l.time?" at "+h(l.time):"")+(n<0?", "+h(when(l.next)):"")+'.</span> '+h(l.note)+'</span>'+ddisp(l)+'</div>'
     +stagePill(l.stage)+'<div class="rowact">'+cmtBtn(l.id)+doneBtn(l)+flagBtn("item",l.id,f)+'</div></div>';
  }).join("");
  var coming='<section class="card c7"><div class="cardhead"><div class="lbl"><i>'+ic("cal",18)+'</i>Coming up</div><button class="circ" data-act="nav" data-v="items" aria-label="See all">'+ic("arrow",17)+'</button></div>'+(rows||'<div class="empty sm">Nothing planned.</div>')
   +(up.length>5?'<div class="more"><button class="btn ghost small" data-act="nav" data-v="items">See all '+up.length+'</button></div>':"")+'</section>';
  var cnt={};STAGES.concat(["Lost"]).forEach(function(s){cnt[s]=S.items.filter(function(l){return l.stage===s}).length});
  var cols={"Talking":"#2F7BF5","Meeting set":"#F26A1B","Met":"#7A4DE0","Converted":"#1E9E5A"};
  var pipe='<section class="card c5"><div class="cardhead"><div class="lbl"><i>'+ic("funnel",18)+'</i>Pipeline</div>'+(cnt["Lost"]?info(cnt["Lost"]+' did not convert.'):'')+'</div><div class="pipe">'
   +STAGES.map(function(s){return '<div><div class="big">'+cnt[s]+'</div><span>'+s+'</span></div>'}).join("")+'</div>'
   +'</section>';
  return titlebar("Pulse",'<span class="pill plain live"><b class="ld"></b>Live'+info("Live view. You can raise flags and add items.")+'</span>')
   +'<div class="grid">'+reqCard()+hero+(window.KLV1&&KLV1.hideOut()?"":out)+(window.KLV1?KLV1.pulseCard():"")+coming+pipe+'</div>';
}
/* ---------- Important (both) ---------- */
function itemsView(){
  var ceo=S.role==="ceo",f=S.filter,opts=["All","Active","Meetings","Converted","Lost"];
  var list=S.items.slice().sort(function(a,b){    var ra=open_(a)?0:1,rb=open_(b)?0:1;if(ra!==rb)return ra-rb;
    var da=a.next?Date.parse(a.next):9e15,db=b.next?Date.parse(b.next):9e15;return da-db});
  list=list.filter(function(l){
    if(f==="Active")return active(l);if(f==="Meetings")return open_(l)&&l.action==="Meeting";
    if(f==="Converted")return l.stage==="Converted";if(f==="Lost")return l.stage==="Lost";return true});
  var rows=list.map(function(l){
    var fl=openFlag("item",l.id),n=l.next?diff(l.next):0,late=l.next&&n<0&&open_(l);
    var nextc=open_(l)&&l.next?'<b class="act '+(late?"late":"")+'" style="display:block">'+h(l.action||"Next step")+'</b><span class="muted" style="font-size:13px">'+h(when(l.next))+(l.time?" · "+h(l.time):"")+'</span>'+ddisp(l):'<span class="muted">'+(open_(l)?"No date set":"Closed")+'</span>'+(open_(l)?ddisp(l):"");
    var act=ceo?'<div class="rowact">'+cmtBtn(l.id)+doneBtn(l)+flagBtn("item",l.id,fl)+'<button class="btn ghost small" data-act="item-edit" data-id="'+l.id+'">'+ic("edit",15)+'Update</button></div>':'<div class="rowact">'+cmtBtn(l.id)+doneBtn(l)+'<button class="btn ghost small" data-act="item-edit" data-id="'+l.id+'">'+ic("edit",15)+'Update</button></div>';
    return '<div class="tr"><div class="cell-who">'+av(l.name)+'<div style="min-width:0"><b>'+h(l.name)+(fl?'<span class="flagmark" title="Flag open">'+ic("flag",14)+'</span>':"")+'</b><span>'+h(l.company)+' · '+h(l.from)+'</span></div></div>'
     +'<div>'+stagePill(l.stage)+'</div><div>'+nextc+'</div><div style="color:#55555a;font-size:14px">'+h(l.note)+lastC(l.id)+'</div>'+act+'</div>';
  }).join("");
  var filt='<div class="filters">'+opts.map(function(o){return '<button data-act="filter" data-f="'+o+'" class="'+(f===o?"on":"")+'">'+o+'</button>'}).join("")+'</div>';
  var add='<button class="btn accent" data-act="item-add">'+ic("plus",17,2.2)+'Add important item</button>';
  var empty=ceo?'Nothing here yet. Tap "Add important item" for a person or meeting that matters.':'Nothing here yet. Tap "Add important item" for a meeting, a DM to send or an update to ask for.';
  return titlebar("Important",add)
    +'<section class="card imp"><div class="cardhead"><div class="lbl"><i>'+ic("star",18)+'</i>'+(ceo?"Conversations that matter":"Meetings, DMs and updates to track")+'</div><div class="sheetbar">'+sheetBar()+'</div></div>'+filt
  +'<div class="tbl"><div class="th"><span>Person</span><span>Stage</span><span>Next step</span><span>Comment</span><span></span></div>'+(rows||'<div class="empty">'+(S.items.length?"Nothing in this filter.":empty)+'</div>')+'</div></section>';
}
function reqCard(){
  var p=pendingReq();if(!p)return "";
  var d=diffReq(p),t=new Date(p.created_at);
  var li=d.length?d.map(function(x){return '<li>'+h(x)+'</li>'}).join(""):'<li>No visible change</li>';
  return '<section class="card c12 req"><div class="reqhead"><div class="lbl"><i>'+ic("flag",18)+'</i>Needs your approval</div><span class="muted" style="font-size:13px">Asked by '+h(KEEPER())+' on '+h(DOWL[t.getDay()].slice(0,3)+" "+t.getDate()+" "+MON[t.getMonth()]+", "+clock(p.created_at))+'</span></div>'
   +'<ul class="reqlist">'+li+'</ul>'+(p.note?'<p class="reqnote">"'+h(p.note)+'"</p>':"")
   +'<div class="reqacts"><button class="btn ghost" data-act="req-no" data-id="'+p.id+'">Decline</button><button class="btn accent" data-act="req-yes" data-id="'+p.id+'">'+ic("check",17,2.2)+'Approve and make live</button></div></section>';
}
function reqBanner(){
  var p=pendingReq();
  if(p)return '<div class="banner" style="background:var(--tile)"><span class="ic" style="background:#8b8b90">'+ic("cal",18)+'</span><p><b>Your change is waiting for '+h(CEO())+' to approve.</b> <span>'+h(diffReq(p).join(". "))+'.</span></p></div>';
  var l=S.requests[0];
  if(l&&l.status==="declined"&&l.decided_at&&Date.now()-Date.parse(l.decided_at)<2*864e5)return '<div class="banner" style="background:var(--bad-soft)"><span class="ic" style="background:var(--bad)">'+ic("flag",18)+'</span><p><b>'+h(CEO())+' declined your last change request.</b> <span>'+h(diffReq(l).join(". "))+'.</span></p></div>';
  return "";
}
/* ---------- Performance ---------- */
var PER=[["daily","Daily"],["weekly","Weekly"],["monthly","Monthly"],["yearly","Yearly"]];
function ymd(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
function addDays(d,n){return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n)}
function nice(d){return DOW[d.getDay()].charAt(0)+DOW[d.getDay()].slice(1).toLowerCase()+" "+d.getDate()+" "+MON[d.getMonth()]}
function buckets(kind){
  var n=new Date(),t=new Date(n.getFullYear(),n.getMonth(),n.getDate()),b=[],i,s;
  if(kind==="daily"){for(i=13;i>=0;i--){s=addDays(t,-i);b.push({from:s,to:s,label:DOW[s.getDay()].charAt(0)+" "+s.getDate(),full:nice(s)})}}
  else if(kind==="weekly"){var mon=addDays(t,-((t.getDay()+6)%7));for(i=11;i>=0;i--){s=addDays(mon,-7*i);b.push({from:s,to:addDays(s,6),label:s.getDate()+" "+MON[s.getMonth()],full:"Week of "+nice(s)})}}
  else if(kind==="monthly"){for(i=11;i>=0;i--){s=new Date(t.getFullYear(),t.getMonth()-i,1);b.push({from:s,to:new Date(s.getFullYear(),s.getMonth()+1,0),label:MON[s.getMonth()],full:MONL[s.getMonth()]+" "+s.getFullYear()})}}
  else{for(i=2;i>=0;i--){var y=t.getFullYear()-i;b.push({from:new Date(y,0,1),to:new Date(y,11,31),label:""+y,full:""+y})}}
  return b;
}
function agg(kind){
  var hist=S.hist||[],first=hist.length?hist[hist.length-1].day:null,td=new Date(),t0=new Date(td.getFullYear(),td.getMonth(),td.getDate()),today=ymd(t0);
  var hasToday=hist.some(function(r){return r.day===today}),b=buckets(kind);
  b.forEach(function(x){
    var f=ymd(x.from),t=ymd(x.to);x.done=0;x.target=0;x.leads=0;x.sub=0;x.away=0;x.added=0;x.conv=0;
    hist.forEach(function(r){if(r.day<f||r.day>t)return;
      if(r.payload){x.sub++;(r.payload.reach||[]).forEach(function(c){x.done+=c.n;x.target+=c.target});(r.payload.leads||[]).forEach(function(c){x.leads+=c.n})}
      else if(r.status==="away")x.away++;
    });
    var st=first&&first>f?new Date(first+"T00:00:00"):x.from,en=x.to>t0?t0:x.to;
    if(!hasToday&&ymd(en)===today)en=addDays(en,-1);
    var days=first&&en>=st?Math.round((en-st)/864e5)+1:0;
    x.expected=Math.max(0,days-x.away);x.missed=Math.max(0,x.expected-x.sub);
    S.items.forEach(function(l){
      if(l.created&&ymd(new Date(l.created))>=f&&ymd(new Date(l.created))<=t)x.added++;
      if(l.stage==="Converted"&&l.updated&&ymd(new Date(l.updated))>=f&&ymd(new Date(l.updated))<=t)x.conv++;
    });
  });
  return b;
}
function barChart(b,key,tkey,cls){
  var mx=1;b.forEach(function(x){mx=Math.max(mx,x[key],tkey?x[tkey]:0)});
  return '<div class="bars">'+b.map(function(x){
    var hd=x[key]?Math.max(3,Math.round(x[key]/mx*100)):0,ht=tkey&&x[tkey]?Math.round(x[tkey]/mx*100):0;
    var tip=x.full+": "+(tkey?x[key]+" of "+x[tkey]:x[key])+(x.sub?"":(x.away?" (away)":""));
    return '<div class="bcol" title="'+h(tip)+'"><em class="val">'+(x[key]||"")+'</em><div class="bwrap">'+(ht?'<i class="bt" style="height:'+ht+'%"></i>':"")+'<i class="bd '+cls+'" style="height:'+hd+'%"></i></div><span class="lab">'+h(x.label)+'</span>'+(x.missed?'<u class="ms" title="Missed check-in"></u>':(x.away&&!x.sub?'<u class="aw" title="Away"></u>':'<u class="nn"></u>'))+'</div>';
  }).join("")+'</div>';
}
function isPrem(){return !!(S.brand&&S.brand.plan==="premium")}
function planChip(){return S.brand?'<em class="plan'+(isPrem()?" pro":"")+'">'+(isPrem()?"Premium":"Free")+'</em>':""}
function fakeBars(n,cls,tgt){var sd=[46,62,38,74,55,88,41,67,52,79,34,70,58,92],o="",i,x;for(i=0;i<n;i++){x=sd[i%sd.length];o+='<div class="bcol"><em class="val">'+Math.round(x/4)+'</em><div class="bwrap">'+(tgt?'<i class="bt" style="height:'+Math.min(100,x+14)+'%"></i>':"")+'<i class="bd '+cls+'" style="height:'+x+'%"></i></div><span class="lab">'+(i+1)+'</span><u class="nn"></u></div>'}return '<div class="bars">'+o+'</div>'}
function fakeCh(){return [["Channel A",8,10],["Channel B",6,10],["Channel C",3,5],["Channel D",4,5]].map(function(c){return '<div class="ch"><b>'+c[0]+'</b><div class="bar"><i style="width:'+Math.round(c[1]*100/c[2])+'%"></i></div><em>'+c[1]+'/'+c[2]+'</em></div>'}).join("")}
function perfFree(){
  var sub=(S.hist||[]).filter(function(r){return r.status==="submitted"}),hits=sub.filter(function(r){return r.hit}).length,pct=sub.length?Math.round(hits*100/sub.length):0;
  var tile=function(l,x,s,lock){return '<div class="ptile'+(lock?" plock":"")+'"><span>'+l+'</span><b>'+x+'</b><small>'+s+'</small></div>'};
  var tiles='<div class="ptiles">'+tile("Target hit",sub.length?pct+"%":"-",hits+" of "+sub.length+" check-ins hit the target")+tile("New leads found","128","4.2 per check-in",1)+tile("Check-ins on time","96%","24 of 25 days",1)+tile("Conversations","37","added, 6 converted",1)+'</div>';
  var lockd='<div class="plockwrap"><div class="plockbody" aria-hidden="true"><div class="grid"><section class="card c12"><div class="cardhead"><div class="lbl"><i>'+ic("target",18)+'</i>Reach-outs vs target</div></div>'+fakeBars(14,"o",1)+'</section><section class="card c7"><div class="cardhead"><div class="lbl"><i>'+ic("funnel",18)+'</i>New leads found</div></div>'+fakeBars(14,"b")+'</section><section class="card c5"><div class="cardhead"><div class="lbl"><i>'+ic("chart",18)+'</i>By channel</div></div><div class="chs" style="margin-top:0">'+fakeCh()+'</div></section></div></div>'
   +'<div class="plockcta"><div class="plockbox"><span class="plockic">'+ic("star",22)+'</span><b>See the full performance</b><p>Daily trends, new leads, on-time check-ins and the channel breakdown are part of Premium.</p><button class="btn accent" data-act="upgrade">Unlock Premium</button></div></div></div>';
  return titlebar("Performance","")+'<p class="muted perfsub">The free plan shows whether '+h(KEEPER())+' hit the target.</p>'+tiles+lockd;
}
function perfView(){
  if(!isPrem())return perfFree();
  var kind=S.perf,b=agg(kind),T={done:0,target:0,leads:0,sub:0,expected:0,added:0,conv:0};
  b.forEach(function(x){for(var k in T)T[k]+=x[k]});
  var seg='<div class="seg" role="group" aria-label="Period">'+PER.map(function(p){return '<button data-act="perf" data-p="'+p[0]+'" class="'+(kind===p[0]?"on":"")+'">'+p[1]+'</button>'}).join("")+'</div>';
  var span={daily:"last 14 days",weekly:"last 12 weeks",monthly:"last 12 months",yearly:"last 3 years"}[kind];
  if(!S.hist.length)return titlebar("Performance",seg)+'<section class="card"><div class="empty">No check-ins yet. Numbers show up here after the first daily check-in.</div></section>';
  var hit=T.target?Math.round(T.done/T.target*100):0,cons=T.expected?Math.round(T.sub/T.expected*100):100;
  var tiles='<div class="ptiles">'
   +'<div class="ptile"><span>Target hit</span><b>'+hit+'%</b><small>'+T.done+' of '+T.target+' reach-outs</small></div>'
   +'<div class="ptile"><span>New leads found</span><b>'+T.leads+'</b><small>'+(T.sub?(T.leads/T.sub).toFixed(1):"0")+' per check-in</small></div>'
   +'<div class="ptile"><span>Check-ins on time</span><b>'+cons+'%</b><small>'+T.sub+' of '+T.expected+' days'+(T.expected-T.sub>0?', '+(T.expected-T.sub)+' missed':"")+'</small></div>'
   +'<div class="ptile"><span>Conversations</span><b>'+T.added+'</b><small>added, '+T.conv+' converted</small></div></div>';
  var legend='<div class="legend"><span><i class="lg o"></i>Done</span><span><i class="lg t"></i>Target</span><span><i class="lg m"></i>Missed check-in</span></div>';
  var ch={},order=[];
  var f0=ymd(b[0].from),t0=ymd(b[b.length-1].to);
  S.hist.forEach(function(r){if(!r.payload||r.day<f0||r.day>t0)return;(r.payload.reach||[]).forEach(function(c){if(!ch[c.id]){ch[c.id]={name:c.name,n:0,t:0};order.push(c.id)}ch[c.id].n+=c.n;ch[c.id].t+=c.target;ch[c.id].name=c.name})});
   var rows=order.map(function(id){var c=ch[id],p=c.t?Math.min(100,Math.round(c.n/c.t*100)):0;return '<div class="ch"><b title="'+h(c.name)+'">'+h(c.name)+'</b><div class="bar"><i class="'+(c.n>=c.t?"full":"")+'" style="width:'+p+'%"></i></div><em>'+c.n+'/'+c.t+'</em></div>'}).join("");
 return titlebar("Performance",seg)+'<p class="muted perfsub">How '+h(KEEPER())+' did, '+span+'.</p>'+tiles
   +'<div class="grid"><section class="card c12"><div class="cardhead"><div class="lbl"><i>'+ic("target",18)+'</i>Reach-outs vs target</div>'+legend+'</div>'+barChart(b,"done","target","o")+'</section>'
   +'<section class="card c7"><div class="cardhead"><div class="lbl"><i>'+ic("funnel",18)+'</i>New leads found</div></div>'+barChart(b,"leads",null,"b")+'</section>'
   +'<section class="card c5"><div class="cardhead"><div class="lbl"><i>'+ic("chart",18)+'</i>By channel</div></div><div class="chs" style="margin-top:0">'+(rows||'<div class="empty">No data in this period.</div>')+'</div></section></div>';
}
/* ---------- Operator check-in ---------- */
function stepper(g,id,f,v){
  return '<div class="step"><button data-act="step" data-g="'+g+'" data-id="'+h(id)+'" data-f="'+f+'" data-d="-1" aria-label="Decrease">&minus;</button>'
   +'<input class="num" inputmode="numeric" data-g="'+g+'" data-id="'+h(id)+'" data-f="'+f+'" value="'+v+'" aria-label="Count"><button class="plus" data-act="step" data-g="'+g+'" data-id="'+h(id)+'" data-f="'+f+'" data-d="1" aria-label="Increase">+</button></div>';
}
function keeperToday(){
  var away=S.away.on,dirty=isDirty(),of=openFlags(),od=overdue(),sv=S.saved||blank(),has=!!S.saved;
  var banners=of.map(function(f){
    return '<div class="banner"><span class="ic">'+ic("flag",18)+'</span><p><b>'+h(CEO())+' flagged '+h(f.title)+'.</b> <span>'+h(f.note||"No note added.")+'</span></p>'
     +(f.kind==="section"&&String(f.ref)==="leads"&&!S.today.noleads?'<button class="btn ghost small" data-act="noleads">No leads today</button>':"")+'<button class="btn small" data-act="resolve" data-id="'+f.id+'">'+ic("check",15,2.2)+'Mark as handled</button></div>';
  }).join("");
  banners=reqBanner()+banners;
  if(away)banners='<div class="banner" style="background:var(--tile)"><span class="ic" style="background:#8b8b90">'+ic("moon",18)+'</span><p><b>You are marked away'+(S.away.back?' until '+h(fmt(S.away.back)):"")+'.</b> <span>'+h(CEO())+' can see this, and no check-in is expected.</span></p><button class="btn small" data-act="back">I am back</button></div>'+banners;
  var lrows=S.today.leads.map(function(c){
    return '<div class="tr gl"><div class="chn"><b>'+h(c.name)+'</b></div><div data-l="Found today">'+stepper("leads",c.id,"n",c.n)+'</div></div>';
  }).join("");
  var rrows=S.today.reach.map(function(c){
    var done=c.n>=c.target;
    return '<div class="tr gr"><div class="chn"><b>'+h(c.name)+'</b><span>'+h(c.sub||"")+'</span></div>'
     +'<div data-l="Target" class="tgt">'+(S.editTargets?stepper("reach",c.id,"target",c.target):'<b style="font-weight:600;color:var(--ink)">'+c.target+'</b> a day')+'</div>'
     +'<div data-l="Reached out">'+stepper("reach",c.id,"n",c.n)+'</div><div style="text-align:right"><span class="chip nodot '+(done?"c-good":"c-gray")+'">'+c.n+'/'+c.target+'</span></div></div>';
  }).join("");
  var state=(!dirty&&has&&S.submittedAt)?'<span class="chip c-good">Submitted today at '+h(clock(S.submittedAt))+'</span>':'<span class="chip c-warn">Not submitted yet</span>';
  var chk='<section class="card chk c8" '+(away?'inert style="opacity:.45"':"")+'><div class="cardhead"><div class="lbl"><i>'+ic("check",18)+'</i>Daily check-in</div><span style="display:flex;gap:8px;align-items:center"><span class="muted" style="font-size:13px">Required every day</span>'+state+'</span></div>'
   +'<div class="sec"><div class="sech"><b>New leads found</b><span>Potential clients. No target, just count them.</span></div>'+(S.today.noleads?'<div class="nolead on"><span>'+ic("check",16,2.2)+'No leads found today. '+h(CEO())+' will see that.</span><button class="btn ghost small" data-act="noleads-undo">Undo</button></div>':'<div class="nolead"><span>Nothing found today?</span><button class="btn ghost small" data-act="noleads">No leads found today</button></div>')+'<div class="th gl"><span>Platform</span><span>Found today</span></div>'+lrows+'</div>'
   +'<div class="sec"><div class="sech"><b>Reached out</b><span>To decision-makers. Targets change only with approval.</span></div><div class="th gr"><span>Channel</span><span>Target</span><span>Reached out</span><span></span></div>'+rrows+'</div>'
   +'<div class="foot"><span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost small" data-act="req">'+ic("target",15)+'Request a change</button><button class="btn ghost small" data-act="away">'+ic("moon",15)+'I am away</button></span>'
   +'<button class="btn accent" data-act="save">'+ic("check",17,2.2)+'Submit today\'s check-in</button></div></section>';
  var todo=od.length?od.map(function(l){return '<div class="it"><div class="who"><b>'+h(l.name)+'</b><span style="color:var(--bad)">'+h(l.action)+', '+h(when(l.next))+'</span></div><div class="rowact">'+doneBtn(l)+'<button class="btn ghost small" data-act="item-edit" data-id="'+l.id+'">Update</button></div></div>'}).join(""):'<div class="empty">Nothing is overdue.</div>';
  var rt=sum(sv.reach,"n"),tt=sum(sv.reach,"target");
  var side='<div class="stack c4"><section class="card"><div class="cardhead"><div class="lbl"><i>'+ic("eye",18)+'</i>What '+h(CEO())+' sees</div>'+(dirty&&!away?'<span class="chip c-warn nodot">Older numbers</span>':"")+'</div>'
   +'<div class="gauge">'+gauge(tt?rt/tt:0)+'<div class="mid"><div class="big">'+rt+'<small>/'+tt+'</small></div><span>reached out</span></div></div>'
   +'<div class="sumline"><span><b>'+sum(sv.leads,"n")+'</b> new leads found</span></div></section>'
   +'<section class="card"><div class="cardhead"><div class="lbl"><i>'+ic("star",18)+'</i>Needs your update</div></div><div class="todo">'+todo+'</div></section></div>';
  return titlebar("Check-in",'<span class="pill plain">'+ic("edit",16)+'&nbsp;You update. '+h(CEO())+' watches.</span>')+banners+'<div class="grid">'+chk+side+'</div>';
}
/* ---------- login / setup screens ---------- */
function loginView(){
  var ceo=S.loginRole==="ceo",um=S.loginMode==="user";
  return '<div class="login"><div class="card login-card"><div class="logo"><img src="'+LOGO+'" alt="Keepline"></div>'
   +'<h1>Sign in</h1><p class="sub">'+(um?"Welcome back.":"Who is looking?")+'</p>'
   +(um?'<div class="fld"><label for="un">Username</label><input id="un" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="e.g. ceo.yourbrand" value="'+h(S.loginUn||"")+'"></div>'
    :'<div class="roles" role="group" aria-label="Role"><button data-act="role" data-r="ceo" class="'+(ceo?"on":"")+'">CEO</button><button data-act="role" data-r="keeper" class="'+(!ceo?"on":"")+'">Operator</button></div>')
   +'<div class="fld"><label for="pw">Password</label><input id="pw" type="password" autocomplete="current-password" placeholder="Password"></div>'
   +'<div class="err" role="alert">'+h(S.loginErr)+'</div>'
   +'<button class="btn accent" data-act="login" '+(S.busy?"disabled":"")+'>'+(S.busy?"Signing in":(um?"Sign in":"Sign in as "+(ceo?"CEO":"Operator")))+'</button>'
   +'<div class="altlogin"><button data-act="loginmode">'+(um?"Use the CEO / Operator login":"Sign in with a username")+'</button><button data-act="signup">Create your account</button></div></div></div>';
}
function setupView(){
   return '<div class="setup card"><div class="logo"><img src="'+LOGO+'" alt="Keepline"></div><h1 style="font-weight:500;letter-spacing:-.03em">One more step</h1>'
  +'<p>Open <code>config.js</code> and paste your Supabase project URL and anon key, then reload. The README has the full steps.</p></div>';
}
function render(){
  var el=document.getElementById("app"),keepPw="";
  var pwEl=document.getElementById("pw");if(pwEl)keepPw=pwEl.value;
  if(!ready){el.innerHTML=setupView();return}
  if(S.booting){el.innerHTML='<div class="login"><div class="muted">Loading</div></div>';return}
  if(!S.role){el.innerHTML=loginView();var p=document.getElementById("pw");if(p){p.value=keepPw;if(!S.busy)p.focus()}return}
  if(S.error){el.innerHTML=header()+'<div class="card" style="margin-top:24px"><b>Something is not set up yet.</b><p class="muted">'+h(S.error)+'</p></div>';return}
  var body;
  if(window.KLV1)KLV1.fix();if(S.view==="leads"&&window.KLV1&&KLV1.on())body=KLV1.view();else if(S.view==="perf")body=perfView();else if(S.role==="ceo")body=S.view==="pulse"?ceoPulse():itemsView();else body=S.view==="today"?keeperToday():itemsView();
  el.innerHTML=header()+pushCard()+body;
}
/* ---------- modals ---------- */
var layer=document.getElementById("layer"),tT;
function toast(m){var o=document.querySelector(".toast");if(o)o.remove();var e=document.createElement("div");e.className="toast";e.setAttribute("role","status");e.textContent=m;document.body.appendChild(e);clearTimeout(tT);tT=setTimeout(function(){e.remove()},2800)}
function modal(html){layer.innerHTML='<div class="scrim" data-act="scrim"><div class="modal" role="dialog" aria-modal="true">'+html+'</div></div>'}
function closeModal(){layer.innerHTML="";S._thread=0}
var flagCtx=null;
function flagModal(kind,id){
  var title=kind==="item"?(item(+id).name+" ("+item(+id).company+")"):(id==="leads"?"New leads found":"Reach-outs today");
  flagCtx={kind:kind,id:id,title:title};
  modal('<h3>Raise a red flag</h3><p class="sub">'+h(KEEPER())+' will see it at the top of their screen.</p>'
   +'<div class="target"><span class="av sm" style="background:var(--accent)">'+ic("flag",15)+'</span><b style="font-weight:600">'+h(title)+'</b></div>'
   +'<div class="fld"><label for="fnote">What should they look at?</label><textarea id="fnote" placeholder="Add a short note (optional)"></textarea>'
   +'<div class="quick"><button data-act="quick" data-t="Need an update on this today.">Need an update</button><button data-act="quick" data-t="This is slipping. Please chase today.">Chase today</button><button data-act="quick" data-t="Not going well. Call me.">Call me</button></div></div>'
   +'<div class="macts"><button class="btn ghost" data-act="close">Cancel</button><button class="btn accent" data-act="flag-send">'+ic("flag",17)+'Send flag</button></div>');
  setTimeout(function(){var n=document.getElementById("fnote");if(n)n.focus()},30);
}
async function sendFlag(){
  var note=(document.getElementById("fnote").value||"").trim(),c=flagCtx;
  var r=await sb.from("flags").insert({kind:c.kind,ref:String(c.id),title:c.title,note:note}).select().single();
  if(r.error)throw r.error;
  S.flags.push(mapFlag(r.data));
  modal('<div class="ok">'+ic("check",20,2.2)+'Flag sent</div><h3>'+h(KEEPER())+' will see it</h3><p class="sub">It shows at the top of their check-in screen until they mark it handled.</p>'
   +'<div class="macts"><button class="btn" data-act="close">Done</button></div>');
  render();
}
/* ---------- Comments (CEO and Operator thread per item) ---------- */
function mapCmt(r){return {id:r.id,item:r.item_id,role:r.author,body:r.body,at:r.created_at}}
function cmts(id){return S.comments.filter(function(c){return c.item===id})}
function seenMap(){try{return JSON.parse(localStorage.getItem("kl_seen_"+S.role)||"{}")}catch(e){return {}}}
function markSeen(id){var l=cmts(id);if(!l.length)return;var m=seenMap();m[id]=l[l.length-1].id;try{localStorage.setItem("kl_seen_"+S.role,JSON.stringify(m))}catch(e){}}
function unreadN(id){var sn=seenMap()[id]||0;return cmts(id).filter(function(c){return c.role!==S.role&&c.id>sn}).length}
function cmtBtn(id){
  var n=cmts(id).length,u=unreadN(id);
  return '<button class="cmtbtn'+(u?" has":"")+'" data-act="thread" data-id="'+id+'" title="Comments" aria-label="Comments">'+ic("chat",15)+(n?'<b>'+n+'</b>':"")+(u?'<i class="udot"></i>':"")+'</button>';
}
function lastC(id){
  var l=cmts(id);if(!l.length)return "";var c=l[l.length-1];
  return '<div class="lastc"><b>'+h(c.role==="ceo"?CEO():KEEPER())+':</b> '+h(clip(c.body,70))+'</div>';
}
function cname(role){return role==="ceo"?CEO():KEEPER()}
function ctime(iso){var d=new Date(iso),t=new Date();var same=d.toDateString()===t.toDateString();return (same?"Today":DOW[d.getDay()].charAt(0)+DOW[d.getDay()].slice(1).toLowerCase()+" "+d.getDate()+" "+MON[d.getMonth()])+", "+clock(iso)}
function thMsgs(id){
  var l=cmts(id);
  if(!l.length)return '<div class="thempty">No comments yet. Add an update, a cancellation or a question about this one.</div>';
  return l.map(function(c){var me=c.role===S.role;
    return '<div class="msg '+(me?"me":"them")+'"><span class="who">'+h(me?"You":cname(c.role))+' \u00b7 '+h(ctime(c.at))+'</span><p>'+h(c.body)+'</p></div>'}).join("");
}
function openThread(id){
  var l=item(id);if(!l)return;S._thread=id;markSeen(id);
  modal('<h3>Comments</h3><p class="sub">'+h(l.name)+(l.company?", "+h(l.company):"")+'</p>'
   +'<div class="thread" id="thmsgs">'+thMsgs(id)+'</div>'
   +'<div class="compose"><textarea id="thin" rows="2" placeholder="Write a comment. '+h(S.role==="ceo"?KEEPER():CEO())+' will see it here."></textarea>'
   +'<div class="cacts"><button class="btn ghost small" data-act="close">Close</button><button class="btn accent small" data-act="cmt-send">'+ic("arrow",15)+'Send</button></div></div>');
  paintThread(true);
  setTimeout(function(){var t=document.getElementById("thin");if(t)t.focus()},40);
}
function paintThread(force){
  var box=document.getElementById("thmsgs");if(!box||!S._thread)return;
  var n=cmts(S._thread).length;
  if(force||box.getAttribute("data-n")!==String(n)){box.innerHTML=thMsgs(S._thread);box.setAttribute("data-n",String(n));box.scrollTop=box.scrollHeight}
  markSeen(S._thread);
}
async function threadSync(){
  var id=S._thread;if(!id||!sb)return;
  var r=await sb.from("item_comments").select("*").eq("item_id",id).order("id");
  if(r.error||S._thread!==id)return;
  S.comments=S.comments.filter(function(c){return c.item!==id}).concat((r.data||[]).map(mapCmt));
  paintThread(false);
}
async function sendCmt(){
  var t=document.getElementById("thin"),id=S._thread;if(!t||!id)return;
  var body=t.value.trim();if(!body)return;
  t.disabled=true;
  var r=await sb.from("item_comments").insert({item_id:id,author:S.role==="ceo"?"ceo":"keeper",body:body}).select().single();
  t.disabled=false;
  if(r.error)throw r.error;
  S.comments.push(mapCmt(r.data));t.value="";paintThread(true);t.focus();
}
/* ---------- Mark as attended ---------- */
function doneBtn(l){return (open_(l)&&l.next&&diff(l.next)<=0)?'<button class="donebtn" data-act="done" data-id="'+l.id+'" title="Mark as attended" aria-label="Mark as attended">'+ic("check",16,2.2)+'</button>':""}
function doneModal(id){
  var l=item(id);if(!l)return;S._done=id;
  modal('<h3>Mark as attended</h3><p class="sub">'+h(l.name)+(l.company?", "+h(l.company):"")+'<br>'+h(l.action||"Next step")+", "+h(when(l.next))+'</p>'
   +'<div class="fld"><label for="dnote">What happened (optional)</label><textarea id="dnote" placeholder="For example: met, they will send the contract"></textarea></div>'
   +'<div class="macts" style="flex-wrap:wrap"><button class="btn ghost" data-act="close">Cancel</button><button class="btn ghost" data-act="done-next">Attended, set next step</button><button class="btn accent" data-act="done-ok">'+ic("check",16,2.2)+'Attended, nothing more</button></div>');
}
async function finishDone(goNext){
  var id=S._done,l=item(id);if(!l)return;
  var t=document.getElementById("dnote"),txt=t?t.value.trim():"";
  var d=new Date(),ds=d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
  var stamp="Attended "+fmt(ds)+(txt?": "+txt:"")+".";
  var nl=Object.assign({},l,{next:"",time:"",detail:"",note:clip(stamp+(l.note&&l.note.indexOf("Attended ")!==0?" Before: "+l.note:""),400)});
  var r=await sb.from("items").update(toRow(nl)).eq("id",l.id);if(r.error)throw r.error;
  Object.assign(l,nl);
  try{var c=await sb.from("item_comments").insert({item_id:l.id,author:S.role==="ceo"?"ceo":"keeper",body:"Marked as attended."+(txt?" "+txt:"")}).select().single();if(c.data)S.comments.push(mapCmt(c.data))}catch(e){}
  closeModal();
  if(goNext){itemModal(l.id);toast("Saved as attended. Set the next step.");return}
  render();toast("Marked as attended. It no longer shows as due.");
}
function chips(g,list,cur){return '<div class="stages" data-grp="'+g+'">'+list.map(function(s){return '<button data-act="pick" data-g="'+g+'" data-v="'+s+'" class="'+(s===cur?"on":"")+'">'+s+'</button>'}).join("")+'</div>'}
function itemModal(id){
  var d=new Date();d.setDate(d.getDate()+1);var tomorrow=d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
  var l=id?item(id):{id:0,name:"",company:"",from:"LinkedIn",stage:"Talking",action:"Meeting",next:tomorrow,time:"",note:""};
  var isCeo=S.role==="ceo";S._ed={id:id||0,stage:l.stage==="Lost"?"":l.stage,action:l.action||"Meeting",det:{}};S._ed.det[dkind(S._ed.action)]=l.detail||"";
  var froms=["LinkedIn","WhatsApp","Reddit","X (Twitter)","Email","Other"].map(function(c){return '<option'+(c===l.from?" selected":"")+'>'+c+'</option>'}).join("");
  modal('<h3>'+(id?"Update":"Add important item")+'</h3><p class="sub">'+(id?h(l.name)+", "+h(l.company)+(l.stage==="Lost"?" (did not convert)":""):(isCeo?"A person or meeting you want to keep track of.":"Someone "+h(CEO())+" should not lose track of."))+'</p>'
   +(id?"":'<div class="two"><div class="fld"><label for="ln">Name</label><input id="ln" placeholder="Full name"></div><div class="fld"><label for="lc">Company</label><input id="lc" placeholder="Company"></div></div><div class="fld"><label for="lfrom">Found on</label><select id="lfrom">'+froms+'</select></div>')
   +'<div class="fld"><label>Where are we</label>'+chips("stage",STAGES,S._ed.stage)+'</div>'
   +'<div class="fld"><label>What is next</label>'+chips("action",ACTIONS,S._ed.action)+'</div>'
   +'<div class="fld" id="detfld">'+dfield(S._ed.action,S._ed.det[dkind(S._ed.action)]||"")+'</div>'
   +'<div class="two"><div class="fld"><label for="ld">On</label><input id="ld" type="date" value="'+h(l.next)+'"></div><div class="fld"><label for="lt">Time (optional)</label><input id="lt" type="time" value="'+h(l.time)+'"></div></div>'
   +'<div class="fld"><label for="lnote">Comment</label><textarea id="lnote" placeholder="What happened, what is next">'+h(l.note)+'</textarea></div>'
   +'<div class="macts"><button class="btn ghost" data-act="close">Cancel</button><button class="btn accent" data-act="item-save">Save</button></div>'
   +(id&&!isCeo?'<div class="dz" id="dz">'+dzMain(l)+'</div>':""));
}
function dzMain(l){return (l.stage!=="Lost"?'<button class="btn red small" data-act="lose">Did not convert</button>':'')+'<button class="btn red small" data-act="del-ask">Delete</button><span class="muted" style="font-size:13px;margin-left:auto">'+(l.stage!=="Lost"?"Moves it to Lost, or removes it.":"Pick a stage above to reopen it.")+'</span>'}
function readForm(){var g=function(i){var n=document.getElementById(i);return n?n.value.trim():""};return {name:g("ln"),company:g("lc"),from:g("lfrom"),next:g("ld"),time:g("lt"),detail:g("ldet"),note:g("lnote")}}
function fixDet(a,v){v=(v||"").trim();if(dkind(a)==="url"&&v&&!/^https?:\/\//i.test(v))v="https://"+v;return v}
function toRow(l){return {name:l.name,company:l.company,found_on:l.from,stage:l.stage,action:l.action,next_date:l.next||null,next_time:l.time||"",next_detail:l.detail||"",note:l.note,updated_at:new Date().toISOString()}}
async function saveItem(){
  var e=S._ed,f=readForm(),l;
  if(e.id){l=item(e.id);if(!e.stage&&l.stage==="Lost"){toast("Pick a stage to reopen it, or close this.");return}}
  else{if(!f.name){document.getElementById("ln").focus();return}
    l={id:0,name:f.name,company:f.company,from:f.from||"LinkedIn"}}
  var nl={id:l.id,name:l.name,company:l.company,from:l.from,stage:e.stage||l.stage,action:e.action,next:f.next,time:f.time,detail:fixDet(e.action,f.detail),note:f.note};
  if(e.id){var r=await sb.from("items").update(toRow(nl)).eq("id",e.id);if(r.error)throw r.error;Object.assign(l,nl)}
  else{var r2=await sb.from("items").insert(toRow(nl)).select().single();if(r2.error)throw r2.error;S.items.push(mapItem(r2.data))}
  closeModal();render();toast(e.id?"Saved. "+(S.role==="ceo"?KEEPER():CEO())+" sees it now.":"Added to Important.");
}
function awayModal(){
  var d=new Date();d.setDate(d.getDate()+1);var t=d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
  modal('<h3>Mark yourself away</h3><p class="sub">'+h(CEO())+' will see that you are away, and no check-in is expected.</p>'
   +'<div class="fld"><label for="aback">Back on</label><input id="aback" type="date" value="'+t+'"></div>'
   +'<div class="fld"><label for="anote">Reason (optional)</label><input id="anote" placeholder="For example: sick day, travelling"></div>'
   +'<div class="macts"><button class="btn ghost" data-act="close">Cancel</button><button class="btn accent" data-act="away-ok">'+ic("moon",16)+'Mark me away</button></div>');
}
function slug(s){return (s||"x").toLowerCase().replace(/[^a-z0-9]+/g,"").slice(0,8)||"x"}
function readReq(){
  var q=S._req;
  [].forEach.call(document.querySelectorAll("[data-rq]"),function(i){
    var g=i.getAttribute("data-g"),n=+i.getAttribute("data-i"),f=i.getAttribute("data-f");
    if(q[g][n])q[g][n][f]=f==="target"?Math.max(1,Math.min(999,parseInt(i.value,10)||1)):i.value;
  });
  var nt=document.getElementById("rnote");if(nt)q.note=nt.value;
}
function reqRows(g,showT){
  return S._req[g].map(function(x,i){
    return '<div class="rrow"><input data-rq data-g="'+g+'" data-i="'+i+'" data-f="name" value="'+h(x.name)+'" aria-label="Name" placeholder="Name">'
     +(showT?'<input data-rq class="rnum" inputmode="numeric" data-g="'+g+'" data-i="'+i+'" data-f="target" value="'+x.target+'" aria-label="Target a day"><span class="muted rt">a day</span>':'')
     +'<button class="circ" data-act="rq-del" data-g="'+g+'" data-i="'+i+'" aria-label="Remove">'+ic("x",16)+'</button></div>';
  }).join("");
}
function reqModal(){
  modal('<h3>Request a change</h3><p class="sub">'+h(CEO())+' approves it first. Until then nothing changes.</p>'
   +'<div class="fld"><label>Reached out channels and daily target</label><div class="rrows">'+reqRows("reach",true)+'</div><div><button class="btn ghost small" data-act="rq-add" data-g="reach">'+ic("plus",15,2.2)+'Add channel</button></div></div>'
   +'<div class="fld"><label>New leads platforms</label><div class="rrows">'+reqRows("leads",false)+'</div><div><button class="btn ghost small" data-act="rq-add" data-g="leads">'+ic("plus",15,2.2)+'Add platform</button></div></div>'
   +'<div class="fld"><label for="rnote">Why? (optional)</label><input id="rnote" value="'+h(S._req.note||"")+'" placeholder="For example: this channel is not working for us"></div>'
   +'<div class="macts"><button class="btn ghost" data-act="close">Cancel</button><button class="btn accent" data-act="rq-send">Send for approval</button></div>');
}
async function sendReq(){
  readReq();var q=S._req,st=Date.now()%100000;
  var reach=q.reach.filter(function(x){return x.name.trim()}).map(function(x,i){return {id:x.id||(slug(x.name)+st+i),name:x.name.trim(),sub:x.sub||"",target:x.target}});
  var leads=q.leads.filter(function(x){return x.name.trim()}).map(function(x,i){return {id:x.id||(slug(x.name)+st+i),name:x.name.trim()}});
  if(!reach.length||!leads.length){toast("Keep at least one channel and one platform.");return}
  if(!diffReq({reach:reach,leads:leads}).length){toast("Nothing changed.");return}
  var r=await sb.from("change_requests").insert({leads:leads,reach:reach,note:(q.note||"").trim()});
  if(r.error)throw r.error;
  closeModal();await loadAll(true);render();toast("Sent. "+CEO()+" has to approve it.");
}
/* ---------- actions ---------- */
function setVal(g,id,f,v){
  var c=S.today[g].filter(function(x){return x.id===id})[0];if(!c)return;
  c[f]=Math.max(f==="target"?1:0,Math.min(999,isNaN(v)?0:Math.round(v)));
  if(g==="leads"&&f==="n"&&c[f]>0)S.today.noleads=false;
}
async function submitCheckin(){
  var now=new Date().toISOString(),payload=clone(S.today);
  var r=await sb.from("checkins").upsert({day:todayISO(),status:"submitted",payload:payload,submitted_at:now,back_on:null,away_note:null},{onConflict:"brand_id,day"});
  if(r.error)throw r.error;
  S.saved=payload;S.submittedAt=now;
  if(payload.noleads){var lf=openFlag("section","leads");if(lf){var rr=await sb.from("flags").update({open:false}).eq("id",lf.id);if(!rr.error)lf.open=false}}
  render();toast("Submitted. "+CEO()+" sees it right away.");
}
async function goAway(back,note){
  var r=await sb.from("checkins").upsert({day:todayISO(),status:"away",back_on:back||null,away_note:note||null},{onConflict:"brand_id,day"});
  if(r.error)throw r.error;
  S.away={on:true,back:back,note:note};closeModal();render();toast("Marked away. "+CEO()+" can see it.");
}
async function comeBack(){
  var d=todayISO(),r;
  if(S.saved)r=await sb.from("checkins").update({status:"submitted",back_on:null,away_note:null}).eq("day",d);
  else r=await sb.from("checkins").delete().eq("day",d);
  if(r.error)throw r.error;
  S.away={on:false,back:"",note:""};render();toast("Welcome back. Your check-in is open again.");
}
document.addEventListener("click",function(e){
  var el=e.target.closest("[data-act]");if(!el)return;
  var a=el.getAttribute("data-act"),id=el.getAttribute("data-id");
  if(a==="scrim"){if(e.target===el)closeModal();return}
  if(a==="thread"){openThread(+id);return}
  if(a==="done"){doneModal(+id);return}
  if(a==="done-ok"){guard(function(){return finishDone(false)});return}
  if(a==="done-next"){guard(function(){return finishDone(true)});return}
  if(a==="cmt-send"){guard(sendCmt);return}
  if(a==="cal"){var cl=item(+id);if(!cl)return;var ct=calInfo(cl);
    modal('<h3>Add to calendar</h3><p class="sub">'+h(ct.title)+'<br>'+h(when(cl.next))+(cl.time?" \u00b7 "+h(cl.time):" (all day)")+'</p>'
     +'<div class="calopts"><a class="btn accent" href="'+h(gcalUrl(cl))+'" target="_blank" rel="noopener">'+ic("cal",17)+'Google Calendar</a>'
     +'<a class="btn ghost" href="'+icsUrl(cl)+'" download="keepline-event.ics">'+ic("arrow",16)+'Apple or Outlook (.ics)</a></div>'
     +'<div class="macts"><button class="btn ghost" data-act="close">Close</button></div>');return}
   if(a==="ck-open"){ckOpen();return}
  if(a==="ck-close"){ckClose();return}
  if(a==="ck-new"){S.ckNew=true;S.ckDraft={t:"",d:todayISO(),items:["","",""]};ckRender(true);return}
  if(a==="ck-newx"){S.ckNew=false;S.ckDraft=null;ckRender();return}
  if(a==="ck-due"){var di=document.getElementById("ckdue");if(di)di.value=el.getAttribute("data-d");ckDraftSave();return}
  if(a==="ck-sendnew"){guard(async function(){ckDraftSave();var dr=S.ckDraft||{};if(!(dr.t||"").trim()){toast("Add a header for the checklist.");return}var lines=(dr.items||[]).map(function(x){return x.trim()}).filter(Boolean);if(!lines.length){toast("Add at least one task.");return}if(!dr.d){toast("Pick a due date.");return}var r=await sb.rpc("cl_send",{p_due:dr.d,p_title:dr.t.trim(),p_items:lines});if(r.error)throw r.error;S.ckNew=false;S.ckDraft=null;await loadCL();ckRender(true);toast("Checklist sent to "+KEEPER()+".")});return}
  if(a==="ck-row-add"){ckDraftSave();S.ckDraft.items.push("");ckRender(true);ckFocusRow(S.ckDraft.items.length-1);return}
  if(a==="ck-row-del"){ckDraftSave();S.ckDraft.items.splice(+el.getAttribute("data-i"),1);if(!S.ckDraft.items.length)S.ckDraft.items.push("");ckRender(true);return}
  if(a==="ck-edit"){var l0=(S.cl||[]).filter(function(x){return x.id===+id})[0];if(l0)ckEdStart(l0);ckRender(true);return}
  if(a==="ck-editx"||a==="ck-ed-cancel"){ckEdEnd();ckRender(true);return}
  if(a==="ck-ed-add"){ckEdAdd();return}
  if(a==="ck-ed-del"){var E0=S.ckEd;if(E0){var rm=E0.items.splice(+el.getAttribute("data-k"),1)[0];if(rm&&rm.id)E0.removed.push(rm.id);ckRender(true)}return}
  if(a==="ck-ed-save"){ckEdSave();return}
  if(a==="ck-item-del"){guard(async function(){var r=await sb.from("cl_items").delete().eq("id",+id);if(r.error)throw r.error;await loadCL();ckRender(true)});return}
  if(a==="ck-tick"){var it0=ckItem(+id);if(!it0)return;it0.done=!it0.done;it0.done_at=it0.done?new Date().toISOString():null;ckRender();render();guard(async function(){var r=await sb.from("cl_items").update({done:it0.done,done_at:it0.done_at}).eq("id",it0.id);if(r.error)throw r.error});return}
  if(a==="ck-send"){guard(async function(){var r=await sb.rpc("cl_resend",{p_list:+id});if(r.error)throw r.error;await loadCL();ckRender();render();toast("Sent to "+CEO()+".")});return}
  if(a==="ck-flag"){S.ckFlag=+id;ckRender();setTimeout(function(){var i=document.getElementById("ckfn");if(i)i.focus()},40);return}
  if(a==="ck-flag-x"){S.ckFlag=null;ckRender();return}
  if(a==="ck-flag-ok"){guard(async function(){var nt=(document.getElementById("ckfn")||{}).value||"";var r=await sb.from("cl_items").update({flagged:true,flag_note:nt.trim()||null}).eq("id",+id);if(r.error)throw r.error;S.ckFlag=null;await loadCL();var ae=document.activeElement;if(ae&&ae.blur)ae.blur();ckRender();toast("Flagged. "+KEEPER()+" has been notified.")});return}
  if(a==="ck-unflag"){guard(async function(){var r=await sb.from("cl_items").update({flagged:false,flag_note:null}).eq("id",+id);if(r.error)throw r.error;await loadCL();ckRender()});return}
  if(a==="ck-del"){if(!confirm("Delete this checklist?"))return;guard(async function(){var r=await sb.from("cl_lists").delete().eq("id",+id);if(r.error)throw r.error;await loadCL();ckRender()});return}
  if(a==="n-open"){if(document.getElementById("nwrap"))nDropClose();else nDropOpen();return}
  if(a==="n-close"){nDropClose();return}
  if(a==="n-view"){nDrawer(+id);return}
  if(a==="n-dclose"){nDrawerClose();return}
  if(a==="n-settings"){nDropClose();pushModal();return}
  if(a==="n-go"){var g0=nGo(el.getAttribute("data-k"));nDrawerClose();if(!g0)return;if(g0.v==="cal"){openCal();return}if(g0.v==="ck"){ckOpen();return}S.view=g0.v;render();return}
  if(a==="push-open"){pushModal();return}
  if(a==="push-later"){try{localStorage.setItem("kl_push_later",String(Date.now()))}catch(e){}render();return}
  if(a==="push-on"){guard(async function(){await pushEnable();closeModal();render();toast("Notifications are on for this device.")});return}
  if(a==="push-off"){guard(async function(){await pushDisable();closeModal();render();toast("Notifications are off for this device.")});return}
  if(a==="push-test"){guard(async function(){var r=await swReg();await navigator.serviceWorker.ready;await r.showNotification("Keepline",{body:"Notifications are working on this device.",icon:"icon-192.png",tag:"test"});toast("Test sent.")});return}
  if(a==="cal-open"){openCal();return}
  if(a==="cal-prev"||a==="cal-next"){var cm0=S.calM||(S.calM={y:new Date().getFullYear(),m:new Date().getMonth()});cm0.m+=(a==="cal-next"?1:-1);if(cm0.m<0){cm0.m=11;cm0.y--}if(cm0.m>11){cm0.m=0;cm0.y++}openCal();return}
  if(a==="cal-today"){S.calM=null;S.calSel=todayISO();openCal();return}
  if(a==="cal-day"){S.calSel=el.getAttribute("data-d");openCal();return}
  if(a==="cal-sync"){toast("Google Calendar is not connected yet. Showing Keepline items and fixed meetings.");return}
  if(a==="sheet-link"){modal('<h3>Link Google Sheet</h3><p class="sub">Paste the sheet link. Set sharing to Anyone with the link, Viewer, so Keepline can read it.</p><div class="fld"><input id="sheeturl" type="url" placeholder="https://docs.google.com/spreadsheets/d/..." value="'+h(S.sheet&&S.sheet.url||"")+'"></div><div class="macts"><button class="btn ghost" data-act="close">Cancel</button><button class="btn accent" data-act="sheet-save">Save and sync</button></div>');return}
  if(a==="sheet-save"){var su=(document.getElementById("sheeturl").value||"").trim();if(!sheetId(su)){toast("That does not look like a Google Sheet link.");return}S.sheet={url:su};saveSheet();guard(syncSheet);render();return}
  if(a==="sheet-sync"){if(!S.sheet||!S.sheet.url){return}guard(async function(){await syncSheet();render()});return}
 if(a==="close"){closeModal();return}
  if(a==="role"){S.loginRole=el.getAttribute("data-r");S.loginErr="";render();return}
  if(a==="login"){doLogin();return}
  if(a==="loginmode"){S.loginMode=S.loginMode==="user"?"role":"user";S.loginErr="";render();return}
  if(a==="signup"){if(window.KLX)window.KLX.signup();return}
  if(a==="upgrade"){if(window.KLX)window.KLX.upgrade();return}
  if(a==="account"){if(window.KLX)window.KLX.account();return}
  if(a==="signout"){if(window.KLT)KLT.reset();try{localStorage.removeItem("kl_c1")}catch(e){}if(rt){sb.removeChannel(rt);rt=null}sb.auth.signOut().then(function(){S.role=null;S.items=[];S.flags=[];S.loginErr="";render()});return}
  if(a==="nav"){S.view=el.getAttribute("data-v");render();if(S.view==="perf")guard(async function(){await loadHist();render()});return}
  if(a==="perf"){S.perf=el.getAttribute("data-p");render();return}
  if(a==="filter"){S.filter=el.getAttribute("data-f");render();return}
  if(a==="noleads"){S.today.leads.forEach(function(c){c.n=0});S.today.noleads=true;var lf0=openFlag("section","leads");render();toast("Marked as no leads today. Submit the check-in to confirm.");if(lf0){guard(async function(){var r0=await sb.from("flags").update({open:false}).eq("id",lf0.id);if(r0.error)throw r0.error;lf0.open=false;render()})}return}
  if(a==="noleads-undo"){S.today.noleads=false;render();return}
  if(a==="step"){var g=el.getAttribute("data-g"),f=el.getAttribute("data-f"),c=S.today[g].filter(function(x){return x.id===id})[0];setVal(g,id,f,c[f]+(+el.getAttribute("data-d")));render();return}
  if(a==="targets"){S.editTargets=!S.editTargets;render();return}
  if(a==="save"){guard(submitCheckin);return}
  if(a==="away"){awayModal();return}
  if(a==="away-ok"){var b=document.getElementById("aback").value,n=document.getElementById("anote").value.trim();guard(function(){return goAway(b,n)});return}
  if(a==="back"){guard(comeBack);return}
  if(a==="flag"){var k=el.getAttribute("data-k");
    if(openFlag(k,id)){toast("Already flagged. "+KEEPER()+" can see it.");return}flagModal(k,id);return}
  if(a==="quick"){document.getElementById("fnote").value=el.getAttribute("data-t");return}
  if(a==="flag-send"){guard(sendFlag);return}
  if(a==="resolve"){guard(async function(){var r=await sb.from("flags").update({open:false}).eq("id",+id);if(r.error)throw r.error;S.flags.filter(function(x){return x.id===+id})[0].open=false;render();toast("Marked as handled. "+CEO()+" sees the flag cleared.")});return}
  if(a==="req"){S._req={reach:clone(S.cfg.reach),leads:clone(S.cfg.leads),note:""};reqModal();return}
  if(a==="rq-add"){readReq();var g2=el.getAttribute("data-g");S._req[g2].push(g2==="reach"?{id:"",name:"",sub:"",target:5}:{id:"",name:""});reqModal();return}
  if(a==="rq-del"){readReq();S._req[el.getAttribute("data-g")].splice(+el.getAttribute("data-i"),1);reqModal();return}
  if(a==="rq-send"){guard(sendReq);return}
  if(a==="req-yes"||a==="req-no"){var ok=a==="req-yes";guard(async function(){var rr=await sb.rpc("decide_change",{req_id:+id,approve:ok});if(rr.error)throw rr.error;await loadAll(true);render();toast(ok?"Approved. It is live now.":"Declined.")});return}
  if(a==="item-edit"){itemModal(+id);return}
  if(a==="item-add"){itemModal(0);return}
  if(a==="pick"){var pg=el.getAttribute("data-g"),pv=el.getAttribute("data-v");
    if(pg==="action"){var di=document.getElementById("ldet");if(di)S._ed.det[dkind(S._ed.action)]=di.value;S._ed.action=pv;var df=document.getElementById("detfld");if(df)df.innerHTML=dfield(pv,S._ed.det[dkind(pv)]||"")}
    S._ed[pg]=pv;[].forEach.call(el.parentNode.querySelectorAll("button"),function(b){b.classList.toggle("on",b===el)});return}
  if(a==="item-save"){guard(saveItem);return}
  if(a==="lose"){guard(async function(){var l=item(S._ed.id),f2=readForm();var nl=Object.assign({},l,{stage:"Lost",next:"",time:"",note:f2.note||l.note});var r=await sb.from("items").update(toRow(nl)).eq("id",l.id);if(r.error)throw r.error;Object.assign(l,nl);closeModal();render();toast("Moved to Lost. It no longer shows in Coming up.")});return}
  if(a==="del-ask"){document.getElementById("dz").innerHTML='<span class="q">Delete this permanently?</span><button class="btn ghost small" data-act="del-no">Keep it</button><button class="btn red small" data-act="del-yes">Yes, delete</button>';return}
  if(a==="del-no"){document.getElementById("dz").innerHTML=dzMain(item(S._ed.id));return}
  if(a==="del-yes"){guard(async function(){var did=S._ed.id;var r=await sb.from("items").delete().eq("id",did);if(r.error)throw r.error;S.items=S.items.filter(function(x){return x.id!==did});S.flags=S.flags.filter(function(x){return !(x.kind==="item"&&String(x.ref)===String(did))});closeModal();render();toast("Deleted.")});return}
});
document.addEventListener("change",function(e){
  var i=e.target;if(!i.classList||!i.classList.contains("num"))return;
  setVal(i.getAttribute("data-g"),i.getAttribute("data-id"),i.getAttribute("data-f"),parseInt(i.value,10));render();
});
document.addEventListener("keydown",function(e){
  if(e.key==="Escape"){nDropClose();nDrawerClose();ckClose();closeModal()}
  if(e.key==="Enter"&&e.target&&e.target.id==="ckfn"){var fb=document.querySelector('[data-act="ck-flag-ok"]');if(fb)fb.click()}
  if(e.key==="Enter"&&e.target&&e.target.id==="pw")doLogin();
  if(e.key==="Enter"&&!e.shiftKey&&e.target&&e.target.id==="thin"){e.preventDefault();guard(sendCmt)}
});
window.KLAPI={get sb(){return sb},S:S,h:h,toast:toast,ic:ic,titlebar:titlebar,render:function(){render()}};
boot();
})();
