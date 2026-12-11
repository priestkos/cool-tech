/// <reference types="vite/client" />

declare module '*.wgsl?raw' {
  const source: string
  export default source
}

declare module '*.css' {
  const classes: Record<string, string>
  export default classes
}