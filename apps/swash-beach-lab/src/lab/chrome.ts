/**
 * Small lab banner (DOM-safe: createElement + textContent only).
 */
const UPSTREAM_COMMIT = '339d120f44c268ef43c3d9b30b94b7cc63fcadc8';

function link(href: string, label: string): HTMLAnchorElement {
  const a = document.createElement('a');
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.textContent = label;
  return a;
}

function mount(): void {
  if (document.getElementById('swash-beach-lab-chrome')) return;

  const style = document.createElement('style');
  style.textContent = `
    #swash-beach-lab-chrome {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      z-index: 100000;
      pointer-events: none;
      display: flex;
      justify-content: center;
      padding: max(6px, env(safe-area-inset-top)) 8px 0;
      box-sizing: border-box;
    }
    #swash-beach-lab-chrome-inner {
      pointer-events: auto;
      max-width: min(100%, 720px);
      font: 12px/1.35 system-ui, sans-serif;
      color: #e8f0f4;
      background: rgba(11, 18, 22, 0.82);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 8px;
      padding: 6px 10px;
      backdrop-filter: blur(6px);
    }
    #swash-beach-lab-chrome-inner a {
      color: #8fd4ff;
      text-decoration: underline;
      text-underline-offset: 2px;
    }
    #swash-beach-lab-chrome-inner a:hover { color: #c4e9ff; }
    #swash-beach-lab-chrome-title { font-weight: 600; margin: 0 0 2px; }
    #swash-beach-lab-chrome-note { margin: 0; opacity: 0.92; }
  `;
  document.head.appendChild(style);

  const outer = document.createElement('div');
  outer.id = 'swash-beach-lab-chrome';

  const inner = document.createElement('div');
  inner.id = 'swash-beach-lab-chrome-inner';

  const title = document.createElement('p');
  title.id = 'swash-beach-lab-chrome-title';
  title.textContent = 'Swash Beach Lab';

  const note = document.createElement('p');
  note.id = 'swash-beach-lab-chrome-note';
  note.append(
    document.createTextNode('Vendors '),
    link('https://github.com/Zicore/swash', 'Zicore/swash'),
    document.createTextNode(` at ${UPSTREAM_COMMIT.slice(0, 7)}. `),
    link('https://zicore.github.io/swash/', 'Upstream demo'),
    document.createTextNode(' · '),
    link('https://github.com/Zicore/swash', 'Source'),
  );

  inner.append(title, note);
  outer.append(inner);
  document.body.append(outer);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mount, { once: true });
} else {
  mount();
}