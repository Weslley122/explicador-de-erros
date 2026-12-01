// Conversa com o Ollama rodando na sua máquina.
// Em desenvolvimento o Vite repassa /ollama para http://localhost:11434
// (veja vite.config.js), então o navegador não esbarra em CORS.

const BASE = '/ollama'

// Modelos que explicam código bem, em ordem de preferência.
const PREFERIDOS = ['qwen2.5-coder', 'qwen3', 'deepseek-coder', 'codellama', 'llama3', 'gemma', 'mistral', 'phi']

export async function verificarOllama(signal) {
  try {
    const res = await fetch(`${BASE}/api/tags`, { signal })
    if (!res.ok) return { online: false, modelos: [] }
    const { models = [] } = await res.json()
    const modelos = models.map(m => ({ nome: m.name, tamanhoGb: m.size / 1e9 }))
    return { online: true, modelos }
  } catch {
    return { online: false, modelos: [] }
  }
}

export function escolherModelo(modelos, salvo) {
  if (salvo && modelos.some(m => m.nome === salvo)) return salvo
  for (const pref of PREFERIDOS) {
    const achado = modelos.find(m => m.nome.startsWith(pref))
    if (achado) return achado.nome
  }
  return modelos[0]?.nome ?? null
}

export const INSTRUCOES_DA_IA = `Você é um engenheiro de software sênior e um professor paciente.
Alguém está aprendendo a programar e colou uma mensagem de erro.
Responda em português do Brasil, com tom calmo e objetivo, como um colega experiente.

Use exatamente estas seções, com títulos markdown de nível 2:
## O que aconteceu
Explique a causa provável em linguagem simples, citando o trecho do erro que prova isso.
## Como debugar
Passos numerados e concretos para confirmar a causa (o que logar, onde pôr breakpoint, o que conferir).
## Como corrigir
A correção mais provável, com um exemplo de código curto em bloco \`\`\`.
## Para não acontecer de novo
Uma ou duas dicas.

Seja direto, sem enrolação. Não termine com frases motivacionais, de despedida ou oferecendo mais ajuda: a última seção é o fim. Não invente nomes de arquivos que não estão no erro.

Sobre o código da pessoa:
- Se ela colou o código, baseie TODA a explicação nele: aponte a linha exata que falha, use os nomes reais de variáveis e funções, e mostre a correção como uma versão editada desse mesmo trecho, no mesmo estilo (por exemplo, não troque hooks por classe).
- Se ela não colou o código, NÃO invente como ele é. Explique de forma geral e, no fim de "Como debugar", peça para ela colar o trecho em volta da linha que falhou.`

export const INSTRUCOES_RESOLVER = `Você é um engenheiro de software sênior. A pessoa já seguiu os passos de debug e mesmo assim não conseguiu resolver o erro. Agora é a sua vez: resolva por ela.
Responda em português do Brasil, com tom calmo e encorajador, sem enrolação. Fale direto com a pessoa, usando "você". Nada de frases motivacionais ou de despedida.

Use exatamente estas seções, nesta ordem, com títulos markdown de nível 2:
## O problema
Uma ou duas frases com a causa exata, apontando a linha do código dela que falha.
## O que mudou
Lista curta: cada alteração que você fez e por que ela resolve.
## Como confirmar
O que rodar ou testar para ver que resolveu.
## Código corrigido
UM único bloco \`\`\` com o código COMPLETO que ela colou, já corrigido, pronto para substituir o original.

Regras para o código corrigido:
- Mude só o necessário. Mantenha nomes, estilo, comentários, imports e a ordem do que não precisa mudar.
- Não troque o paradigma (por exemplo, hooks por classe) nem a biblioteca.
- Não escreva nada depois do bloco de código.
- Se a correção também exigir mexer em outro arquivo que ela não colou, explique em "O que mudou" e mostre esse trecho lá.`

// O que as duas conversas (explicar e resolver) mandam sobre o erro.
function partesDoErro(analise) {
  const contexto = []
  if (analise.linguagem) contexto.push(`Tecnologia provável: ${analise.linguagem}.`)
  if (analise.principal) {
    contexto.push(
      `A base local de erros reconheceu este erro como "${analise.principal.titulo}".`,
      `Causa segundo a base: ${analise.principal.causa}`,
    )
  }
  const local = analise.local.principal
  if (local) contexto.push(`Primeira linha do código do usuário na stack trace: ${local.arquivo}:${local.linha}${local.funcao ? ` (em ${local.funcao})` : ''}.`)

  // erro + código precisam caber juntos no contexto do modelo (num_ctx 8192)
  const partes = []
  if (contexto.length) partes.push(`Contexto:\n${contexto.join('\n')}`)
  partes.push(`Mensagem de erro:\n\`\`\`\n${analise.texto.slice(0, 8000)}\n\`\`\``)
  partes.push(
    analise.codigo
      ? `Código da pessoa${local ? ` (perto de ${local.arquivo.split(/[\\/]/).pop()}:${local.linha})` : ''}:\n\`\`\`\n${analise.codigo.slice(0, 8000)}\n\`\`\``
      : 'A pessoa não colou o código.',
  )
  return partes
}

