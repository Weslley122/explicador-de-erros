import { useEffect, useMemo, useRef, useState } from 'react'
import { analisar, LIMITE_TEXTO, ondeOlhar, resumoDaBase } from '../lib/matcher.js'

const LIMITE_CODIGO = 12_000
const LIMITE_RELATO = 2_000
import { explicarComIA, resolverComIA, semFechoMotivacional, separarResolucao } from '../lib/ollama.js'
import { diffLinhas } from '../lib/diff.js'
import { salvarNoHistorico } from '../lib/historico.js'
import { exemplos } from '../data/exemplos.js'
import ErroAnotado from '../components/ErroAnotado.jsx'
import Markdown from '../components/Markdown.jsx'
import { IconeCheck, IconeCodigo, IconeCopiar } from '../components/Icones.jsx'

// Passos que servem para qualquer erro, quando a base ainda não conhece o seu.
const PASSOS_GERAIS = [
  'Leia a última linha do erro (ou a primeira, no Java): ali está o tipo e a mensagem.',
  'Ache na stack trace a primeira linha que aponta para um arquivo seu e abra nessa linha.',
  'Reproduza o erro de propósito e anote exatamente o que você fez.',
  'Logue (ou inspecione com breakpoint) os valores usados naquela linha logo antes de falhar.',
  'Pesquise a mensagem exata entre aspas, sem os nomes dos seus arquivos.',
]

