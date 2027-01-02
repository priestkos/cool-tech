



const framed = location.search === '?framed'
addEventListener('install', () => skipWaiting()); addEventListener('activate', e => e.waitUntil(clients.claim()))
addEventListener('fetch', e => { if (e.request.mode !== 'navigate') return
  e.respondWith(fetch(e.request).then(r => { if (r.type === 'opaqueredirect' || !r.status) return r // a redirect is the browser's to follow
    const h = new Headers(r.headers); if (framed && e.request.destination === 'iframe') h.set('Document-Isolation-Policy', 'isolate-and-credentialless')
    else { h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'require-corp') }
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }) })) })
