self.addEventListener("install",function(){self.skipWaiting()});
self.addEventListener("activate",function(e){e.waitUntil(self.clients.claim())});
self.addEventListener("push",function(e){
  var d={};
  try{d=e.data?e.data.json():{}}catch(x){d={title:"Keepline",body:e.data?e.data.text():""}}
  e.waitUntil(self.registration.showNotification(d.title||"Keepline",{
    body:d.body||"",icon:"icon-192.png",badge:"icon-192.png",
    tag:d.tag||"keepline",renotify:true,data:{url:d.url||"./"}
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
