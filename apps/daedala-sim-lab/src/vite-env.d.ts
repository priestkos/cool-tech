/// <reference types="vite/client" />

declare module 'daedala/vite' {
  export function daedala(opts?: { project?: string }): import('vite').Plugin
}