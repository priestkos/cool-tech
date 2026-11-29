import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { bootstrapPascal } from '@/pascal/bootstrap'

import App from './App'
import './index.css'

const root = document.getElementById('root')

async function start() {
  if (!root) return
  try {
    await bootstrapPascal()
  } catch (err) {
    console.error(err)
    root.innerHTML = `<p style="padding:1rem">Failed to load Pascal runtime: ${String(err)}</p>`
    return
  }
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

void start()