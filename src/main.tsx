import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import './index.css'

registerSW({ immediate: true })

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Dismiss the startup screen once React has painted, rather than on `load` —
// the user should never see a flash of empty app behind it. A window opened in
// the background never fires rAF, so a timer backs it up.
function dismissSplash() {
  const boot = document.getElementById('boot')
  if (!boot || boot.classList.contains('done')) return
  boot.classList.add('done')
  setTimeout(() => boot.remove(), 400)
}

requestAnimationFrame(dismissSplash)
setTimeout(dismissSplash, 600)
