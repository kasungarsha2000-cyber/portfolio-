import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'
// KaTeX CSS is loaded from CDN in index.html — no bundled import needed.
// KaTeX JS is also loaded from CDN as window.katex before this bundle runs.

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
