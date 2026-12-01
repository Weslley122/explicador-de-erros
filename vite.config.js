import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import ollamaSeguro from './ollama-seguro.js'

// O app fala com o Ollama (a IA local) por /ollama. Quem atende é o plugin
// ollama-seguro.js, que só deixa passar a lista de modelos e o chat, e só
// vindo desta página. OLLAMA_URL muda o endereço (o padrão é o do Ollama).
const OLLAMA_URL = process.env.OLLAMA_URL ?? 'http://127.0.0.1:11434'

// Valem para o servidor de desenvolvimento e para o preview do build.
const cabecalhos = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY', // ninguém embute o app num iframe (clickjacking)
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
}

// CSP: a página só carrega e só conversa com ela mesma. Nada de script,
// fonte ou chamada para outro domínio.
const csp = ({ dev }) =>
  [
    "default-src 'self'",
    // em desenvolvimento o Vite injeta scripts e estilos inline (recarga automática)
    dev ? "script-src 'self' 'unsafe-inline'" : "script-src 'self'",
    dev ? "style-src 'self' 'unsafe-inline'" : "style-src 'self'",
    "style-src-attr 'unsafe-inline'", // barras de progresso usam style={{ width }}
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ')

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), ollamaSeguro({ url: OLLAMA_URL })],
  server: {
    cors: false, // nenhum outro site lê respostas deste servidor
    headers: { ...cabecalhos, 'Content-Security-Policy': csp({ dev: true }) },
  },
  preview: {
    cors: false,
    headers: { ...cabecalhos, 'Content-Security-Policy': csp({ dev: false }) },
  },
  build: {
    sourcemap: false, // o código-fonte original não vai junto com o build
  },
})
