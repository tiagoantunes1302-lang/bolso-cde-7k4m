import '@fontsource-variable/archivo/wdth.css'
import './estilo.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { Provedor } from './estado.tsx'

createRoot(document.getElementById('raiz')!).render(
  <StrictMode><Provedor espera={<div className="tela" />}><App /></Provedor></StrictMode>,
)