export default function Explicar({ ia, pedido, onPedidoAtendido, onVerIA }) {
  const [texto, setTexto] = useState('')
  const [codigo, setCodigo] = useState('')
  const [mostrarCodigo, setMostrarCodigo] = useState(false)
  const [analise, setAnalise] = useState(null)
  const [feitos, setFeitos] = useState(() => new Set())
  const [respostaIA, setRespostaIA] = useState({ estado: 'parado', texto: '', erro: null })
  const [copiado, setCopiado] = useState(false)
  // "Não consegui resolver": a IA devolve o código corrigido
  const [resolucao, setResolucao] = useState(RESOLUCAO_VAZIA)
  const [relato, setRelato] = useState('')
  const controleResolver = useRef(null)
  const painelResolver = useRef(null)
  const controle = useRef(null)
  const campo = useRef(null)
  const campoCodigo = useRef(null)
  const base = resumoDaBase()

  // enquanto a pessoa cola o erro, já descobrimos qual trecho de código pedir
  const linhaAlvo = useMemo(() => (texto.trim() ? ondeOlhar(texto.slice(0, LIMITE_TEXTO)).principal : null), [texto])

  function pararIA() {
    controle.current?.abort()
    controle.current = null
  }

  // "Pedir explicação" e "Gerar de novo" usam o código que está no campo agora,
  // mesmo que a pessoa tenha colado depois de clicar em Explicar
  async function pedirIA(alvo = analise && { ...analise, codigo: codigo.trim() || null }) {
    if (!alvo || !ia.modelo) return
    pararIA()
    const ac = new AbortController()
    controle.current = ac
    setRespostaIA({ estado: 'gerando', texto: '', erro: null })
    try {
      await explicarComIA({
        modelo: ia.modelo,
        analise: alvo,
        signal: ac.signal,
        onTexto: t => setRespostaIA({ estado: 'gerando', texto: t, erro: null }),
      })
      setRespostaIA(r => ({ ...r, estado: 'pronto' }))
    } catch (e) {
      if (e.name === 'AbortError') setRespostaIA(r => ({ ...r, estado: r.texto ? 'interrompido' : 'parado' }))
      else setRespostaIA(r => ({ ...r, estado: 'erro', erro: e.message }))
    } finally {
      if (controle.current === ac) controle.current = null
    }
  }

  function pararResolver() {
    controleResolver.current?.abort()
    controleResolver.current = null
  }

  function abrirResolver() {
    setResolucao(r => ({ ...r, aberto: true }))
    requestAnimationFrame(() => painelResolver.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  function abrirCampoCodigo() {
    setMostrarCodigo(true)
    requestAnimationFrame(() => {
      campoCodigo.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      campoCodigo.current?.focus({ preventScroll: true })
    })
  }

  async function resolver() {
    const original = codigo.trim()
    if (!analise || !ia.modelo || !original || controleResolver.current) return
    pararResolver()
    const ac = new AbortController()
    controleResolver.current = ac
    setResolucao({ aberto: true, estado: 'gerando', texto: '', erro: null, original })
    try {
      await resolverComIA({
        modelo: ia.modelo,
        analise: { ...analise, codigo: original },
        tentativa: { passosFeitos: passos.filter((_, i) => feitos.has(i)), relato },
        signal: ac.signal,
        onTexto: t => setResolucao(r => ({ ...r, texto: t })),
      })
      setResolucao(r => ({ ...r, estado: 'pronto' }))
    } catch (e) {
      if (e.name === 'AbortError') setResolucao(r => ({ ...r, estado: r.texto ? 'interrompido' : 'parado' }))
      else setResolucao(r => ({ ...r, estado: 'erro', erro: e.message }))
    } finally {
      if (controleResolver.current === ac) controleResolver.current = null
    }
  }

  function explicar(valor = texto, cod = codigo) {
    if (!valor.trim()) {
      campo.current?.focus()
      return
    }
    pararIA()
    pararResolver()
    setResolucao(RESOLUCAO_VAZIA)
    setRelato('')
    const nova = { ...analisar(valor), codigo: cod.trim().slice(0, LIMITE_CODIGO) || null }
    setAnalise(nova)
    setFeitos(new Set())
    setCopiado(false)
    setRespostaIA({ estado: 'parado', texto: '', erro: null })
    salvarNoHistorico(nova)
  }

  // A base não conhece o erro, ou a pessoa colou o código? A IA local assume
  // sozinha, uma vez por erro, assim que estiver pronta (mesmo que o Ollama
  // seja detectado depois). Com o código em mãos, só ela explica o caso exato.
  const autoPedido = useRef(null)
  useEffect(() => {
    if (!analise || (analise.principal && !analise.codigo) || !ia.online || !ia.modelo) return
    if (autoPedido.current === analise) return
    autoPedido.current = analise
    pedirIA(analise)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analise, ia.online, ia.modelo])

  function explicarComAtalho(e) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      explicar()
    }
  }

  function usarExemplo(ex) {
    const cod = ex.codigo ?? ''
    setTexto(ex.texto)
    setCodigo(cod)
    setMostrarCodigo(!!cod)
    explicar(ex.texto, cod)
  }

  function limpar() {
    pararIA()
    pararResolver()
    setResolucao(RESOLUCAO_VAZIA)
    setRelato('')
    setTexto('')
    setCodigo('')
    setMostrarCodigo(false)
    setAnalise(null)
    setRespostaIA({ estado: 'parado', texto: '', erro: null })
    campo.current?.focus()
  }

  // um erro aberto a partir do histórico chega por aqui
  useEffect(() => {
    if (!pedido) return
    setTexto(pedido.texto)
    setCodigo(pedido.codigo)
    setMostrarCodigo(!!pedido.codigo)
    explicar(pedido.texto, pedido.codigo)
    onPedidoAtendido()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedido])

  // link de demonstração: ?exemplo=1 abre já com o primeiro exemplo explicado
  useEffect(() => {
    const n = Number(new URLSearchParams(window.location.search).get('exemplo'))
    const ex = exemplos[n - 1]
    if (ex) usarExemplo(ex)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => () => {
    pararIA()
    pararResolver()
  }, [])

  function alternarPasso(i) {
    setFeitos(f => {
      const n = new Set(f)
      if (n.has(i)) n.delete(i)
      else n.add(i)
      return n
    })
  }

  async function copiarCorrecao(codigo) {
    try {
      await navigator.clipboard.writeText(codigo)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 1800)
    } catch {
      setCopiado(false)
    }
  }

  const p = analise?.principal
  const local = analise?.local.principal
  const passos = p ? p.debugar : PASSOS_GERAIS
  const totalFeitos = [...feitos].filter(i => i < passos.length).length
  const tudoFeito = analise && totalFeitos === passos.length

  return (
    <>
      <div className="title-row">
        <div>
          <h1>Explicar erro</h1>
          <p className="sub">
            {!analise && 'Cole o erro inteiro, com a stack trace. Cada linha é uma pista.'}
            {analise && p && <>Esse erro é conhecido: <strong>{p.titulo}</strong>{local ? <> · comece por <code title={local.arquivo}>{local.arquivo.split(/[\\/]/).pop()}:{local.linha}</code></> : null}</>}
            {analise && !p && <>Esse ainda não está na base{analise.linguagem ? ` (parece ${analise.linguagem})` : ''}. {respostaIA.estado === 'gerando' ? 'A IA local está analisando.'
              : respostaIA.estado === 'pronto' ? 'A IA local explicou o caso ao lado.'
              : ia.online && ia.modelo ? 'A IA local pode explicar o caso ao lado.'
              : 'Ligue a IA local para uma análise completa.'}</>}
          </p>
        </div>
      </div>

      <section className="panel entrada" aria-labelledby="rotulo-erro">
        <label id="rotulo-erro" htmlFor="campo-erro" className="rotulo">Mensagem de erro</label>
        <textarea
          id="campo-erro"
          maxLength={LIMITE_TEXTO}
          ref={campo}
          className="campo-erro"
          value={texto}
          onChange={e => setTexto(e.target.value)}
          onKeyDown={explicarComAtalho}
          placeholder={"TypeError: Cannot read properties of undefined (reading 'map')\n    at ListaProdutos (src/components/ListaProdutos.jsx:14:22)"}
          spellCheck="false"
          rows={analise ? 4 : 8}
        />

        {mostrarCodigo ? (
          <div className="bloco-codigo">
            <div className="rotulo-linha">
              <label htmlFor="campo-codigo" className="rotulo">Seu código <span className="opcional">opcional</span></label>
              <button type="button" className="btn ghost compacto" onClick={() => { setCodigo(''); setMostrarCodigo(false) }}>Remover</button>
            </div>
            <p id="dica-codigo" className="dica">
              {linhaAlvo
                ? <>Cole o trecho de <code>{linhaAlvo.arquivo.split(/[\\/]/).pop()}</code> em volta da linha {linhaAlvo.linha}. A função inteira costuma bastar.</>
                : 'Cole o trecho onde o erro acontece. A função inteira costuma bastar.'}
              {' '}Com ele, a IA local aponta a linha exata em vez de supor.
            </p>
            <textarea
              id="campo-codigo"
              maxLength={LIMITE_CODIGO}
              ref={campoCodigo}
              className="campo-erro campo-codigo"
              aria-describedby="dica-codigo"
              value={codigo}
              onChange={e => setCodigo(e.target.value)}
              onKeyDown={explicarComAtalho}
              placeholder={'function ListaProdutos() {\n  const [produtos, setProdutos] = useState()\n  ...'}
              spellCheck="false"
              rows={7}
            />
          </div>
        ) : (
          <button
            type="button"
            className="adicionar-codigo"
            onClick={() => {
              setMostrarCodigo(true)
              requestAnimationFrame(() => campoCodigo.current?.focus())
            }}
          >
            <IconeCodigo />
            <span className="adicionar-rotulo">Colar o código{linhaAlvo ? <> de <code>{linhaAlvo.arquivo.split(/[\\/]/).pop()}</code></> : ''}</span>
            <span className="opcional">opcional · a IA explica o seu caso exato</span>
          </button>
        )}

        <div className="acoes">
          <button type="button" className="btn primary" onClick={() => explicar()}>Explicar</button>
          <span className="atalho">Ctrl + Enter</span>
          {(texto || analise) && <button type="button" className="btn ghost" onClick={limpar}>Limpar</button>}
          <span className="spacer" />
          <label className="sr-only" htmlFor="exemplo">Usar um exemplo</label>
          <select
            id="exemplo"
            className="input select-exemplo"
            value=""
            onChange={e => {
              const ex = exemplos[+e.target.value]
              if (ex) usarExemplo(ex)
            }}
          >
            <option value="" disabled>Usar um exemplo</option>
            {exemplos.map((ex, i) => <option key={ex.nome} value={i}>{ex.nome}</option>)}
          </select>
        </div>
      </section>

      {!analise && (
        <div className="grid top inicio">
          <section className="panel col-7" aria-labelledby="t-exemplos">
            <header><h2 id="t-exemplos">Experimente com um erro de exemplo</h2></header>
            <ul className="rows exemplos">
              {exemplos.map(ex => (
                <li key={ex.nome} className="row">
                  <button type="button" className="exemplo" onClick={() => usarExemplo(ex)}>
                    <span className="exemplo-nome">{ex.nome}</span>
                    <span className="exemplo-trecho">{linhaDoErro(ex.texto)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section className="panel col-5" aria-labelledby="t-base">
            <header>
              <h2 id="t-base">O que a base já conhece</h2>
              <span className="meta num">{base.total} erros</span>
            </header>
            <ul className="rows conhecidos">
              {base.porLinguagem.map(([nome, qtd]) => (
                <li key={nome} className="row">
                  <span>{nome}</span>
                  <span className="num">{qtd}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {analise && (
        <div className="grid top resultado">
          <div className="col-7 pilha">
            <section className="panel bloco-causa" aria-labelledby="t-causa">
              <header>
                <h2 id="t-causa">{p ? p.titulo : 'Erro novo para a base'}</h2>
                {analise.linguagem && <span className="meta">{analise.linguagem}</span>}
              </header>
              <p className="causa">{p ? <TextoComCodigo texto={p.causa} /> : 'A base local ainda não tem esse erro. Os passos abaixo funcionam para qualquer erro, e a IA local pode dar a explicação específica.'}</p>
            </section>

            <section className="panel bloco-passos" aria-labelledby="t-passos">
              <header>
                <h2 id="t-passos">Como debugar</h2>
                <span className={`meta num${tudoFeito ? ' feito' : ''}`}>{totalFeitos} de {passos.length} feitos</span>
              </header>
              <div className="progresso" aria-hidden="true"><span style={{ width: `${(totalFeitos / passos.length) * 100}%` }} /></div>
              <ol className="passos">
                {passos.map((passo, i) => (
                  <li key={i}>
                    <label className={feitos.has(i) ? 'passo feito' : 'passo'}>
                      <input type="checkbox" checked={feitos.has(i)} onChange={() => alternarPasso(i)} />
                      <span className="caixa" aria-hidden="true"><IconeCheck /></span>
                      <span><TextoComCodigo texto={passo} /></span>
                    </label>
                  </li>
                ))}
              </ol>
              {!resolucao.aberto && (
                <div className={`sem-solucao${tudoFeito ? ' destaque' : ''}`}>
                  <p>{tudoFeito
                    ? 'Você seguiu todos os passos. Se o erro continua, a IA local corrige o código por você.'
                    : 'Fez os passos e o erro continua?'}</p>
                  <button type="button" className={tudoFeito ? 'btn primary' : 'btn'} onClick={abrirResolver}>Não consegui resolver</button>
                </div>
              )}
            </section>

            {resolucao.aberto && (
              <PainelResolver
                ref={painelResolver}
                ia={ia}
                resolucao={resolucao}
                temCodigo={!!codigo.trim()}
                arquivo={local ? local.arquivo.split(/[\\/]/).pop() : null}
                passosFeitos={totalFeitos}
                relato={relato}
                onRelato={setRelato}
                onColarCodigo={abrirCampoCodigo}
                onResolver={resolver}
                onParar={pararResolver}
                onFechar={() => { pararResolver(); setResolucao(RESOLUCAO_VAZIA) }}
                onVerIA={onVerIA}
              />
            )}

            {p?.correcao && (
              <section className="panel bloco-correcao" aria-labelledby="t-correcao">
                <header>
                  <h2 id="t-correcao">Como corrigir</h2>
                  {p.correcao.codigo && (
                    <button type="button" className="btn ghost compacto" onClick={() => copiarCorrecao(p.correcao.codigo)}>
                      <IconeCopiar /> {copiado ? 'Copiado' : 'Copiar código'}
                    </button>
                  )}
                </header>
                <p><TextoComCodigo texto={p.correcao.descricao} /></p>
                {p.correcao.codigo && <pre className="codigo"><code>{p.correcao.codigo}</code></pre>}
                {p.docs && <a className="card-link docs" href={p.docs} target="_blank" rel="noreferrer">Ler a documentação</a>}
              </section>
            )}
          </div>

          <div className="col-5 pilha">
            <section className="panel bloco-onde" aria-labelledby="t-onde">
              <header><h2 id="t-onde">Onde olhar</h2></header>
              {local ? (
                <div className="onde">
                  <p className="onde-ref"><span className="arquivo">{local.arquivo.split(/[\\/]/).pop()}</span><span className="linha num">linha {local.linha}</span></p>
                  <p className="onde-sub">
                    {local.funcao ? <>em <code>{local.funcao}</code> · </> : null}
                    {analise.local.seus > 1
                      ? `a primeira de ${analise.local.seus} linhas do seu código na stack trace`
                      : analise.local.totalLinhas > 1
                        ? 'a única linha do seu código na stack trace'
                        : 'o único ponto citado no erro'}
                  </p>
                </div>
              ) : (
                <p className="onde-vazio">O erro não cita um arquivo seu. Procure pelo nome da classe ou do campo que aparece na mensagem.</p>
              )}
              <ErroAnotado texto={analise.texto} causa={p?.trecho} local={local} />
              <p className="legenda">
                {p && <span><mark className="pista-causa">sublinhado</mark> o que a base reconheceu</span>}
                {local && <span><span className="amostra-sua" aria-hidden="true" />a linha do seu código</span>}
              </p>
            </section>

            <PainelIA ia={ia} resposta={respostaIA} conhecido={!!p} comCodigo={!!codigo.trim()} onPedir={() => pedirIA()} onParar={pararIA} onVerIA={onVerIA} />

            {analise.encontrados.length > 1 && (
              <section className="panel bloco-outros" aria-labelledby="t-outros">
                <header><h2 id="t-outros">Também aparece nesse texto</h2></header>
                <ul className="rows">
                  {analise.encontrados.slice(1).map(o => (
                    <li key={o.entrada.id} className="row">
                      <span>{o.titulo}</span>
                      <span className="meta">{o.linguagem}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      )}
    </>
  )
}

const RESOLUCAO_VAZIA = { aberto: false, estado: 'parado', texto: '', erro: null, original: '' }

function PainelResolver({ ref, ia, resolucao, temCodigo, arquivo, passosFeitos, relato, onRelato, onColarCodigo, onResolver, onParar, onFechar, onVerIA }) {
  const [vista, setVista] = useState('mudancas')
  const [copiado, setCopiado] = useState(false)
  const { estado, texto, erro, original } = resolucao
  const gerando = estado === 'gerando'
  const { explicacao, codigo, completo } = separarResolucao(texto)
  const linhas = completo ? diffLinhas(original, codigo) : null // só calcula quando a resposta terminou
  const novas = linhas?.filter(l => l.tipo === 'nova').length ?? 0
  const removidas = linhas?.filter(l => l.tipo === 'removida').length ?? 0
  const iaPronta = ia.online && ia.modelo

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 1800)
    } catch {
      setCopiado(false)
    }
  }

  return (
    <section ref={ref} className="panel bloco-resolver" aria-labelledby="t-resolver" aria-busy={gerando}>
      <header>
        <h2 id="t-resolver">A IA resolve para você</h2>
        {estado === 'parado'
          ? <button type="button" className="btn ghost compacto" onClick={onFechar}>Fechar</button>
          : ia.modelo && <span className="meta">{ia.modelo}</span>}
      </header>

      {!iaPronta && (
        <div className="resolver-intro">
          <p>{ia.online ? 'O Ollama está rodando, mas ainda não tem nenhum modelo baixado.' : 'A IA local está desligada. Com o Ollama rodando, ela corrige o seu código sem mandar nada para a internet.'}</p>
          <button type="button" className="card-link" onClick={onVerIA}>{ia.online ? 'Escolher um modelo' : 'Como ligar'}</button>
        </div>
      )}

      {iaPronta && estado === 'parado' && !temCodigo && (
        <div className="resolver-intro">
          <p>Para corrigir, a IA precisa ver o seu código. Cole o trecho {arquivo ? <>de <code>{arquivo}</code> </> : ''}onde o erro acontece e ela devolve a versão corrigida, pronta para colar.</p>
          <button type="button" className="btn" onClick={onColarCodigo}>Colar o código</button>
        </div>
      )}

      {iaPronta && estado === 'parado' && temCodigo && (
        <div className="resolver-intro">
          <p>
            A IA usa o erro, o seu código{passosFeitos ? ` e os ${passosFeitos} ${passosFeitos === 1 ? 'passo' : 'passos'} que você já fez` : ''} para
            devolver o código corrigido. Você vê exatamente o que mudou antes de copiar.
          </p>
          <label htmlFor="campo-relato" className="rotulo">O que você já tentou? <span className="opcional">opcional</span></label>
          <textarea
            id="campo-relato"
            maxLength={LIMITE_RELATO}
            className="campo-erro campo-relato"
            value={relato}
            onChange={e => onRelato(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault()
                onResolver()
              }
            }}
            placeholder="Ex.: inicializei a lista, mas o erro continua na mesma linha."
            rows={3}
          />
          <div className="acoes">
            <button type="button" className="btn primary" onClick={onResolver}>Resolver com a IA</button>
            <span className="atalho">Ctrl + Enter</span>
          </div>
        </div>
      )}

      {gerando && !texto && (
        <div className="carregando" aria-label="A IA está corrigindo o código">
          <span className="skeleton" style={{ width: '45%' }} />
          <span className="skeleton" style={{ width: '90%' }} />
          <span className="skeleton" style={{ width: '70%' }} />
        </div>
      )}

      {explicacao && <Markdown texto={semFechoMotivacional(explicacao)} />}

      {codigo !== null && (
        <div className="corrigido">
          <div className="corrigido-topo">
            <h3>Código corrigido</h3>
            {completo && linhas && (
              <span className="num resumo-diff">
                <span className="mais">+{novas}</span> <span className="menos">−{removidas}</span> {novas + removidas === 1 ? 'linha' : 'linhas'}
              </span>
            )}
            <span className="spacer" />
            {completo && linhas && (
              <div className="alternar" role="group" aria-label="Como mostrar o código">
                <button type="button" aria-pressed={vista === 'mudancas'} onClick={() => setVista('mudancas')}>Mudanças</button>
                <button type="button" aria-pressed={vista === 'inteiro'} onClick={() => setVista('inteiro')}>Código inteiro</button>
              </div>
            )}
            {completo && (
              <button type="button" className="btn ghost compacto" onClick={copiar}>
                <IconeCopiar /> {copiado ? 'Copiado' : 'Copiar código'}
              </button>
            )}
          </div>
          {completo && linhas && vista === 'mudancas'
            ? <Diff linhas={linhas} />
            : <pre className="codigo"><code>{codigo || ' '}</code></pre>}
          {completo && linhas && novas + removidas === 0 && (
            <p className="nota">A IA não mudou nenhuma linha do código. O problema pode estar em outro arquivo: veja “O que mudou” acima.</p>
          )}
        </div>
      )}

      {gerando && (
        <div className="ia-rodape">
          <span className="meta">{codigo === null ? 'Analisando…' : 'Escrevendo o código corrigido…'}</span>
          <button type="button" className="btn ghost compacto" onClick={onParar}>Parar</button>
        </div>
      )}
      {estado === 'pronto' && (
        <div className="ia-rodape">
          <span className="meta">Cole no seu arquivo e rode de novo. Se aparecer outro erro, traga para cá: ele é a próxima pista.</span>
          <button type="button" className="card-link" onClick={onResolver}>Gerar de novo</button>
        </div>
      )}
      {estado === 'interrompido' && (
        <div className="ia-rodape">
          <span className="meta">Você parou a resposta.</span>
          <button type="button" className="card-link" onClick={onResolver}>Gerar de novo</button>
        </div>
      )}
      {estado === 'erro' && (
        <div className="ia-rodape erro">
          <span>Não consegui falar com a IA local: {erro}</span>
          <button type="button" className="card-link" onClick={onResolver}>Tentar de novo</button>
        </div>
      )}
    </section>
  )
}

// Código corrigido com as linhas que saíram e as que entraram marcadas.
function Diff({ linhas }) {
  return (
    <pre className="codigo diff" aria-label="Mudanças no código: linhas com menos saíram, linhas com mais entraram">
      <code>
        {linhas.map((l, i) => (
          <span key={i} className={`diff-linha ${l.tipo}`}>
            <span className="diff-sinal" aria-hidden="true">{l.tipo === 'nova' ? '+' : l.tipo === 'removida' ? '−' : ' '}</span>
            {l.tipo === 'removida' && <span className="sr-only">removida: </span>}
            {l.tipo === 'nova' && <span className="sr-only">nova: </span>}
            {l.texto || ' '}
          </span>
        ))}
      </code>
    </pre>
  )
}

function PainelIA({ ia, resposta, conhecido, comCodigo, onPedir, onParar, onVerIA }) {
  const gerando = resposta.estado === 'gerando'
  return (
    <section className="panel painel-ia bloco-ia" aria-labelledby="t-ia" aria-busy={gerando}>
      <header>
        <h2 id="t-ia">{conhecido ? 'Segunda opinião da IA local' : 'Análise da IA local'}</h2>
        {ia.modelo && <span className="meta">{ia.modelo}</span>}
      </header>

      {!ia.online && (
        <div className="ia-desligada">
          <p>A IA local está desligada. Com o Ollama rodando, ela lê o seu erro e explica o caso específico, sem mandar nada para a internet.</p>
          <button type="button" className="card-link" onClick={onVerIA}>Como ligar</button>
        </div>
      )}

      {ia.online && !ia.modelo && (
        <div className="ia-desligada">
          <p>O Ollama está rodando, mas ainda não tem nenhum modelo baixado.</p>
          <button type="button" className="card-link" onClick={onVerIA}>Escolher um modelo</button>
        </div>
      )}

      {ia.online && ia.modelo && resposta.estado === 'parado' && (
        <div className="ia-pedir">
          <p>{comCodigo
            ? 'A IA lê o erro, o seu código e o que a base encontrou, e aponta onde está o problema.'
            : 'A IA lê o erro inteiro junto com o que a base encontrou. Cole o seu código acima para ela apontar a linha exata.'}</p>
          <button type="button" className="btn" onClick={onPedir}>Pedir explicação</button>
        </div>
      )}

      {gerando && !resposta.texto && (
        <div className="carregando" aria-label="A IA está pensando">
          <span className="skeleton" style={{ width: '40%' }} />
          <span className="skeleton" style={{ width: '92%' }} />
          <span className="skeleton" style={{ width: '78%' }} />
        </div>
      )}

      {resposta.texto && <Markdown texto={semFechoMotivacional(resposta.texto)} />}

      {gerando && (
        <div className="ia-rodape">
          <span className="meta">Escrevendo…</span>
          <button type="button" className="btn ghost compacto" onClick={onParar}>Parar</button>
        </div>
      )}
      {resposta.estado === 'interrompido' && (
        <div className="ia-rodape">
          <span className="meta">Você parou a resposta.</span>
          <button type="button" className="card-link" onClick={onPedir}>Gerar de novo</button>
        </div>
      )}
      {resposta.estado === 'erro' && (
        <div className="ia-rodape erro">
          <span>Não consegui falar com a IA local: {resposta.erro}</span>
          <button type="button" className="card-link" onClick={onPedir}>Tentar de novo</button>
        </div>
      )}
    </section>
  )
}

// A linha que diz qual é o erro (no Python ela vem no fim, depois do Traceback).
function linhaDoErro(texto) {
  const linhas = texto.split('\n').map(l => l.trim()).filter(Boolean)
  return (
    linhas.find(l => /^(?:\w+\.)*\w*(?:Error|Exception)\b/.test(l) && !/^at /.test(l)) ??
    linhas.find(l => /error|exception|failed/i.test(l) && !/^at |^\*+$|^Traceback/.test(l)) ??
    linhas[0] ?? ''
  )
}

// Mostra `trechos` entre crases como código.
function TextoComCodigo({ texto }) {
  return texto.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((parte, i) => {
    if (/^`[^`]+`$/.test(parte)) return <code key={i}>{parte.slice(1, -1)}</code>
    if (/^\*\*[^*]+\*\*$/.test(parte)) return <strong key={i}>{parte.slice(2, -2)}</strong>
    return parte
  })
}
