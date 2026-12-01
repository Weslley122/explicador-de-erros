// O erro colado, devolvido com as pistas marcadas:
//  - o trecho que a base reconheceu (a causa) fica sublinhado;
//  - a linha que aponta para o SEU código acende;
//  - linhas de bibliotecas e do runtime ficam apagadas, porque raramente é lá.

const ruido = /node_modules|node:internal|\bat (?:java|javax|jdk|sun)\.|\bat org\.(?:springframework|hibernate|apache)\.|site-packages|<frozen /

export default function ErroAnotado({ texto, causa, local }) {
  const marcas = []
  if (causa) marcas.push({ ...causa, tipo: 'causa' })
  if (local) {
    const fim = local.indice + local.bruto.length
    const sobrepoe = causa && local.indice < causa.fim && fim > causa.inicio
    if (!sobrepoe) marcas.push({ inicio: local.indice, fim, tipo: 'seu' })
  }
  marcas.sort((a, b) => a.inicio - b.inicio)

  const brutas = texto.split('\n')
  // posição de início de cada linha dentro do texto inteiro
  const inicios = brutas.reduce((acc, linha, n) => {
    acc.push(n === 0 ? 0 : acc[n - 1] + brutas[n - 1].length + 1)
    return acc
  }, [])

  const linhas = brutas.map((linha, n) => {
    const inicioLinha = inicios[n]
    const fimLinha = inicioLinha + linha.length

    const pedacos = []
    let cursor = inicioLinha
    for (const m of marcas) {
      if (m.fim <= inicioLinha || m.inicio >= fimLinha) continue
      const a = Math.max(m.inicio, inicioLinha)
      const b = Math.min(m.fim, fimLinha)
      if (a > cursor) pedacos.push(texto.slice(cursor, a))
      pedacos.push(<mark key={`${n}-${a}`} className={`pista-${m.tipo}`}>{texto.slice(a, b)}</mark>)
      cursor = b
    }
    if (cursor < fimLinha) pedacos.push(texto.slice(cursor, fimLinha))

    const temSeu = local && local.indice >= inicioLinha && local.indice < fimLinha
    const classe = temSeu ? 'linha linha-sua' : ruido.test(linha) ? 'linha linha-ruido' : 'linha'
    return (
      <span key={n} className={classe}>
        {pedacos.length ? pedacos : ' '}
        {'\n'}
      </span>
    )
  })

  return (
    <pre className="erro-anotado" aria-label="Mensagem de erro com as pistas destacadas">
      <code>{linhas}</code>
    </pre>
  )
}
