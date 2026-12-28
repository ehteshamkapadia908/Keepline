self.addEventListener("install",function(){self.skipWaiting()});
self.addEventListener("activate",function(e){e.waitUntil(self.clients.claim())});
self.addEventListener("push",function(e){
  var d={};
  try{d=e.data?e.data.json():{}}catch(x){d={title:"Keepline",body:e.data?e.data.text():""}}
  var tm=/^(timer|hourly)-/.test(d.tag||""),hr=/^hourly-/.test(d.tag||"");
  e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(function(cs){
    var vis=cs.some(function(c){return c.visibilityState==="visible"});
    var o={body:d.body||"",icon:"icon-192.png",badge:"icon-192.png",tag:d.tag||"keepline",renotify:true,data:{url:d.url||"./"}};
    if(tm){o.requireInteraction=!hr;o.vibrate=[300,150,300,150,600];if(vis)o.silent=true}
    return self.registration.showNotification(d.title||"Keepline",o);
  }));
});
self.addEventListener("notificationclick",function(e){
  e.notification.close();
  var u=new URL((e.notification.data&&e.notification.data.url)||"./",self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(function(cs){
    for(var i=0;i<cs.length;i++){if(cs[i].url.indexOf(self.registration.scope)===0&&"focus" in cs[i])return cs[i].focus()}
    return self.clients.openWindow(u);
  }));
});
