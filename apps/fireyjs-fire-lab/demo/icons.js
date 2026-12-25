const outlines={
  flame:'<path d="M5.2 9.5c-1.6 2.3-2.7 4.1-2.1 6.8C4 20.5 7.6 22 12 22c5.8 0 9.1-3.1 8.6-8.3-.18-1.9-1.1-4-2.8-5.8.15 2.2-.71 3.2-1.9 3.8.2-4.9-2.2-8.1-5.2-10.1 1.1 4.9-2.3 7.1-2.6 10.6-1.2-.4-2-1.4-2.9-2.7Z"/>',
  wind:'<path d="M2 8h9.5A2.5 2.5 0 1 0 9 5.5M2 12h16.3a3 3 0 1 0-3-3M2 16h10a2.5 2.5 0 1 1-2.5 2.5"/>',
  droplet:'<path d="M12 1.6C10 5 4 11 4 14.6A7.8 7.8 0 0 0 12 22a7.8 7.8 0 0 0 8-7.4C20 11 14 5 12 1.6Z"/><path d="M7.1 14.5c.3 2.1 1.4 3.6 3.8 4.3"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m-6 0 6-6"/>',
  volume:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8c2.6 2.3 2.6 5.7 0 8m3-11c4.5 3.7 4.5 10.3 0 14"/>',
  settings:'<circle cx="8" cy="5" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="19" r="2"/><path d="M2 5h4m4 0h12M2 12h12m4 0h4M2 19h6m4 0h10"/>',
  expand:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  contract:'<path d="M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6"/>',
  hide:'<path d="M3 3l18 18M9.6 5.4 12 5c5.3 0 8.6 4.5 10 7a19 19 0 0 1-3 3.8M5.5 6.8A19 19 0 0 0 2 12c1.4 2.5 4.7 7 10 7 1.5 0 3-.36 4.2-.9"/><path d="M9.6 9.6a3.4 3.4 0 0 0 4.8 4.8"/>',
  eye:'<path d="M2 12c1.9-4 5.6-7 10-7s8.1 3 10 7c-1.9 4-5.6 7-10 7S3.9 16 2 12Z"/><circle cx="12" cy="12" r="3.5"/>',
  pause:'<path d="M7.5 4.8v14.4m9-14.4v14.4" stroke-width="3.4"/>',
  play:'<path d="m6.8 4 12.4 8-12.4 8Z" fill="currentColor"/>',
  left:'<path d="m15.4 4-8 8 8 8"/>',
  right:'<path d="m8.6 4 8 8-8 8"/>',
  up:'<path d="m4.7 15.5 7.3-7.3 7.3 7.3" stroke-width="2.1"/>',
  down:'<path d="m4.7 8.5 7.3 7.3 7.3-7.3" stroke-width="2.1"/>',
  close:'<path d="M5 5l14 14m0-14L5 19"/>',
  reset:'<path d="M3 10a9 9 0 1 1 1.5 7.2M3 3v7h6"/>',
  camera:'<path d="M5.8 6.8 8 3.6h8l2.2 3.2H21a1.6 1.6 0 0 1 1.6 1.6v10A1.6 1.6 0 0 1 21 20H3a1.6 1.6 0 0 1-1.6-1.6v-10A1.6 1.6 0 0 1 3 6.8Z"/><circle cx="12" cy="12.7" r="4.3"/>',
  view:'<path d="M2 12c1.9-4 5.6-7 10-7s8.1 3 10 7c-1.9 4-5.6 7-10 7S3.9 16 2 12Z"/><circle cx="12" cy="12" r="3.5"/>',
  snow:'<path d="M12 2v20m-9-5L21 7M3 7l18 10M9 4l3 3 3-3M9 20l3-3 3 3M3.3 11l4-1.6L6.6 5M3.3 13l4 1.6-.7 4.4m14.1-8-4-1.6.7-4.4m3.3 8-4 1.6.7 4.4"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/>',
  wave:'<path d="M3 5h3M3 12h3M3 19h3m4-16v18m4-13v8m4-11v14m4-9v4"/>'
}
export function icon(name){
  return '<svg class="icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.58" stroke-linecap="round" stroke-linejoin="round">'+outlines[name]+'</svg>'
}
