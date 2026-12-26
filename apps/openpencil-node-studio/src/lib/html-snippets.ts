export type HtmlSnippetId = 'product-card' | 'nav-bar' | 'stats-row'

export type HtmlSnippet = {
  id: HtmlSnippetId
  label: string
  html: string
  cssText: string
}

export const HTML_SNIPPETS: HtmlSnippet[] = [
  {
    id: 'product-card',
    label: 'Product card',
    html: `<main class="card">
  <div class="thumb"></div>
  <h1 class="title">Aurora Lamp</h1>
  <p class="body">Warm dimmable light for focused desks.</p>
  <button class="cta" type="button">Add to cart</button>
</main>`,
    cssText: `
.card {
  width: 280px;
  padding: 20px;
  border-radius: 16px;
  background: #1b1f2a;
  color: #f4f7ff;
  font-family: Inter, system-ui, sans-serif;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.thumb {
  height: 120px;
  border-radius: 12px;
  background: linear-gradient(135deg, #5b8def, #7c5cff);
}
.title { font-size: 20px; font-weight: 700; margin: 0; }
.body { font-size: 14px; opacity: 0.85; margin: 0; }
.cta {
  margin-top: 4px;
  padding: 10px 14px;
  border: 0;
  border-radius: 10px;
  background: #4a90d9;
  color: white;
  font-weight: 600;
  font-size: 14px;
}
`,
  },
  {
    id: 'nav-bar',
    label: 'SaaS nav',
    html: `<header class="bar">
  <span class="logo">OpenPencil</span>
  <nav class="links">
    <a href="https://openpencil.dev/">Docs</a>
    <a href="https://openpencil.dev/programmable/">SDK</a>
  </nav>
  <button class="sign" type="button">Sign in</button>
</header>`,
    cssText: `
.bar {
  width: 720px;
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 14px 20px;
  border-radius: 12px;
  background: #0f141c;
  color: #e8eef8;
  font-family: Inter, system-ui, sans-serif;
}
.logo { font-weight: 700; font-size: 18px; flex: 1; }
.links { display: flex; gap: 16px; font-size: 14px; }
.links a { color: #9fb4d9; text-decoration: none; }
.sign {
  padding: 8px 14px;
  border-radius: 8px;
  border: 0;
  background: #2d6cdf;
  color: white;
  font-weight: 600;
}
`,
  },
  {
    id: 'stats-row',
    label: 'Stats row',
    html: `<section class="stats">
  <article class="stat"><p class="label">Users</p><p class="value">12.4k</p></article>
  <article class="stat"><p class="label">Uptime</p><p class="value">99.98%</p></article>
  <article class="stat"><p class="label">Latency</p><p class="value">42ms</p></article>
</section>`,
    cssText: `
.stats {
  width: 520px;
  display: flex;
  gap: 12px;
  font-family: Inter, system-ui, sans-serif;
}
.stat {
  flex: 1;
  padding: 16px;
  border-radius: 12px;
  background: #141a24;
  color: #eef3ff;
}
.label { margin: 0 0 6px; font-size: 12px; opacity: 0.7; }
.value { margin: 0; font-size: 22px; font-weight: 700; }
`,
  },
]