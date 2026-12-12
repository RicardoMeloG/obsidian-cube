import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Instrument Sans and Newsreader, self-hosted (ADR 006, spec 023): every
// visitor gets the metrics the layout check measured. Weight axis only; the
// browser fetches only the subsets the page uses.
import '@fontsource-variable/instrument-sans/wght.css'
import '@fontsource-variable/instrument-sans/wght-italic.css'
import '@fontsource-variable/newsreader/wght.css'
import '@fontsource-variable/newsreader/wght-italic.css'
import './index.css'
import App from './app/App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
