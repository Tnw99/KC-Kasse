/* Kegeldeckel – Offline-Start
   Die App startet immer sofort aus dem Speicher des Handys, auch ganz ohne Netz.
   Gibt es Netz, wird im Hintergrund die neueste Version geholt (aktiv beim nächsten Öffnen). */
const CACHE="kegeldeckel-v1";
const SEITE=new URL("./",self.registration.scope).href;

async function holen(){
  const res=await fetch(SEITE,{cache:"no-cache"});
  if(!res.ok||res.redirected) throw new Error("nicht ladbar");
  const text=await res.clone().text();
  // Nur die echte App speichern, keine WLAN-Anmeldeseite o. Ä.
  if(!text.includes("<title>Kegeldeckel</title>")||!text.includes("</html>")) throw new Error("falsche Seite");
  return {res,text};
}
self.addEventListener("install",e=>{
  e.waitUntil((async()=>{ const {res}=await holen(); await (await caches.open(CACHE)).put(SEITE,res); await self.skipWaiting(); })());
});
self.addEventListener("activate",e=>{
  e.waitUntil((async()=>{
    for(const k of await caches.keys()) if(k.startsWith("kegeldeckel-")&&k!==CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
async function aktualisieren(alt){
  const {res,text}=await holen();
  if(alt===text) return;
  await (await caches.open(CACHE)).put(SEITE,res);
  if(alt!=null) for(const c of await self.clients.matchAll()) c.postMessage("neue-version");
}
self.addEventListener("fetch",e=>{
  if(e.request.mode!=="navigate") return; // Website-Abgleich usw. geht direkt ins Netz
  const url=new URL(e.request.url);
  if(url.href.split(/[?#]/)[0]!==SEITE && !url.pathname.endsWith("/index.html")) return;
  const ausSpeicher=caches.open(CACHE).then(c=>c.match(SEITE));
  e.respondWith(ausSpeicher.then(r=>r?r.clone():fetch(e.request)));
  e.waitUntil(ausSpeicher.then(r=>r?r.clone().text():null).then(aktualisieren).catch(()=>{}));
});
