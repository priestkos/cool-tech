
export function mobileSelected() {
  const view = new URLSearchParams(location.search).get('view');
  if (view === 'desktop' || view === 'mobile') return view === 'mobile';
  return matchMedia('(pointer: coarse)').matches ||
    (navigator.maxTouchPoints > 0 && Math.min(innerWidth,innerHeight) <= 1024);
}
let probe, dirty = false, gestureInset = 0;
let scheme, appearanceKey, darkPagesKey;
export function mobileInit() {
  scheme = matchMedia('(prefers-color-scheme: dark)');
  const scope = `reader-app:${new URL('./', document.baseURI).pathname}`;
  appearanceKey = `${scope}:appearance:v1`;
  darkPagesKey = `${scope}:dark-pages:v1`;
  probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.append(probe);
  // Only the page surface owns a long press. Leave browser editing menus on form inputs.
  const style = document.createElement('style');
  style.textContent = 'canvas { -webkit-touch-callout:none; -webkit-user-select:none; user-select:none; touch-action:none }';
  document.head.append(style);
  document.addEventListener('contextmenu', e => { if (e.target instanceof HTMLCanvasElement) e.preventDefault(); }, true);
  window.addEventListener('beforeunload', e => {if (dirty) {e.preventDefault(); e.returnValue = true;}});
  return scheme.matches;
}
export function mobileSystemDark() { return scheme.matches; }
export function mobileAppearance() {
  try { return localStorage.getItem(appearanceKey) || ''; } catch { return ''; }
}
export function mobileSetAppearance(value) {
  try { localStorage.setItem(appearanceKey, value); } catch {}
}
export function mobileDarkPages() {
  try { return localStorage.getItem(darkPagesKey) === 'true'; } catch { return false; }
}
export function mobileSetDarkPages(value) {
  try { localStorage.setItem(darkPagesKey, String(value)); } catch {}
}
export function mobileWatch(wake) {
  scheme.addEventListener('change', wake);
  window.visualViewport?.addEventListener('resize', wake);
  window.visualViewport?.addEventListener('scroll', wake);
}
export function mobileInsets(changed) {
  dirty = changed;
  const style = getComputedStyle(probe);
  const insets = Float32Array.from([style.paddingTop,style.paddingRight,style.paddingBottom,style.paddingLeft], parseFloat);
  // Mobile keyboards cover part of the layout viewport without resizing the canvas.
  const v = window.visualViewport;
  const covered = v ? innerHeight - v.offsetTop - v.height * v.scale : 0;
  // On edge-to-edge Chrome the visual viewport still includes the navigation strip
  // when the IME clears env(safe-area-inset-bottom) (24 CSS px on a Pixel 8a).
  if (covered <= 1) gestureInset = insets[2];
  else insets[2] = covered + gestureInset;
  return insets;
}
export function mobileQuery() {return location.search;}
export async function mobileAction(kind,name,bytes,id,keys,exported,user) {
  try {
    if (kind === 'copy') return await navigator.clipboard.writeText(name);
    if (kind === 'external') { if (confirm('Open this link?\n' + name)) window.open(name,'_blank','noopener,noreferrer'); return; }
    if (kind === 'open' || kind === 'image') {
      const file = await new Promise(resolve => {
        const input = document.createElement('input');
        input.type = 'file';
        if (kind === 'image') input.accept = 'image/*';
        input.style.display = 'none';
        input.onchange = () => { const f = input.files[0]; input.remove(); resolve(f); };
        input.oncancel = () => { input.remove(); resolve(null); };
        document.body.append(input);
        input.click();
      });
      if (file) return [file.name,new Uint8Array(await file.arrayBuffer())];
      return;
    }
    if (kind === 'drive' || kind === 'upload') {
      if (kind === 'drive' && !id) {
        const source = prompt('Paste a Google Drive file link or ID');
        if (!source) return;
        id = source.match(/\/d\/([a-zA-Z0-9_-]+)/)?.[1] ?? source;
        if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw new Error('Check the Google Drive file link.');
      }
      const drive = await import(new URL('./drive.js',document.baseURI).href);
      await drive.prepare(user);
      if (!drive.signedIn()) await drive.signIn();
      if (kind === 'upload') {
        await drive.upload(null,id || null,keys,name,bytes);
        return true;
      }
      const file = await drive.open(id,keys,exported);
      drive.forget();
      return [file.name,file.bytes];
    }
    const file = new File([bytes],name,{type:name.toLowerCase().endsWith('.pdf')?'application/pdf':'application/octet-stream'});
    if (kind === 'share' && navigator.canShare?.({files:[file]})) {await navigator.share({files:[file]});return;}
    if (kind === 'save' && typeof window.showSaveFilePicker === 'function') {
      const handle = await window.showSaveFilePicker({suggestedName:name});
      const stream = await handle.createWritable();
      await stream.write(file);
      await stream.close();
      return true;
    }
    const link = document.createElement('a');
    link.download = name;
    link.href = URL.createObjectURL(file);
    link.style.display = 'none';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href),60000);
    return true;
  } catch(e) {
    if (e.name !== 'AbortError' && e.code !== 'cancelled') throw e;
  }
}
