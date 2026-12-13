export const FIXTURES = [
  {
    id: "session-png",
    label: "Browser session PNG",
    url: `${import.meta.env.BASE_URL}fixtures/browser-session-logo.png`,
    name: "browser-session-logo.png",
    type: "image/png",
  },
  {
    id: "session-jpeg",
    label: "Browser session JPEG",
    url: `${import.meta.env.BASE_URL}fixtures/browser-session-logo.jpeg`,
    name: "browser-session-logo.jpeg",
    type: "image/jpeg",
  },
  {
    id: "recent-art",
    label: "Recent artwork",
    url: `${import.meta.env.BASE_URL}fixtures/recent30-artwork.png`,
    name: "recent30-artwork.png",
    type: "image/png",
  },
  {
    id: "ov-logo",
    label: "OpenVector logo",
    url: `${import.meta.env.BASE_URL}fixtures/openvector-logo.png`,
    name: "openvector-logo.png",
    type: "image/png",
  },
  {
    id: "sample",
    label: "Site sample",
    url: `${import.meta.env.BASE_URL}fixtures/sample.png`,
    name: "sample.png",
    type: "image/png",
  },
] as const

export const FIXTURE_SHA256: Record<string, string> = {
  "browser-session-logo.png": "8f0de46b0f2d0a2fe8da0d754b473943f6b4647253b5c5ed3043ed733c32cf91",
  "browser-session-logo.jpeg": "723427a8bd6e466477fad2342fcdb5f4ddddd98fd200a7e9ea954d1123170e5a",
  "recent30-artwork.png": "a2704049acfdaa86650fc2d77fb661a68db54b98827682f4838eb284bb2b2dbf",
  "openvector-logo.png": "575e8bb1f3ebcbf0b57f4dd4e9e73cde5d13f91c1a8f4e7453e322bc5b240025",
  "sample.png": "ef6f29c3568b12e3988a644d57ecba35cc5a64feeb62d019f848064314ffc22b",
}