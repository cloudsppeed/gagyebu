'use strict';
// This worker is confined to the ledger directory. Cache only checked static files.
const files={
  "index.html": "2a470d396a6fdc5aeb0b298025f5c89828582a50e631f8a00c9dd6226b1585cb",
  "app.css": "b6719abc2b9e115cd8fe0da0e839c595504372b5b70ef1cd61be690fe1e41943",
  "app.js": "471320c1e65676ec9f752be56416c886f498d1cb6db6e353037d7bead6c3e401",
  "appearance.js": "4618250faadbc726aa4c299b391cbd99a7d48396e48fa0884349458228438c69",
  "store.js": "cc53ba43afcd99f77e329ef44eb521b872d19aeeb8692405b3ef92192acc7541",
  "ledger.js": "a6b35315078d8062005671044ac575da2d18bcfc2ba850a287f481638f22b179",
  "engine.js": "4ac6a4409dd3e2d71721497b44d9e4f1860391a913c606edb634bfb42bc3fe80",
  "jsQR.js": "bc40c8a15196236b2314db0856f72ca0b49980cd5413b8c852a7349f5fee0859",
  "manifest.webmanifest": "e8304a92e4fde3fca3c1c9b79c22e1e9cee9351c1843a21bbd66673bb8d42e7b",
  "manifest-light.webmanifest": "fb0c72eb593beea16915e839434c9923dcbc24b6f149418bdcd2b0bfd167661a",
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
