// No stored responses. Never replay private pages, client links or account data offline.
self.addEventListener("fetch",event=>{
 const r=event.request,u=new URL(r.url);
 if(r.mode!=="navigate"||u.href!==self.registration.scope||r.method!=="GET")return;
 event.respondWith(fetch(r).catch(()=>new Response('<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SolvaFrame</title><body style="background:#102722;color:#fff;padding:10%;font:18px system-ui"><h1>SolvaFrame</h1><p>Reconnect to open your studio.</p><a href="./" style="color:#edca8b">Try again</a></body></html>',{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}})));
});
