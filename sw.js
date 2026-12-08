self.addEventListener("push",event=>{
  let data={title:"모모 새 알림",body:"새로운 모임 알림이 도착했습니다.",url:"./"};
  try{if(event.data)data={...data,...event.data.json()};}catch{}
  event.waitUntil(self.registration.showNotification(data.title||"모모 새 알림",{
    body:data.body||"모모에서 새 알림을 확인해 주세요.",
    icon:"./momo-icon.svg",badge:"./momo-icon.svg",tag:data.tag||"momo-notification",
    data:{url:data.url||"./"},renotify:false
  }));
});
self.addEventListener("notificationclick",event=>{
  event.notification.close();
  const scope=new URL(self.registration.scope);
  let target=scope;
  try {
    const url=new URL(event.notification.data?.url||"./",scope);
    if(url.origin===scope.origin && url.pathname==="/" && url.searchParams.has("org")){
      target=new URL(url.search+url.hash,scope);
    }else if(url.origin===scope.origin && url.pathname.startsWith(scope.pathname)){
      target=url;
    }
  }catch{}
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    for(const client of windows){
      if(!client.url.startsWith(scope.href))continue;
      try {
        const destination=client.url===target.href?client:await client.navigate(target.href);
        if(destination){await destination.focus();return;}
      }catch{}
    }
    await self.clients.openWindow(target.href);
  })());
});
