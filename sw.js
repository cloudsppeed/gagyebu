'use strict';
// This worker is confined to the ledger directory. Cache only checked static files.
const files={
  "index.html": "2a470d396a6fdc5aeb0b298025f5c89828582a50e631f8a00c9dd6226b1585cb",
  "app.css": "b6719abc2b9e115cd8fe0da0e839c595504372b5b70ef1cd61be690fe1e41943",
  "app.js": "c9f503c28c2b94397fe6336ddd9f8df47f1a064e56292d2dcd68950d47eeb86e",
  "appearance.js": "4618250faadbc726aa4c299b391cbd99a7d48396e48fa0884349458228438c69",
  "store.js": "a5427f8d59ae4f6056ecad0e30ae4542ff6b65d0cf7b1d216742a6b9a137b9bf",
  "ledger.js": "ff889da3681278dee35035a042c65f0aaedf16e5c53d48fb8a386cde5a0037db",
  "engine.js": "87f3f9e0745c89f4caf2d95c0578ff51da667629dc73545509db2bdcf24e30dc",
  "jsQR.js": "bc40c8a15196236b2314db0856f72ca0b49980cd5413b8c852a7349f5fee0859",
  "manifest.webmanifest": "646732924c616d5ef7015dcd3054fc347e51173ff22a31f57900cd3f1cd687d0",
  "manifest-light.webmanifest": "9139acd240d007772721152fa9aaa111757de6529a1b16bd7f7571138bbee227",
  "jsQR-LICENSE.txt": "b40930bbcf80744c86c46a12bc9da056641d722716c378f5659b9e555ef833e1",
  "card-dark-180.png": "34135acc56230f1f7f4453c93c6bf1e4394d3ccb7cfce2a0f0c8185f0ef9ed93",
  "card-dark-192.png": "d31f80d28b04788715019781b3692ff4ba5b1478109dafe005eb54f202a33e6f",
  "card-dark-512.png": "55cb04a322abd65d7e13fc391d9dcb82dd12b35927f9b4c4b80e92f161900617",
  "card-light-180.png": "8348c3d5626241049194fdaa874a955b39f8ffe57eb4a9a41f8ca487280b2210",
  "card-light-192.png": "bed2d5952f0cb9a2b8b3f2fe75c548fc01384a7da73ca43b0a9916b39c257c02",
  "card-light-512.png": "d4fbf362bb3d0908b2d1c12fd4f92213688227479389d1327f73e1497557c7cb"
};
const prefix='hanoon-ui-';
const cacheName=prefix+Object.values(files).map(x=>x.slice(0,7)).join('');
const base=new URL('./',self.location);
const targets=new Map(Object.keys(files).map(name=>[new URL(name,base).href,name]));
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  const pending=Object.entries(files);
  async function worker(){
    while(pending.length){
      const [file,expected]=pending.shift();
      const url=new URL(file,base).href;
      const r=await fetch(url,{cache:'reload',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
      if(!r.ok)throw Error('download');
      const bytes=await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer());
      const hash=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
      if(hash!==expected)throw Error('version');
      await cache.put(url,r);
    }
  }
  await Promise.all([worker(),worker(),worker()]);
})()));
self.addEventListener('message',e=>{if(e.data==='use-new-shell')e.waitUntil(self.skipWaiting())});
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);
  u.hash='';u.search='';
  if(u.href===base.href)u.pathname+='index.html';
  if(!targets.has(u.href))return;
  e.respondWith(caches.match(u.href,{cacheName}).then(hit=>hit||fetch(u.href,{credentials:'omit',referrerPolicy:'no-referrer'})));
});
