import { useCallback, useEffect, useState } from 'react'
import Explicar from './views/Explicar.jsx'
import Historico from './views/Historico.jsx'
import Base from './views/Base.jsx'
import IALocal from './views/IALocal.jsx'
import { verificarOllama, escolherModelo } from './lib/ollama.js'
import { useTema } from './lib/tema.js'
import { IconeBase, IconeExplicar, IconeFechar, IconeHistorico, IconeIA, IconeLua, IconeMenu, IconeSol, Marca } from './components/Icones.jsx'

const TELAS = [
  { id: 'explicar', nome: 'Explicar erro', Icone: IconeExplicar },
  { id: 'historico', nome: 'Histórico', Icone: IconeHistorico },
  { id: 'base', nome: 'Base de erros', Icone: IconeBase },
  { id: 'ia', nome: 'IA local', Icone: IconeIA },
]

const CHAVE_MODELO = 'explicador:modelo'

function telaDoEndereco() {
  const id = window.location.hash.replace(/^#\/?/, '')
  return TELAS.some(t => t.id === id) ? id : 'explicar'
}

export default function App() {
  const [tela, setTela] = useState(telaDoEndereco)
  const [menuAberto, setMenuAberto] = useState(false)
  const [pedido, setPedido] = useState(null)
  const [ia, setIa] = useState({ verificando: true, online: false, modelos: [], modelo: null })
  const [tema, alternarTema] = useTema()
  const proximoTema = tema === 'escuro' ? 'claro' : 'escuro'

  const consultar = useCallback(async () => {
    const { online, modelos } = await verificarOllama()
    const modelo = escolherModelo(modelos, localStorage.getItem(CHAVE_MODELO))
    setIa({ verificando: false, online, modelos, modelo })
  }, [])

  // o botão "Verificar de novo" mostra que está procurando
  const verificar = useCallback(() => {
    setIa(s => ({ ...s, verificando: true }))
    consultar()
  }, [consultar])

  useEffect(() => {
    consultar()
    // ao voltar para a aba (depois de abrir o Ollama, por exemplo), confere de novo
    const aoFocar = () => consultar()
    window.addEventListener('focus', aoFocar)
    return () => window.removeEventListener('focus', aoFocar)
  }, [consultar])

  useEffect(() => {
    const aoMudar = () => {
      setTela(telaDoEndereco())
      setMenuAberto(false)
    }
    window.addEventListener('hashchange', aoMudar)
    return () => window.removeEventListener('hashchange', aoMudar)
  }, [])

  function irPara(id) {
    window.location.hash = `/${id}`
  }

  function escolherModeloUsado(nome) {
    localStorage.setItem(CHAVE_MODELO, nome)
    setIa(s => ({ ...s, modelo: nome }))
  }

  const atual = TELAS.find(t => t.id === tela)

  return (
    <div className="app">
      <aside className={menuAberto ? 'sidebar open' : 'sidebar'} aria-label="Navegação">
        <div className="produto">
          <Marca />
          <span className="produto-nome">Explicador de erros</span>
          <button type="button" className="btn ghost icone so-celular" onClick={() => setMenuAberto(false)} aria-label="Fechar menu"><IconeFechar /></button>
        </div>
        <nav>
          {TELAS.map(({ id, nome, Icone }) => (
            <a key={id} href={`#/${id}`} className="nav-item" aria-current={tela === id ? 'page' : undefined}>
              <Icone />
              <span>{nome}</span>
            </a>
          ))}
        </nav>
        <p className="bottom privacidade">Tudo roda no seu computador. Os erros que você cola não vão para a internet.</p>
      </aside>

      <div className="area">
        <header className="topbar">
          <button type="button" className="btn ghost icone menu-toggle" onClick={() => setMenuAberto(true)} aria-label="Abrir menu"><IconeMenu /></button>
          <span className="topbar-titulo">{atual.nome}</span>
          <span className="spacer" />
          <button type="button" className="estado-ia" onClick={() => irPara('ia')}>
            {ia.verificando ? 'Procurando IA local…' : ia.online && ia.modelo ? <>IA local <span className="cinza">· {ia.modelo}</span></> : 'IA local desligada'}
          </button>
          <button
            type="button"
            className="btn ghost icone tema"
            onClick={alternarTema}
            aria-label={`Usar tema ${proximoTema}`}
            title={`Usar tema ${proximoTema}`}
          >
            {tema === 'escuro' ? <IconeSol /> : <IconeLua />}
          </button>
        </header>

        <main className="sheet">
          {tela === 'explicar' && (
            <Explicar ia={ia} pedido={pedido} onPedidoAtendido={() => setPedido(null)} onVerIA={() => irPara('ia')} />
          )}
          {tela === 'historico' && (
            <Historico onAbrir={item => { setPedido(item); irPara('explicar') }} />
          )}
          {tela === 'base' && <Base />}
          {tela === 'ia' && <IALocal ia={ia} onEscolherModelo={escolherModeloUsado} onVerificar={verificar} />}
        </main>
      </div>
    </div>
  )
}