export function montarMensagens(analise) {
  return [
    { role: 'system', content: INSTRUCOES_DA_IA },
    { role: 'user', content: partesDoErro(analise).join('\n\n') },
  ]
}

// tentativa: { passosFeitos: string[], relato: string }
export function montarMensagensResolver(analise, { passosFeitos = [], relato = '' } = {}) {
  const partes = partesDoErro(analise)
  partes.push(
    passosFeitos.length
      ? `Passos de debug que ela já fez, sem resolver:\n${passosFeitos.map(p => `- ${p}`).join('\n')}`
      : 'Ela tentou debugar, mas não resolveu.',
  )
  if (relato.trim()) partes.push(`O que ela conta que tentou ou percebeu:\n${relato.trim().slice(0, 2000)}`)
  partes.push('Resolva o erro e devolva o código corrigido completo.')
  return [
    { role: 'system', content: INSTRUCOES_RESOLVER },
    { role: 'user', content: partes.join('\n\n') },
  ]
}

// Explica o erro; entrega o texto aos pedaços, conforme o modelo gera.
export function explicarComIA({ modelo, analise, onTexto, signal }) {
  return conversar({ modelo, mensagens: montarMensagens(analise), onTexto, signal })
}

// Resolve o erro: devolve a explicação curta e o código corrigido completo.
export function resolverComIA({ modelo, analise, tentativa, onTexto, signal }) {
  return conversar({ modelo, mensagens: montarMensagensResolver(analise, tentativa), onTexto, signal, temperatura: 0.1 })
}

// Modelos pequenos insistem em fechar com "Lembre-se...", "Espero ter ajudado".
// Se o último parágrafo (fora de código) for só isso, ele não aparece.
const FECHO = /^(?:lembre-se|lembre que|espero (?:ter|que)|se (?:você )?(?:ainda )?(?:tiver|estiver|precisar)|continue (?:praticando|aprendendo)|não desista|boa sorte|bons estudos|qualquer dúvida|fique à vontade|sinta-se à vontade)/i

export function semFechoMotivacional(texto) {
  const corte = texto.trimEnd().lastIndexOf('\n\n')
  if (corte < 0) return texto
  const ultimo = texto.slice(corte).trim()
  if (ultimo.includes('```') || /^#|^\s*(?:\d+[.)]|[-*])\s/.test(ultimo)) return texto
  return FECHO.test(ultimo) ? texto.slice(0, corte) : texto
}

// Separa a resposta do "resolver" em texto e código corrigido (o bloco depois
// de "## Código corrigido"). Funciona com a resposta ainda chegando.
export function separarResolucao(texto) {
  const m = texto.match(/^#{1,4}\s*C[óo]digo corrigido.*$/im)
  if (!m) return { explicacao: texto, codigo: null, completo: false }
  const explicacao = texto.slice(0, m.index).trim()
  const resto = texto.slice(m.index + m[0].length)
  const abre = resto.match(/```[^\n]*\n/)
  if (!abre) return { explicacao, codigo: '', completo: false }
  const corpo = resto.slice(abre.index + abre[0].length)
  const fecha = corpo.search(/\n?```/)
  return fecha < 0
    ? { explicacao, codigo: corpo, completo: false }
    : { explicacao, codigo: corpo.slice(0, fecha), completo: true }
}

async function conversar({ modelo, mensagens, onTexto, signal, temperatura = 0.2 }) {
  const res = await fetch(`${BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: modelo,
      messages: mensagens,
      stream: true,
      options: { temperature: temperatura, num_ctx: 8192 },
    }),
    signal,
  })
  if (!res.ok) {
    // a ponte (ollama-seguro.js) e o Ollama respondem { error: '...' }
    const corpo = await res.text().catch(() => '')
    let mensagem = ''
    try {
      mensagem = JSON.parse(corpo).error ?? ''
    } catch {
      mensagem = corpo.slice(0, 200)
    }
    throw new Error(mensagem || `O Ollama respondeu ${res.status}.`)
  }

  const leitor = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let texto = ''
  for (;;) {
    const { done, value } = await leitor.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const linhas = buffer.split('\n')
    buffer = linhas.pop()
    for (const linha of linhas) {
      if (!linha.trim()) continue
      const parte = JSON.parse(linha)
      if (parte.error) throw new Error(parte.error)
      if (parte.message?.content) {
        texto += parte.message.content
        onTexto(texto)
      }
    }
  }
  return texto
}
