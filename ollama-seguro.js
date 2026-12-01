// Ponte entre o app e o Ollama (a IA local), rodando dentro do servidor do Vite.
//
// Antes, um proxy repassava QUALQUER rota para o Ollama e apagava o cabeçalho
// Origin. Qualquer site aberto no navegador conseguia, por CSRF, mandar o
// Ollama baixar modelos (enchendo o disco), criar, copiar ou publicar modelos.
// Agora só passa o que o app usa, e só vindo do próprio app:
//
//   GET  /ollama/api/tags   lista os modelos locais (os de nuvem ficam de fora)
//   POST /ollama/api/chat   conversa, com o corpo validado e reescrito aqui
//
// Tudo o mais responde 404. Pedidos de outra origem respondem 403.

import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

const PREFIXO = '/ollama'
const LIMITE_CORPO = 256 * 1024 // bytes: erro + código + instruções cabem com folga
const MAX_SIMULTANEAS = 2 // "explicar" e "resolver" ao mesmo tempo
const MAX_POR_MINUTO = 30
const MAX_MENSAGENS = 8
const MAX_CONTEUDO = 40_000 // caracteres por mensagem
const PAPEIS = new Set(['system', 'user', 'assistant'])

class Recusa extends Error {
  constructor(status, mensagem) {
    super(mensagem)
    this.status = status
  }
}

export default function ollamaSeguro({ url = 'http://127.0.0.1:11434' } = {}) {
  const base = new URL(url)
  if (base.protocol !== 'http:' && base.protocol !== 'https:') {
    throw new Error(`OLLAMA_URL precisa ser http(s)://, recebi "${url}".`)
  }

  let ativas = 0
  let recentes = [] // horários dos últimos pedidos de chat

  async function modelosLocais() {
    const res = await fetch(new URL('/api/tags', base), { signal: AbortSignal.timeout(5000) })
    if (!res.ok) throw new Recusa(502, 'O Ollama não respondeu à lista de modelos.')
    const { models = [] } = await res.json()
    // modelos "de nuvem" mandariam o seu código para fora do computador
    return models
      .filter(m => !m.remote_host && !m.remote_model && !/(?:^|[:-])cloud$/i.test(m.name))
      .map(m => ({ name: m.name, size: m.size }))
  }

  async function chat(req, res) {
    if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) {
      throw new Recusa(415, 'Envie o pedido como JSON.')
    }
    const agora = Date.now()
    recentes = recentes.filter(t => agora - t < 60_000)
    if (recentes.length >= MAX_POR_MINUTO) throw new Recusa(429, 'Muitos pedidos em sequência. Espere um minuto.')
    if (ativas >= MAX_SIMULTANEAS) throw new Recusa(429, 'A IA já está respondendo. Espere ela terminar.')

    const pedido = validar(await lerJson(req), await modelosLocais())
    recentes.push(agora)
    ativas++

    // se a pessoa clicar em "Parar" ou fechar a aba, o Ollama para também
    const ac = new AbortController()
    res.on('close', () => ac.abort())
    try {
      const resposta = await fetch(new URL('/api/chat', base), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pedido),
        signal: ac.signal,
      })
      res.statusCode = resposta.status
      res.setHeader('Content-Type', resposta.headers.get('content-type') ?? 'application/x-ndjson')
      res.setHeader('Cache-Control', 'no-store')
      if (!resposta.body) return res.end()
      await pipeline(Readable.fromWeb(resposta.body), res)
    } catch (e) {
      if (!ac.signal.aborted) throw e
    } finally {
      ativas--
    }
  }

  async function middleware(req, res, next) {
    if (req.url !== PREFIXO && !req.url.startsWith(`${PREFIXO}/`)) return next()
    try {
      exigirMesmaOrigem(req)
      const caminho = req.url.slice(PREFIXO.length).split('?')[0]
      if (req.method === 'GET' && caminho === '/api/tags') return responderJson(res, 200, { models: await modelosLocais() })
      if (req.method === 'POST' && caminho === '/api/chat') return await chat(req, res)
      throw new Recusa(404, 'Rota não permitida.')
    } catch (e) {
      if (res.headersSent) return res.destroy()
      // detalhe interno (stack, endereço do Ollama) não vai para o navegador
      if (e instanceof Recusa) return responderJson(res, e.status, { error: e.message })
      return responderJson(res, 502, { error: 'Não consegui falar com o Ollama. Ele está aberto?' })
    }
  }

  return {
    name: 'ollama-seguro',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

// Só aceita pedidos feitos pela própria página. O navegador sempre manda
// Sec-Fetch-Site e Origin em pedidos de outro site, e eles não podem ser forjados por JS.
function exigirMesmaOrigem(req) {
  const site = req.headers['sec-fetch-site']
  if (site && site !== 'same-origin' && site !== 'none') throw new Recusa(403, 'Pedido de outra origem recusado.')
  const origem = req.headers.origin
  if (origem) {
    let host
    try {
      host = new URL(origem).host
    } catch {
      throw new Recusa(403, 'Origem inválida.')
    }
    if (host !== req.headers.host) throw new Recusa(403, 'Pedido de outra origem recusado.')
  }
}

function lerJson(req) {
  return new Promise((resolve, reject) => {
    if (Number(req.headers['content-length']) > LIMITE_CORPO) {
      req.resume()
      return reject(new Recusa(413, 'Pedido grande demais. Cole um trecho menor do código.'))
    }
    const partes = []
    let total = 0
    let estourou = false
    req.on('data', parte => {
      if (estourou) return
      total += parte.length
      if (total > LIMITE_CORPO) {
        estourou = true
        reject(new Recusa(413, 'Pedido grande demais. Cole um trecho menor do código.'))
      } else partes.push(parte)
    })
    req.on('end', () => {
      if (estourou) return
      try {
        resolve(JSON.parse(Buffer.concat(partes).toString('utf8')))
      } catch {
        reject(new Recusa(400, 'JSON inválido.'))
      }
    })
    req.on('error', reject)
  })
}

// Monta o pedido do zero: campos que o app não usa (tools, format, keep_alive,
// options arbitrárias...) não chegam ao Ollama.
function validar(corpo, modelos) {
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) throw new Recusa(400, 'Pedido inválido.')
  if (typeof corpo.model !== 'string' || !modelos.some(m => m.name === corpo.model)) {
    throw new Recusa(400, 'Esse modelo não está instalado neste computador.')
  }
  if (!Array.isArray(corpo.messages) || corpo.messages.length === 0 || corpo.messages.length > MAX_MENSAGENS) {
    throw new Recusa(400, 'Mensagens inválidas.')
  }
  const messages = corpo.messages.map(m => {
    if (!m || !PAPEIS.has(m.role) || typeof m.content !== 'string' || m.content.length > MAX_CONTEUDO) {
      throw new Recusa(400, 'Mensagem inválida ou grande demais.')
    }
    return { role: m.role, content: m.content }
  })
  const temperatura = Number(corpo.options?.temperature)
  return {
    model: corpo.model,
    messages,
    stream: true,
    options: {
      temperature: Number.isFinite(temperatura) ? Math.min(Math.max(temperatura, 0), 1) : 0.2,
      num_ctx: 8192,
    },
  }
}

function responderJson(res, status, dados) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(dados))
}
