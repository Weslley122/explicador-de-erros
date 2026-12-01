import { useMemo, useState } from 'react'
import { errorBase } from '../data/errorBase.js'
import { preencher } from '../lib/matcher.js'

const linguagens = [...new Set(errorBase.map(e => e.linguagem))]

const primeiraFrase = texto => texto.replace(/`/g, '').split(/(?<=\.)\s/)[0]

const semAcento =s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function Base() {
  const [busca, setBusca] = useState('')
  const [linguagem, setLinguagem] = useState('')
  const [aberto, setAberto] = useState(null)

  const filtrados = useMemo(() => {
    const termo = semAcento(busca.trim())
    return errorBase.filter(e =>
      (!linguagem || e.linguagem === linguagem) &&
      (!termo || semAcento(`${e.titulo} ${e.causa} ${e.padroes.map(p => p.source).join(' ')}`).includes(termo)))
  }, [busca, linguagem])

  const grupos = linguagens
    .map(l => [l, filtrados.filter(e => e.linguagem === l)])
    .filter(([, itens]) => itens.length)

  return (
    <>
      <div className="title-row">
        <div>
          <h1>Base de erros</h1>
          <p className="sub"><span className="num">{errorBase.length}</span> erros em <span className="num">{linguagens.length}</span> tecnologias.</p>
        </div>
      </div>

      <div className="filters">
        <label className="sr-only" htmlFor="busca-base">Buscar na base</label>
        <input id="busca-base" className="input busca" type="search" maxLength={100} placeholder="Buscar: null, CORS, porta, hook…" value={busca} onChange={e => setBusca(e.target.value)} />
        <label className="sr-only" htmlFor="filtro-linguagem">Tecnologia</label>
        <select id="filtro-linguagem" className="input" value={linguagem} onChange={e => setLinguagem(e.target.value)}>
          <option value="">Todas as tecnologias</option>
          {linguagens.map(l => <option key={l} value={l}>{l}</option>)}
        </select>
        <span className="spacer" />
        <span className="stamp num">{filtrados.length} de {errorBase.length}</span>
      </div>

      <section className="panel" aria-label="Erros da base">
        {grupos.length === 0 && <p className="empty">Nenhum erro da base bate com “{busca}”. A IA local consegue explicar mesmo assim.</p>}
        {grupos.map(([nome, itens]) => (
          <div key={nome} className="grupo-base">
            <h2 className="grupo-titulo">{nome} <span className="meta num">{itens.length}</span></h2>
            <ul className="rows">
              {itens.map(e => {
                const estaAberto = aberto === e.id
                return (
                  <li key={e.id} className="item-base">
                    <button type="button" className="row cabeca-item" aria-expanded={estaAberto} onClick={() => setAberto(estaAberto ? null : e.id)}>
                      <span className="titulos-item">
                        <span className="titulo-item">{e.titulo}</span>
                        {!estaAberto && <span className="resumo-item">{primeiraFrase(preencher(e.causa))}</span>}
                      </span>
                      <span className="chevron" aria-hidden="true" />
                    </button>
                    {estaAberto && (
                      <div className="corpo-item">
                        <p>{preencher(e.causa)}</p>
                        <ol>
                          {e.debugar.map((p, i) => <li key={i}>{preencher(p)}</li>)}
                        </ol>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </section>
    </>
  )
}
