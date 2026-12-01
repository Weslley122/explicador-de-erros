# Explicador de erros

Cole uma mensagem de erro e veja **o que aconteceu**, **onde olhar** e **como debugar**, passo a passo.

![Tela "Explicar erro" no tema claro: um TypeError de React reconhecido pela base, a stack trace anotada apontando ListaProdutos.jsx linha 14, os passos de debug e a segunda opinião da IA local](docs/explicar-claro.png)

<table>
<tr>
<td width="50%"><img src="docs/resolver-escuro.png" alt="Painel 'A IA resolve para você' no tema escuro: depois dos 4 passos feitos, a IA explica o problema e mostra o código corrigido com as linhas que saíram e as que entraram (+2 −2)"></td>
<td width="50%" valign="top">

**Quando os passos não bastam**

Depois de seguir os passos de debug, o botão **Não consegui resolver** manda para a IA local o erro, o seu código, os passos que você marcou e o que você já tentou.

Ela devolve o arquivo inteiro corrigido, e o app compara linha a linha com o original: o que saiu aparece apagado com `−`, o que entrou aparece destacado com `+`. Você confere exatamente o que mudou antes de copiar.

Na imagem, a IA trocou `useState()` por `useState([])` e protegeu o `.map`.

</td>
</tr>
</table>

- **Base de erros local** (`src/data/errorBase.js`): 51 erros comuns de JavaScript, React, Node.js, Java, Spring Boot, Python, SQL e Git, reconhecidos na hora por expressões regulares. O texto da explicação usa o que a regex capturou (o nome da propriedade, a porta, o módulo…).
- **Onde olhar**: lê a stack trace, ignora bibliotecas e runtime (`node_modules`, `java.*`, `org.springframework.*`, `site-packages`) e aponta a primeira linha do **seu** código.
- **IA local** com [Ollama](https://ollama.com): explica qualquer erro, inclusive os que a base não conhece, usando o que a base encontrou como contexto. Nada sai do seu computador.
- **Seu código (opcional)**: colado junto com o erro, faz a IA apontar a linha exata em vez de supor como o código é.
- **Não consegui resolver**: depois dos passos de debug, a IA devolve o código corrigido completo, com uma comparação linha a linha (o que saiu e o que entrou) antes de copiar.
- **Histórico** salvo no navegador (`localStorage`), com o erro e o código.
- **Tema claro e escuro**, em preto e branco. Segue o sistema até você escolher no ícone do topo.

## Rodando

```bash
npm install
npm run dev
```

Abra http://localhost:5173. A base de erros funciona sem mais nada.

### Ligando a IA local

```bash
winget install Ollama.Ollama      # ou baixe em ollama.com/download
ollama pull qwen2.5-coder:7b      # ~4,7 GB, cabe numa placa de 8 GB
```

Com o Ollama aberto, o app detecta sozinho (o topo mostra "IA local · qwen2.5-coder:7b"). O navegador fala com `/ollama`, que é atendido por `ollama-seguro.js` dentro do servidor do Vite. Para usar outro endereço: `OLLAMA_URL=http://outra-maquina:11434 npm run dev`.

A primeira resposta demora mais, porque o modelo é carregado na placa de vídeo. As seguintes são bem mais rápidas.

## Estrutura

```
src/
  data/errorBase.js      a base de erros (adicione novos aqui)
  data/exemplos.js       erros de exemplo
  lib/matcher.js         reconhece o erro e acha "onde olhar"
  lib/ollama.js          conversa com a IA local (prompt em INSTRUCOES_DA_IA)
  lib/historico.js       histórico no localStorage
  lib/diff.js            comparação linha a linha do código corrigido
  lib/tema.js            tema claro/escuro (public/tema.js aplica antes de pintar)
  components/            erro anotado, markdown da resposta, ícones
  views/                 telas: Explicar, Histórico, Base de erros, IA local
ollama-seguro.js         ponte entre o app e o Ollama (veja Segurança)
vite.config.js           cabeçalhos de segurança e CSP
```

### Adicionando um erro à base

```js
{
  id: 'java-meu-erro',
  linguagem: 'Java',
  titulo: 'Nome curto do erro',
  padroes: [/MinhaException: (?<detalhe>.+)/],   // grupos nomeados viram {detalhe}
  causa: 'Explicação usando {detalhe|um texto padrão}.',
  debugar: ['Passo 1', 'Passo 2'],
  correcao: { descricao: 'Como resolver:', codigo: '...' },
}
```

Link de demonstração: `http://localhost:5173/?exemplo=1` abre já com o primeiro exemplo explicado (1 a 6).

## Segurança

O app não tem backend, banco, login, upload nem cookies. O que existe de superfície foi fechado:

- **Ponte para o Ollama** (`ollama-seguro.js`): só `GET /api/tags` e `POST /api/chat` passam. `pull`, `delete`, `create`, `push` respondem 404. Pedidos de outra origem (`Origin`/`Sec-Fetch-Site`) respondem 403, o que impede um site qualquer aberto no navegador de usar o Ollama por CSRF.
- **Corpo validado e reescrito**: só modelos instalados localmente (modelos "de nuvem" ficam de fora), papéis `system`/`user`/`assistant`, até 256 KB, temperatura entre 0 e 1. Campos extras (`keep_alive`, `tools`, `format`) são descartados.
- **Limites**: 2 conversas ao mesmo tempo e 30 por minuto (429). No front, o erro vai até 20 mil caracteres e o código até 12 mil.
- **Cabeçalhos**: CSP que só permite a própria origem, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`. CORS desligado.
- **Sem chamadas externas**: as fontes (IBM Plex) vêm do próprio app, não do Google.
- A resposta da IA é renderizada como elementos React, nunca como HTML.

Não rode `npm run dev -- --host`: isso expõe o app (e a sua GPU, pelo chat) para a rede local.
