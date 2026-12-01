import { useEffect, useState } from 'react'

// Tema claro ou escuro. public/tema.js já aplicou o tema inicial antes de pintar;
// aqui o botão troca e lembra a escolha. Sem escolha salva, segue o sistema.
const CHAVE = 'explicador:tema'

function temaAtual() {
  return document.documentElement.dataset.tema === 'escuro' ? 'escuro' : 'claro'
}

function escolhaSalva() {
  try {
    return localStorage.getItem(CHAVE)
  } catch {
    return null
  }
}

export function useTema() {
  const [tema, setTema] = useState(temaAtual)

  useEffect(() => {
    const sistema = window.matchMedia('(prefers-color-scheme: dark)')
    const aoMudar = e => {
      if (escolhaSalva()) return
      document.documentElement.dataset.tema = e.matches ? 'escuro' : 'claro'
      setTema(temaAtual())
    }
    sistema.addEventListener('change', aoMudar)
    return () => sistema.removeEventListener('change', aoMudar)
  }, [])

  function alternar() {
    const novo = tema === 'escuro' ? 'claro' : 'escuro'
    document.documentElement.dataset.tema = novo
    try {
      localStorage.setItem(CHAVE, novo)
    } catch {
      /* sem localStorage a troca vale só nesta visita */
    }
    setTema(novo)
  }

  return [tema, alternar]
}
