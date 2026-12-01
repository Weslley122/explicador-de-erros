import { errorBase } from '../data/errorBase.js'

// Troca {nome} e {nome|padrão} pelos grupos capturados na regex.
export function preencher(texto, grupos = {}) {
  return texto.replace(/\{(\w+)(?:\|([^}]*))?\}/g, (_, nome, padrao) => {
    const valor = grupos[nome]
    if (valor != null && valor !== '') return valor.trim()
    return padrao ?? nome
  })
}

// Procura na base todas as entradas que reconhecem o texto colado.
// Cada resultado traz a entrada já preenchida e o trecho exato que bateu,
// para a interface poder destacar esse trecho no erro original.
export function identificar(texto) {
  const resultados = []
  for (const entrada of errorBase) {
    for (const padrao of entrada.padroes) {
      const m = padrao.exec(texto)
      if (!m) continue
      const grupos = m.groups ?? {}
      resultados.push({
        entrada,
        grupos,
        trecho: { inicio: m.index, fim: m.index + m[0].length },
        // um padrão com grupos capturados é mais específico
        peso: m[0].length + Object.values(grupos).filter(Boolean).length * 20,
        titulo: entrada.titulo,
        linguagem: entrada.linguagem,
        causa: preencher(entrada.causa, grupos),
        debugar: entrada.debugar.map(p => preencher(p, grupos)),
        correcao: entrada.correcao && {
          descricao: preencher(entrada.correcao.descricao, grupos),
          codigo: entrada.correcao.codigo && preencher(entrada.correcao.codigo, grupos),
        },
        docs: entrada.docs,
      })
      break // um padrão por entrada basta
    }
  }
  // erros específicos antes dos genéricos ("Uncaught (in promise)" é só o invólucro);
  // entre eles, o que aparece primeiro no texto costuma ser a causa
  return resultados.sort((a, b) =>
    (a.entrada.generico ? 1 : 0) - (b.entrada.generico ? 1 : 0) ||
    a.trecho.inicio - b.trecho.inicio ||
    b.peso - a.peso)
}

// Palpite de linguagem/tecnologia quando a base não reconhece o erro.
export function detectarLinguagem(texto) {
  const testes = [
    ['Spring Boot', /org\.springframework|SpringApplication|Whitelabel/],
    ['Java', /Exception in thread|\bat [\w$.]+\([\w$]+\.java:\d+\)|java\.lang\.|\.java:\d+/],
    ['Python', /Traceback \(most recent call last\)|File ".+\.py", line \d+/],
    ['React', /react-dom|React|\buse[A-Z]\w+\b.*hook|jsx/i],
    ['Node.js', /node:internal|node_modules|npm ERR!|\bERR_[A-Z_]+/],
    ['TypeScript', /\bTS\d{4}\b|\.tsx?:\d+/],
    ['JavaScript', /TypeError|ReferenceError|SyntaxError|\.m?jsx?:\d+/],
    ['SQL', /\bSQL\b|SQLSTATE|ORA-\d+|relation ".+"/i],
    ['Git', /^fatal: |^error: failed to push|git /m],
    ['C#', /\bat [\w.]+\(.*\) in .+\.cs:line \d+|System\.\w+Exception/],
  ]
  for (const [nome, re] of testes) if (re.test(texto)) return nome
  return null
}

// Trechos de código que não são seus: bibliotecas, runtime, framework.
const naoEhSeu = [
  /node_modules/, /node:internal/, /^internal\//, /webpack|vite\/dist|chunk-/,
  /^(?:java|javax|jdk|sun|com\.sun)\./, /^org\.(?:springframework|hibernate|apache)\./,
  /site-packages|dist-packages|[\\/]lib[\\/]python\d/, /<frozen /,
]
const deTerceiros = (s) => naoEhSeu.some(re => re.test(s))

// Encontra na stack trace a primeira linha que aponta para o seu código.
export function ondeOlhar(texto) {
  const candidatos = []

  // Java:  at com.loja.service.PedidoService.calcular(PedidoService.java:42)
  for (const m of texto.matchAll(/at ([\w$.<>]+)\(([\w$]+\.(?:java|kt)):(\d+)\)/g)) {
    candidatos.push({ arquivo: m[2], linha: +m[3], funcao: m[1].split('.').slice(-2).join('.'), alvo: m[1], indice: m.index, bruto: m[0] })
  }
  // Python:  File "app/views.py", line 18, in listar
  const py = [...texto.matchAll(/File "([^"]+)", line (\d+)(?:, in (\S+))?/g)]
  // no Python a linha mais relevante é a última (mais perto do erro)
  for (const m of py.reverse()) {
    candidatos.push({ arquivo: m[1], linha: +m[2], funcao: m[3], alvo: m[1], indice: m.index, bruto: m[0] })
  }
  // JS:  at Lista (http://localhost:5173/src/Lista.jsx:12:5)  |  at /app/server.js:8:3
  for (const m of texto.matchAll(/at (?:(.+?) \()?((?:[a-z]+:\/\/[^/\s]+)?[^\s()]+?\.(?:m?jsx?|tsx?|vue|svelte)):(\d+):(\d+)\)?/g)) {
    const arquivo = m[2].replace(/^[a-z]+:\/\/[^/]+/, '').replace(/\?.*$/, '')
    candidatos.push({ arquivo, linha: +m[3], coluna: +m[4], funcao: m[1]?.replace(/^async /, ''), alvo: m[2], indice: m.index, bruto: m[0] })
  }
  // Compiladores e bundlers:  src/App.jsx:12:5  |  /src/App.jsx (12:5)
  if (!candidatos.length) {
    for (const m of texto.matchAll(/([\w./\\-]+\.(?:m?jsx?|tsx?|java|py|cs|go|rb|php|vue))[:(](\d+)(?:[:,](\d+))?/g)) {
      candidatos.push({ arquivo: m[1], linha: +m[2], coluna: m[3] ? +m[3] : undefined, alvo: m[1], indice: m.index, bruto: m[0] })
    }
  }

  const seus = candidatos.filter(c => !deTerceiros(c.alvo))
  const escolhido = seus.find(c => !/^\(?anonymous\)?$/.test(c.funcao ?? '')) ?? seus[0] ?? null
  return {
    principal: escolhido,
    totalLinhas: candidatos.length,
    seus: seus.length,
  }
}

// Algumas regras da base são quadráticas no pior caso: com 20 mil caracteres
// a análise leva ~200 ms; com 200 mil, travaria a aba. Erro real cabe aqui.
export const LIMITE_TEXTO = 20_000

export function analisar(texto) {
  const limpo = texto.trim().slice(0, LIMITE_TEXTO)
  const encontrados = identificar(limpo)
  return {
    texto: limpo,
    encontrados,
    principal: encontrados[0] ?? null,
    linguagem: encontrados[0]?.linguagem ?? detectarLinguagem(limpo),
    local: ondeOlhar(limpo),
  }
}

export function resumoDaBase() {
  const porLinguagem = new Map()
  for (const e of errorBase) porLinguagem.set(e.linguagem, (porLinguagem.get(e.linguagem) ?? 0) + 1)
  return { total: errorBase.length, porLinguagem: [...porLinguagem] }
}
