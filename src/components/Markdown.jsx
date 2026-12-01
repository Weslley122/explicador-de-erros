// Um markdown pequeno e seguro para a resposta da IA: títulos, listas,
// blocos de código, `código` e **negrito**. Gera elementos React (nunca
// innerHTML), então nada que o modelo escreva vira HTML executável.
// Funciona com texto pela metade, enquanto a resposta ainda está chegando.

function inline(texto, chave) {
  const partes = texto.split(/(`[^`]+`|\*\*[^*]+\*\*)/g)
  return partes.map((p, i) => {
    if (p.startsWith('`') && p.endsWith('`') && p.length > 1) return <code key={`${chave}-${i}`}>{p.slice(1, -1)}</code>
    // o negrito pode ter `código` dentro ("**Confira `produtos`:**")
    if (p.startsWith('**') && p.endsWith('**') && p.length > 3) return <strong key={`${chave}-${i}`}>{inline(p.slice(2, -2), `${chave}-${i}`)}</strong>
    return p
  })
}

const MARCADOR = /^\s*(\d+[.)]|[-*•])\s+/

function blocos(md) {
  const linhas = md.replace(/\r/g, '').split('\n')
  const saida = []
  let i = 0
  while (i < linhas.length) {
    const linha = linhas[i]
    const cerca = linha.match(/^\s*```(\w*)/)
    if (cerca) {
      const codigo = []
      i++
      while (i < linhas.length && !/^\s*```/.test(linhas[i])) codigo.push(linhas[i++])
      i++ // pula a cerca de fechamento (ou o fim, se ainda está chegando)
      saida.push({ tipo: 'codigo', linguagem: cerca[1], texto: codigo.join('\n') })
      continue
    }
    const titulo = linha.match(/^(#{1,4})\s+(.*)/)
    if (titulo) {
      saida.push({ tipo: 'titulo', texto: titulo[2] })
      i++
      continue
    }
    if (MARCADOR.test(linha)) {
      const ordenada = /^\s*\d/.test(linha)
      const inicio = ordenada ? parseInt(linha, 10) : undefined
      // cada item: { texto, extras: [{ tipo: 'sub', itens: [] } | { tipo: 'codigo', texto }] }
      const itens = []
      while (i < linhas.length) {
        const atual = linhas[i]
        const recuo = atual.match(/^\s*/)[0].length
        const ultimo = itens[itens.length - 1]
        if (!atual.trim()) {
          // linha em branco: a lista continua se a próxima linha útil for um item ou algo recuado
          let j = i + 1
          while (j < linhas.length && !linhas[j].trim()) j++
          if (j < linhas.length && (MARCADOR.test(linhas[j]) || /^\s{2,}\S/.test(linhas[j]))) { i = j; continue }
          break
        }
        if (/^\s*```/.test(atual)) {
          if (recuo < 2 || !ultimo) break // código sem recuo encerra a lista
          // código recuado pertence ao item: tira o recuo da cerca de cada linha
          const codigo = []
          i++
          while (i < linhas.length && !/^\s*```/.test(linhas[i])) codigo.push(linhas[i++].slice(recuo))
          i++
          ultimo.extras.push({ tipo: 'codigo', texto: codigo.join('\n') })
          continue
        }
        const extra = ultimo?.extras[ultimo.extras.length - 1]
        if (MARCADOR.test(atual)) {
          const texto = atual.replace(MARCADOR, '')
          if (recuo >= 2 && ultimo) {
            if (extra?.tipo === 'sub') extra.itens.push(texto)
            else ultimo.extras.push({ tipo: 'sub', itens: [texto] })
          } else itens.push({ texto, extras: [] })
        } else if (recuo >= 2 && ultimo) {
          // continuação do item (ou do sub-item) anterior
          if (extra?.tipo === 'sub') extra.itens[extra.itens.length - 1] += ' ' + atual.trim()
          else ultimo.texto += ' ' + atual.trim()
        } else break
        i++
      }
      saida.push({ tipo: ordenada ? 'ol' : 'ul', inicio, itens })
      continue
    }
    if (!linha.trim()) {
      i++
      continue
    }
    const paragrafo = [linha]
    i++
    while (i < linhas.length && linhas[i].trim() && !/^(#{1,4}\s|\s*```)/.test(linhas[i]) && !MARCADOR.test(linhas[i])) paragrafo.push(linhas[i++])
    saida.push({ tipo: 'p', texto: paragrafo.join(' ') })
  }
  return saida
}

export default function Markdown({ texto }) {
  return (
    <div className="md">
      {blocos(texto).map((b, i) => {
        if (b.tipo === 'codigo') return <pre key={i}><code>{b.texto}</code></pre>
        if (b.tipo === 'titulo') return <h3 key={i}>{inline(b.texto, i)}</h3>
        if (b.tipo === 'ol' || b.tipo === 'ul') {
          const Lista = b.tipo
          return (
            <Lista key={i} start={b.inicio}>
              {b.itens.map((item, j) => (
                <li key={j}>
                  {inline(item.texto, `${i}-${j}`)}
                  {item.extras.map((x, k) => x.tipo === 'codigo'
                    ? <pre key={k}><code>{x.texto}</code></pre>
                    : <ul key={k}>{x.itens.map((s, n) => <li key={n}>{inline(s, `${i}-${j}-${k}-${n}`)}</li>)}</ul>)}
                </li>
              ))}
            </Lista>
          )
        }
        return <p key={i}>{inline(b.texto, i)}</p>
      })}
    </div>
  )
}
