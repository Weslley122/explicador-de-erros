import { useState } from 'react'
import { lerHistorico, limparHistorico, quandoRelativo } from '../lib/historico.js'

function primeiraLinhaUtil(texto) {
  const linhas = texto.split('\n').map(l => l.trim()).filter(Boolean)
  return linhas.find(l => /error|exception|failed|traceback|warning/i.test(l)) ?? linhas[0] ?? ''
}

export default function Historico({ onAbrir }) {
  const [itens, setItens] = useState(lerHistorico)

  return (
    <>
      <div className="title-row">
        <div>
          <h1>Histórico</h1>
          <p className="sub">
            {itens.length
              ? <><span className="num">{itens.length}</span> {itens.length === 1 ? 'erro explicado' : 'erros explicados'}, salvos só neste navegador.</>
              : 'Os erros que você explicar aparecem aqui, salvos só neste navegador.'}
          </p>
        </div>
        {itens.length > 0 && (
          <button type="button" className="btn" onClick={() => {
            if (window.confirm(`Apagar os ${itens.length} erros do histórico?`)) setItens(limparHistorico())
          }}>Limpar histórico</button>
        )}
      </div>

      <section className="panel" aria-label="Erros explicados">
        {itens.length === 0 ? (
          <p className="empty">Nada por aqui ainda. Cada erro que você explicar fica guardado para voltar depois.</p>
        ) : (
          <div className="table-wrap">
            <table className="tabela-historico">
              <thead>
                <tr>
                  <th scope="col">Erro</th>
                  <th scope="col">Diagnóstico</th>
                  <th scope="col">Onde</th>
                  <th scope="col" className="n">Quando</th>
                </tr>
              </thead>
              <tbody>
                {itens.map(item => (
                  <tr key={item.id}>
                    <td>
                      <button type="button" className="link-linha" onClick={() => onAbrir({ texto: item.texto, codigo: item.codigo ?? '' })}>
                        <span className="truncate mono-trecho">{primeiraLinhaUtil(item.texto)}</span>
                      </button>
                    </td>
                    <td>
                      {item.titulo ?? <span className="cinza">Não estava na base</span>}
                      {item.linguagem && <span className="sub">{item.linguagem}</span>}
                    </td>
                    <td>{item.arquivo ? <code>{item.arquivo.split(/[\\/]/).pop()}</code> : <span className="cinza" aria-label="sem arquivo">—</span>}</td>
                    <td className="n cinza">{quandoRelativo(item.quando)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
