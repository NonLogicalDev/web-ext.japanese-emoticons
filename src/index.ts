import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import App from './views/App'

// The toolbar popup needs a minimum height. Let a detached window grow past it.
function updatePopupSize() {
  document.body.classList.toggle('view-sizer', window.innerHeight <= 500)
}

updatePopupSize()
window.addEventListener('resize', updatePopupSize)
const root = document.getElementById('app')
if (!root) throw new Error('Missing extension root element')
createRoot(root).render(createElement(App))
