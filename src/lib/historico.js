// Histórico dos erros explicados, guardado só no seu navegador.
const CHAVE = 'explicador:historico'
const LIMITE = 30

export function lerHistorico() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE)) ?? []
  } catch {
    return []
  }
}

export function salvarNoHistorico(analise) {
  const item = {
    id: Date.now(),
    quando: new Date().toISOString(),
    texto: analise.texto,
    codigo: analise.codigo ?? null,
    titulo: analise.principal?.titulo ?? null,
    linguagem: analise.linguagem,
    arquivo: analise.local.principal ? `${analise.local.principal.arquivo}:${analise.local.principal.linha}` : null,
  }
  // o mesmo erro colado de novo sobe para o topo em vez de duplicar
  const lista = [item, ...lerHistorico().filter(i => i.texto !== item.texto)].slice(0, LIMITE)
  localStorage.setItem(CHAVE, JSON.stringify(lista))
  return lista
}

export function limparHistorico() {
  localStorage.removeItem(CHAVE)
  return []
}

export function quandoRelativo(iso, agora = new Date()) {
  const data = new Date(iso)
  const min = Math.round((agora - data) / 60000)
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  const horas = Math.round(min / 60)
  if (horas < 24 && data.getDate() === agora.getDate()) return `há ${horas} h`
  const ontem = new Date(agora)
  ontem.setDate(agora.getDate() - 1)
  if (data.toDateString() === ontem.toDateString()) return 'ontem'
  return data.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}
