/** Parse trusted static HTML into a DocumentFragment (no live-document innerHTML). */
export function parseTrustedHtml(html: string): DocumentFragment {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  const frag = document.createDocumentFragment()
  for (const child of [...doc.body.childNodes]) frag.append(child)
  return frag
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props?: {
    className?: string
    text?: string
    attrs?: Record<string, string>
    aria?: Record<string, string>
  },
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (props?.className) node.className = props.className
  if (props?.text) node.textContent = props.text
  if (props?.attrs) {
    for (const [k, v] of Object.entries(props.attrs)) node.setAttribute(k, v)
  }
  if (props?.aria) {
    for (const [k, v] of Object.entries(props.aria)) node.setAttribute(k, v)
  }
  for (const c of children) {
    node.append(typeof c === 'string' ? document.createTextNode(c) : c)
  }
  return node
}