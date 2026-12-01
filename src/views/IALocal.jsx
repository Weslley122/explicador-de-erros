import { INSTRUCOES_DA_IA } from '../lib/ollama.js'

const MODELO_SUGERIDO = 'qwen2.5-coder:7b'

export default function IALocal({ ia, onEscolherModelo, onVerificar }) {
  return (
    <>
      <div className="title-row">
        <div>
          <h1>IA local</h1>
          <p className="sub">
            {ia.verificando && 'Procurando o Ollama no seu computador…'}
            {!ia.verificando && ia.online && ia.modelo && <>Ligada com <code>{ia.modelo}</code>. Os erros que você colar não saem do seu computador.</>}
            {!ia.verificando && ia.online && !ia.modelo && 'O Ollama está rodando. Falta baixar um modelo.'}
            {!ia.verificando && !ia.online && 'Desligada. A base de erros continua funcionando; a IA entra quando o Ollama estiver rodando.'}
          </p>
        </div>
        <button type="button" className="btn" onClick={onVerificar}>Verificar de novo</button>
      </div>

      <div className="grid top">
        <section className="panel col-7" aria-labelledby="t-ligar">
          <header>
            <h2 id="t-ligar">Como ligar</h2>
            <span className="meta">{ia.online ? 'Rodando' : 'Não encontrado'}</span>
          </header>
          <ol className="passos-config">
            <li className={ia.online ? 'ok' : ''}>
              <p className="passo-titulo">Instale o Ollama</p>
              <p>Baixe em <a href="https://ollama.com/download" target="_blank" rel="noreferrer">ollama.com/download</a> ou rode no terminal:</p>
              <pre className="codigo"><code>winget install Ollama.Ollama</code></pre>
            </li>
            <li className={ia.modelos.length ? 'ok' : ''}>
              <p className="passo-titulo">Baixe um modelo de código</p>
              <p>Para uma placa de vídeo com 8 GB, este é um bom equilíbrio entre qualidade e velocidade (cerca de 4,7 GB):</p>
              <pre className="codigo"><code>ollama pull {MODELO_SUGERIDO}</code></pre>
            </li>
            <li className={ia.online && ia.modelo ? 'ok' : ''}>
              <p className="passo-titulo">Deixe o Ollama aberto e volte aqui</p>
              <p>Ele fica rodando em segundo plano, na porta 11434. Clique em “Verificar de novo” se esta página já estava aberta.</p>
            </li>
          </ol>
        </section>

        <section className="panel col-5" aria-labelledby="t-modelos">
          <header>
            <h2 id="t-modelos">Modelos instalados</h2>
            <span className="meta num">{ia.modelos.length}</span>
          </header>
          {ia.modelos.length === 0 ? (
            <p className="empty">{ia.online ? `Nenhum modelo ainda. Rode “ollama pull ${MODELO_SUGERIDO}”.` : 'Aparecem aqui quando o Ollama estiver rodando.'}</p>
          ) : (
            <ul className="rows" role="radiogroup" aria-label="Modelo usado nas explicações">
              {ia.modelos.map(m => (
                <li key={m.nome}>
                  <label className="row modelo">
                    <input type="radio" name="modelo" checked={ia.modelo === m.nome} onChange={() => onEscolherModelo(m.nome)} />
                    <span className="modelo-nome">{m.nome}</span>
                    <span className="num cinza">{m.tamanhoGb.toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} GB</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          <p className="nota">Modelos com “coder” no nome costumam explicar erros melhor. Os de até 8B cabem numa placa de 8 GB.</p>
        </section>

        <section className="panel col-12" aria-labelledby="t-instrucoes">
          <header>
            <h2 id="t-instrucoes">O que a IA recebe</h2>
            <span className="meta">src/lib/ollama.js</span>
          </header>
          <p className="instrucoes-intro">Estas instruções vão junto com cada erro, mais o que a base reconheceu e a linha do seu código. Mude o texto no arquivo para ajustar o tom ou o formato das respostas.</p>
          <pre className="instrucoes"><code>{INSTRUCOES_DA_IA}</code></pre>
        </section>
      </div>
    </>
  )
}
