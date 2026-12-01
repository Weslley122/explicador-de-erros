// Compara o código original com o corrigido, linha por linha (maior
// subsequência comum). Devolve [{ tipo: 'igual' | 'removida' | 'nova', texto }].
// Espaços no fim da linha e a diferença \r\n / \n não contam como mudança.

const LIMITE = 1500 // linhas por lado; acima disso a tabela fica grande demais

export function diffLinhas(antes, depois) {
  const a = normalizar(antes)
  const b = normalizar(depois)
  if (a.length > LIMITE || b.length > LIMITE) return null

  // tabela[i][j] = tamanho da maior subsequência comum de a[i..] e b[j..]
  const tabela = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      tabela[i][j] = a[i] === b[j] ? tabela[i + 1][j + 1] + 1 : Math.max(tabela[i + 1][j], tabela[i][j + 1])
    }
  }

  const saida = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      saida.push({ tipo: 'igual', texto: b[j] })
      i++
      j++
    } else if (tabela[i + 1][j] >= tabela[i][j + 1]) {
      saida.push({ tipo: 'removida', texto: a[i++] })
    } else {
      saida.push({ tipo: 'nova', texto: b[j++] })
    }
  }
  while (i < a.length) saida.push({ tipo: 'removida', texto: a[i++] })
  while (j < b.length) saida.push({ tipo: 'nova', texto: b[j++] })
  return saida
}

function normalizar(texto) {
  const linhas = texto.replace(/\r/g, '').split('\n').map(l => l.replace(/\s+$/, ''))
  while (linhas.length && !linhas[linhas.length - 1]) linhas.pop()
  return linhas
}
