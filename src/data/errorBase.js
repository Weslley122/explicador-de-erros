// Base de erros conhecidos.
//
// Cada entrada tem:
//   id          identificador único
//   linguagem   usada no selo e para dar contexto à LLM
//   titulo      nome curto do erro
//   padroes     regex testadas contra o texto colado; grupos nomeados
//               (?<nome>...) viram variáveis nos textos
//   causa       explicação da causa
//   debugar     passos para investigar
//   correcao    { descricao, codigo? } exemplo de correção
//   docs        link opcional
//
// Nos textos, {nome} é trocado pelo grupo capturado e {nome|padrão}
// usa "padrão" quando o grupo não foi capturado.

export const errorBase = [
  // ───────────────────────────── JavaScript ─────────────────────────────
  {
    id: 'js-read-undefined',
    linguagem: 'JavaScript',
    titulo: 'Lendo propriedade de undefined/null',
    padroes: [
      /Cannot read propert(?:y|ies) of (?<valor>undefined|null)(?: \(reading '(?<prop>[^']+)'\))?/i,
      /undefined is not an object \(evaluating '(?<prop>[^']+)'\)/i,
      /Cannot destructure property '(?<prop>[^']+)' of '[^']*' as it is (?<valor>undefined|null)/i,
    ],
    causa:
      'O código tentou ler `{prop|uma propriedade}` de um valor que é `{valor|undefined}`. O objeto que você esperava ainda não existe nesse momento: um dado que não chegou da API, um estado inicial vazio, um retorno que não veio ou um nome de campo errado.',
    debugar: [
      'Vá até a linha indicada na stack trace e encontre a expressão que termina em `.{prop|propriedade}`.',
      'Logo antes dela, coloque `console.log(objeto)` (ou um breakpoint) para ver o valor real.',
      'Se o valor vem de uma API ou de um `useEffect`, lembre que no primeiro render ele ainda está vazio.',
      'Confira se o nome do campo bate exatamente com o que a API devolve (maiúsculas, plural, aninhamento).',
    ],
    correcao: {
      descricao: 'Garanta que o valor exista antes de usar, ou use optional chaining e um valor padrão:',
      codigo: `// antes
const nome = usuario.perfil.nome

// depois
const nome = usuario?.perfil?.nome ?? 'Sem nome'

// em React, enquanto carrega:
if (!usuario) return <p>Carregando...</p>`,
    },
    docs: 'https://developer.mozilla.org/pt-BR/docs/Web/JavaScript/Reference/Operators/Optional_chaining',
  },
  {
    id: 'js-not-function',
    linguagem: 'JavaScript',
    titulo: 'Chamando algo que não é função',
    padroes: [/TypeError: (?<expr>[\w$.[\]()'"]+) is not a function/i],
    causa:
      '`{expr|O valor}` foi chamado com `()`, mas não é uma função. Os motivos mais comuns são: import errado (default x nomeado), método que não existe naquele tipo (ex.: `.map` em um objeto em vez de array) ou uma variável que foi sobrescrita.',
    debugar: [
      'Faça `console.log(typeof {expr|valor}, {expr|valor})` antes da chamada.',
      'Se for `.map`/`.filter`/`.forEach`: confira se o dado é mesmo um array (APIs às vezes devolvem `{ data: [...] }`).',
      'Se veio de um import: veja se o módulo exporta com `export default` ou `export const` e importe do jeito certo.',
      'Procure no arquivo se alguma variável com o mesmo nome foi reatribuída.',
    ],
    correcao: {
      descricao: 'Exemplo clássico com resposta de API:',
      codigo: `// a API devolve { data: [...] }, não um array
const resposta = await fetch(url).then(r => r.json())
resposta.map(...)        // errado: resposta.map is not a function
resposta.data.map(...)   // certo

// import errado
import useAuth from './useAuth'     // errado: se o arquivo faz "export function useAuth"
import { useAuth } from './useAuth' // certo`,
    },
  },
  {
    id: 'js-not-defined',
    linguagem: 'JavaScript',
    titulo: 'Variável não definida',
    padroes: [/ReferenceError: (?<nome>[\w$]+) is not defined/i],
    causa:
      '`{nome|A variável}` foi usada, mas não existe nesse escopo. Pode faltar um import ou uma declaração, o nome pode estar escrito errado, ou a variável foi declarada dentro de outro bloco/função.',
    debugar: [
      'Procure onde `{nome|a variável}` é declarada (Ctrl+Shift+F no VS Code).',
      'Confira maiúsculas e minúsculas: `useState` ≠ `usestate`.',
      'Se for uma lib/componente, confira se existe o `import` no topo do arquivo.',
      'Se for `require`/`module`/`__dirname` em projeto ESM, veja a entrada "require is not defined".',
    ],
    correcao: {
      descricao: 'Declare ou importe antes de usar:',
      codigo: `import { useState } from 'react'

function Contador() {
  const [count, setCount] = useState(0)
}`,
    },
  },
  {
    id: 'js-tdz',
    linguagem: 'JavaScript',
    titulo: 'Usando variável antes da declaração',
    padroes: [/Cannot access '(?<nome>[^']+)' before initialization/i],
    causa:
      '`{nome|A variável}` foi declarada com `let`/`const`, mas usada antes da linha da declaração (a chamada "temporal dead zone"). Também acontece com imports circulares entre dois arquivos.',
    debugar: [
      'Veja se você usa `{nome|a variável}` acima da linha onde ela é declarada.',
      'Se envolver imports, confira se o arquivo A importa B e B importa A (import circular).',
    ],
    correcao: {
      descricao: 'Mova a declaração para cima ou quebre o import circular movendo o código compartilhado para um terceiro arquivo.',
    },
  },
  {
    id: 'js-json-parse',
    linguagem: 'JavaScript',
    titulo: 'JSON inválido (geralmente veio HTML)',
    padroes: [
      /Unexpected token '?<'?,? "?<!DOCTYPE/i,
      /Unexpected token (?:'?<'?|<) in JSON/i,
      /SyntaxError: JSON\.parse/i,
      /is not valid JSON/i,
      /Unexpected end of JSON input/i,
    ],
    causa:
      'O código chamou `JSON.parse` ou `response.json()`, mas o texto recebido não é JSON. Na maioria das vezes o servidor devolveu uma página HTML (`<!DOCTYPE...`): uma página de erro 404/500, o `index.html` do front por causa de uma URL errada, ou uma resposta vazia.',
    debugar: [
      'Abra o DevTools → aba Network, clique na requisição e veja a aba Response.',
      'Confira o status HTTP: 404 indica URL errada, 500 indica erro no backend.',
      'Antes do `.json()`, troque temporariamente por `const texto = await res.text(); console.log(texto)`.',
      'Em projeto Vite, uma URL relativa errada (`/api/...` sem proxy) devolve o `index.html`.',
    ],
    correcao: {
      descricao: 'Cheque a resposta antes de converter:',
      codigo: `const res = await fetch('/api/produtos')
if (!res.ok) {
  throw new Error(\`HTTP \${res.status}: \${await res.text()}\`)
}
const dados = await res.json()`,
    },
  },
  {
    id: 'js-cors',
    linguagem: 'JavaScript',
    titulo: 'Bloqueado por CORS',
    padroes: [/blocked by CORS policy/i, /No 'Access-Control-Allow-Origin' header/i, /CORS request did not succeed/i],
    causa:
      'O navegador bloqueou a resposta porque o backend não autorizou a origem do seu front (ex.: `http://localhost:5173`). CORS é uma regra do **navegador**: a requisição até pode ter chegado ao servidor, mas o navegador não entrega a resposta ao seu código.',
    debugar: [
      'Na aba Network, veja se existe uma requisição `OPTIONS` (preflight) e qual status ela teve.',
      'Confira os headers da resposta: falta `Access-Control-Allow-Origin`?',
      'Teste a mesma URL no Postman/Insomnia. Se funcionar lá, o problema é só a configuração de CORS no backend.',
    ],
    correcao: {
      descricao: 'Libere a origem do front no backend. Spring Boot, por exemplo:',
      codigo: `@Configuration
public class CorsConfig implements WebMvcConfigurer {
  @Override
  public void addCorsMappings(CorsRegistry registry) {
    registry.addMapping("/**")
      .allowedOrigins("http://localhost:5173")
      .allowedMethods("GET", "POST", "PUT", "DELETE");
  }
}

// ou, em dev com Vite, use proxy (vite.config.js):
// server: { proxy: { '/api': 'http://localhost:8080' } }`,
    },
    docs: 'https://developer.mozilla.org/pt-BR/docs/Web/HTTP/CORS',
  },
  {
    id: 'js-failed-fetch',
    linguagem: 'JavaScript',
    titulo: 'Falha de rede no fetch',
    padroes: [/TypeError: Failed to fetch/i, /NetworkError when attempting to fetch/i, /net::ERR_CONNECTION_REFUSED/i, /TypeError: fetch failed/i],
    causa:
      'A requisição nem conseguiu uma resposta: o servidor está desligado, a porta ou a URL estão erradas, o protocolo está errado (http x https), ou o CORS bloqueou (às vezes o navegador mostra só "Failed to fetch").',
    debugar: [
      'Confira se o backend está rodando e em qual porta.',
      'Copie a URL exata da requisição e abra no navegador ou no Postman.',
      'Veja no console se há também uma mensagem de CORS logo acima.',
    ],
    correcao: { descricao: 'Suba o backend, corrija a URL/porta e, se aparecer erro de CORS, veja a entrada de CORS.' },
  },
  {
    id: 'js-syntax-token',
    generico: true, // perde para um erro mais específico no mesmo texto
    linguagem: 'JavaScript',
    titulo: 'Erro de sintaxe (token inesperado)',
    padroes: [/SyntaxError: Unexpected token(?! '?<'? in JSON)/i, /SyntaxError: missing \) after argument list/i, /Unexpected end of input/i],
    causa:
      'O código não é JavaScript válido nesse ponto. Geralmente falta fechar `}` `)` `]`, há uma vírgula sobrando ou faltando, ou o arquivo tem JSX mas não está sendo tratado como JSX (extensão `.js` em vez de `.jsx`).',
    debugar: [
      'Vá na linha/coluna indicada e olhe também as linhas **anteriores**, porque o erro real costuma estar antes.',
      'Use o formatador (Shift+Alt+F): se ele falhar, ele aponta o ponto quebrado.',
      'Se o arquivo tem `<Componente />`, a extensão deve ser `.jsx`/`.tsx`.',
    ],
    correcao: { descricao: 'Feche os blocos abertos e confira as vírgulas. O realce de pares de chaves do editor ajuda a achar o ponto.' },
  },
  {
    id: 'js-max-call-stack',
    linguagem: 'JavaScript',
    titulo: 'Recursão infinita (estouro de pilha)',
    padroes: [/Maximum call stack size exceeded/i, /too much recursion/i],
    causa:
      'Uma função está chamando a si mesma (direta ou indiretamente) sem parar. Pode ser uma recursão sem caso base, um getter/setter que chama a si mesmo, ou dois componentes que se renderizam mutuamente.',
    debugar: [
      'Olhe a stack trace: o mesmo nome de função se repete várias vezes. Essa é a função culpada.',
      'Confira se a recursão tem condição de parada e se ela é realmente atingida.',
      'Em setters (`set valor(v) { this.valor = v }`), use outro nome para o campo interno.',
    ],
    correcao: {
      descricao: 'Garanta o caso base:',
      codigo: `function fatorial(n) {
  if (n <= 1) return 1   // caso base
  return n * fatorial(n - 1)
}`,
    },
  },
  {
    id: 'js-assign-const',
    linguagem: 'JavaScript',
    titulo: 'Reatribuindo uma constante',
    padroes: [/Assignment to constant variable/i],
    causa: 'Você tentou dar um novo valor a uma variável declarada com `const`.',
    debugar: ['Ache a variável na linha indicada e veja se ela é declarada com `const`.'],
    correcao: {
      descricao: 'Use `let` se o valor precisa mudar. Em React, nunca reatribua estado: use o setter.',
      codigo: `let total = 0
total = 10 // ok

// React
const [total, setTotal] = useState(0)
setTotal(10) // certo: (não faça total = 10)`,
    },
  },
  {
    id: 'js-unhandled-promise',
    generico: true, // "Uncaught (in promise)" é só o invólucro do erro real
    linguagem: 'JavaScript',
    titulo: 'Promise rejeitada sem tratamento',
    padroes: [/Unhandled ?Promise ?Rejection/i, /Uncaught \(in promise\)/i],
    causa:
      'Uma Promise falhou e ninguém tratou o erro (faltou `try/catch` em volta do `await` ou `.catch()`). A mensagem logo depois desta diz qual foi o erro real.',
    debugar: [
      'Leia o erro que vem **depois** de "Uncaught (in promise)". Essa é a causa real.',
      'Ache o `await`/`fetch` correspondente na stack trace.',
    ],
    correcao: {
      descricao: 'Trate o erro:',
      codigo: `try {
  const dados = await buscarDados()
} catch (erro) {
  console.error('Falhou ao buscar dados:', erro)
  setErro('Não foi possível carregar.')
}`,
    },
  },

  // ─────────────────────────────── React ───────────────────────────────
  {
    id: 'react-too-many-renders',
    linguagem: 'React',
    titulo: 'Loop infinito de renderização',
    padroes: [/Too many re-renders/i],
    causa:
      'Um `setState` está sendo chamado **durante** a renderização, o que causa um novo render, que chama o setState de novo, e assim por diante. O caso mais comum é `onClick={setX(1)}` (chama na hora) em vez de `onClick={() => setX(1)}`.',
    debugar: [
      'Procure `on...={algumaFuncao(...)}` com parênteses: isso executa a função no render.',
      'Procure `setAlgo(...)` solto no corpo do componente, fora de evento/useEffect.',
    ],
    correcao: {
      descricao: 'Passe uma função, não o resultado dela:',
      codigo: `// errado: executa no render
<button onClick={setCount(count + 1)}>+</button>

// certo: executa só no clique
<button onClick={() => setCount(count + 1)}>+</button>`,
    },
  },
  {
    id: 'react-max-update-depth',
    linguagem: 'React',
    titulo: 'useEffect em loop (Maximum update depth)',
    padroes: [/Maximum update depth exceeded/i],
    causa:
      'Um `useEffect` atualiza um estado que está na própria lista de dependências (ou não tem lista), então ele roda em loop. Objetos e arrays criados no render também mudam de referência a cada render e disparam o efeito de novo.',
    debugar: [
      'Ache os `useEffect` que chamam `set...` e olhe o array de dependências.',
      'Veja se alguma dependência é um objeto/array/função criado dentro do componente.',
      'Use o React DevTools → Profiler para ver qual componente renderiza sem parar.',
    ],
    correcao: {
      descricao: 'Corrija as dependências:',
      codigo: `// errado: sem dependências: roda em todo render
useEffect(() => { setDados(buscar()) })

// certo: roda só uma vez
useEffect(() => {
  buscar().then(setDados)
}, [])`,
    },
  },
  {
    id: 'react-key',
    linguagem: 'React',
    titulo: 'Lista sem "key" única',
    padroes: [/Each child in a list should have a unique "key" prop/i, /Encountered two children with the same key/i],
    causa:
      'Ao renderizar uma lista com `.map`, cada elemento precisa de uma `key` estável e única para o React saber qual item é qual entre renders.',
    debugar: [
      'O aviso indica o componente ("Check the render method of `X`"). Abra o `.map` dentro dele.',
      'Veja se a `key` está no elemento **mais externo** retornado pelo map.',
      'Se aparece "same key", há ids repetidos nos dados.',
    ],
    correcao: {
      descricao: 'Use um id do dado (evite usar o índice se a lista muda):',
      codigo: `{produtos.map(produto => (
  <li key={produto.id}>{produto.nome}</li>
))}`,
    },
  },
  {
    id: 'react-object-child',
    linguagem: 'React',
    titulo: 'Objeto renderizado no JSX',
    padroes: [/Objects are not valid as a React child/i],
    causa:
      'Você colocou um objeto inteiro dentro do JSX (`{usuario}`). O React só sabe renderizar texto, números, elementos e arrays deles. Também acontece ao renderizar uma `Promise` ou um `Date`.',
    debugar: [
      'A mensagem mostra as chaves do objeto ("found: object with keys {...}"). Use isso para achar a variável.',
      'Procure `{variavel}` no JSX e confira se ela é um objeto.',
    ],
    correcao: {
      descricao: 'Renderize um campo, ou converta:',
      codigo: `<p>{usuario.nome}</p>
<p>{data.toLocaleDateString('pt-BR')}</p>
<pre>{JSON.stringify(usuario, null, 2)}</pre> // para depurar`,
    },
  },
  {
    id: 'react-invalid-hook',
    linguagem: 'React',
    titulo: 'Hook usado no lugar errado',
    padroes: [/Invalid hook call/i, /React Hook "(?<hook>\w+)" is called (?:conditionally|in function)/i, /Rendered (?:more|fewer) hooks than/i],
    causa:
      'Hooks (`useState`, `useEffect`, `{hook|useAlgo}`...) só podem ser chamados no topo de um componente ou de um custom hook: nunca dentro de `if`, loops, funções comuns ou depois de um `return`. "Invalid hook call" também aparece com duas cópias do React instaladas.',
    debugar: [
      'Veja se o hook está dentro de `if`, `for`, callback, ou abaixo de um `return` antecipado.',
      'Confira se a função que usa o hook começa com letra maiúscula (componente) ou com `use` (hook).',
      'Rode `npm ls react` para ver se há mais de uma versão do React.',
    ],
    correcao: {
      descricao: 'Chame os hooks sempre no topo, na mesma ordem:',
      codigo: `function Perfil({ id }) {
  const [dados, setDados] = useState(null) // certo: topo
  if (!id) return null                      // return depois dos hooks
  ...
}`,
    },
  },
  {
    id: 'react-update-while-render',
    linguagem: 'React',
    titulo: 'Atualizando outro componente durante o render',
    padroes: [/Cannot update a component .* while rendering a different component/i],
    causa: 'Um componente filho chama um `setState` do pai **durante** o próprio render, em vez de dentro de um evento ou `useEffect`.',
    debugar: ['A mensagem cita os dois componentes. Procure no filho uma chamada de função do pai solta no corpo.'],
    correcao: {
      descricao: 'Mova a chamada para um efeito ou evento:',
      codigo: `useEffect(() => {
  onCarregou(dados)
}, [dados])`,
    },
  },
  {
    id: 'react-hydration',
    linguagem: 'React',
    titulo: 'Erro de hidratação (SSR)',
    padroes: [/Hydration failed/i, /Text content does not match server-rendered HTML/i, /hydrat/i],
    causa:
      'O HTML gerado no servidor ficou diferente do que o React gerou no navegador. Causas comuns: `Date.now()`/`Math.random()` no render, uso de `window`/`localStorage` no render, ou HTML inválido (ex.: `<div>` dentro de `<p>`).',
    debugar: [
      'Procure valores que mudam entre servidor e cliente (datas, aleatórios, `window`).',
      'Confira se há tags aninhadas inválidas (`<p><div>`, `<a><a>`).',
    ],
    correcao: { descricao: 'Mova o que depende do navegador para um `useEffect` e corrija o HTML inválido.' },
  },

  // ──────────────────────────────── Node ────────────────────────────────
  {
    id: 'node-module-not-found',
    linguagem: 'Node.js',
    titulo: 'Módulo não encontrado',
    padroes: [
      /Cannot find module '(?<mod>[^']+)'/i,
      /Module not found: (?:Error: )?Can't resolve '(?<mod>[^']+)'/i,
      /ERR_MODULE_NOT_FOUND/i,
      /Failed to resolve import "(?<mod>[^"]+)"/i,
    ],
    causa:
      'O import/require de `{mod|um módulo}` não foi encontrado. Se for um pacote, ele não está instalado. Se for um caminho (`./...`), o caminho, a extensão ou as maiúsculas/minúsculas estão errados.',
    debugar: [
      'Se `{mod|o módulo}` é um pacote npm: rode `npm install {mod|nome-do-pacote}` e confira o `package.json`.',
      'Se é caminho relativo: confira pasta, nome e maiúsculas (Windows ignora maiúsculas, mas o deploy em Linux não).',
      'Em ESM puro no Node, imports relativos precisam da extensão: `./util.js`.',
      'Se nada resolver: apague `node_modules` e `package-lock.json` e rode `npm install`.',
    ],
    correcao: {
      descricao: 'Instale ou corrija o caminho:',
      codigo: `npm install nome-do-pacote

// caminho relativo
import { soma } from './utils/soma.js'`,
    },
  },
  {
    id: 'node-eaddrinuse',
    linguagem: 'Node.js',
    titulo: 'Porta já está em uso',
    padroes: [/EADDRINUSE.*?:(?<porta>\d+)/i, /EADDRINUSE/i, /address already in use/i],
    causa: 'Outro processo já está usando a porta {porta|que o servidor tentou abrir}. Geralmente é outra instância do mesmo servidor que ficou aberta.',
    debugar: [
      'Feche os outros terminais onde o servidor está rodando.',
      'No Windows: `netstat -ano | findstr :{porta|3000}` mostra o PID que usa a porta.',
    ],
    correcao: {
      descricao: 'Encerre o processo ou use outra porta:',
      codigo: `netstat -ano | findstr :{porta|3000}
taskkill /PID <pid> /F`,
    },
  },
  {
    id: 'node-econnrefused',
    linguagem: 'Node.js',
    titulo: 'Conexão recusada',
    padroes: [/ECONNREFUSED(?: (?<destino>[\d.:a-z]+))?/i],
    causa: 'Nada está escutando em `{destino|endereço/porta}`. O serviço (API, banco, Redis...) não está rodando, ou o host/porta estão errados.',
    debugar: [
      'Confira se o serviço de destino está de pé (ex.: o banco subiu? o container do Docker está rodando?).',
      'Confira host e porta nas variáveis de ambiente / `.env`.',
      'Dentro do Docker, `localhost` aponta para o próprio container, não para a sua máquina.',
    ],
    correcao: { descricao: 'Suba o serviço ou corrija o endereço na configuração.' },
  },
  {
    id: 'node-require-esm',
    linguagem: 'Node.js',
    titulo: 'Misturando CommonJS e ES Modules',
    padroes: [
      /require is not defined in ES module scope/i,
      /Cannot use import statement outside a module/i,
      /__dirname is not defined/i,
      /ERR_REQUIRE_ESM/i,
    ],
    causa:
      'O projeto mistura os dois sistemas de módulos. Com `"type": "module"` no `package.json`, use `import`. Sem isso, o Node espera `require`.',
    debugar: [
      'Abra o `package.json` e veja se existe `"type": "module"`.',
      'Veja a extensão do arquivo: `.mjs` é sempre ESM e `.cjs` é sempre CommonJS.',
    ],
    correcao: {
      descricao: 'Em ESM, use import e recrie o __dirname se precisar:',
      codigo: `import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))`,
    },
  },
  {
    id: 'npm-eresolve',
    linguagem: 'npm',
    titulo: 'Conflito de dependências no npm',
    padroes: [/ERESOLVE/i, /unable to resolve dependency tree/i, /Conflicting peer dependency/i],
    causa: 'Um pacote exige uma versão de outro pacote (peer dependency) diferente da que está instalada, por exemplo uma lib que só aceita React 18 num projeto com React 19.',
    debugar: [
      'Leia as linhas "Found:" e "Could not resolve dependency:": elas mostram qual pacote quer qual versão.',
      'Veja no npm/GitHub do pacote se há uma versão nova compatível.',
    ],
    correcao: {
      descricao: 'Atualize o pacote conflitante. Como último recurso:',
      codigo: `npm install nome-do-pacote@latest
# último recurso (ignora a checagem de peer deps):
npm install --legacy-peer-deps`,
    },
  },

  // ──────────────────────────────── Java ────────────────────────────────
  {
    id: 'java-npe',
    linguagem: 'Java',
    titulo: 'NullPointerException',
    padroes: [/java\.lang\.NullPointerException(?:: (?<detalhe>.+))?/, /\bNullPointerException\b/],
    causa:
      'Você chamou um método ou acessou um campo de uma referência que é `null`. Desde o Java 14 a mensagem diz exatamente qual: {detalhe|veja a linha "Cannot invoke ... because ... is null"}.',
    debugar: [
      'Leia a mensagem detalhada: o trecho `because "x" is null` diz qual variável é nula.',
      'Vá na primeira linha `at` que é do **seu** pacote (não `java.*`/`org.springframework.*`).',
      'Coloque um breakpoint ali e inspecione os valores, ou um `System.out.println`.',
      'Pergunte de onde esse valor veio: um `findBy` que não achou nada? Um `@Autowired` que não foi injetado? Um campo que nunca foi inicializado?',
    ],
    correcao: {
      descricao: 'Trate a ausência explicitamente:',
      codigo: `// Optional em vez de null
Usuario usuario = repository.findById(id)
    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Usuário não encontrado"));

// ou checagem explícita
if (pedido.getCliente() != null) { ... }

// Objects.requireNonNull para falhar cedo com mensagem clara
this.servico = Objects.requireNonNull(servico, "servico não pode ser null");`,
    },
  },
  {
    id: 'java-index-oob',
    linguagem: 'Java',
    titulo: 'Índice fora do limite',
    padroes: [
      /(?:ArrayIndexOutOfBounds|IndexOutOfBounds|StringIndexOutOfBounds)Exception(?:: (?:Index (?<indice>-?\d+) out of bounds for length (?<tamanho>\d+)|.*))?/,
    ],
    causa:
      'Você acessou a posição {indice|inválida} de um array/lista/String que tem tamanho {tamanho|menor}. Lembre que os índices vão de `0` até `tamanho - 1`.',
    debugar: [
      'Vá na linha indicada e veja qual índice está sendo usado.',
      'Em loops, confira se a condição é `i < lista.size()` (não `<=`).',
      'Se o tamanho é 0, a lista está vazia: veja por que ela não foi preenchida.',
    ],
    correcao: {
      descricao: 'Use `<` no loop, ou o for-each:',
      codigo: `for (int i = 0; i < lista.size(); i++) { ... }

for (Produto p : lista) { ... } // sem índice, sem erro`,
    },
  },
  {
    id: 'java-class-cast',
    linguagem: 'Java',
    titulo: 'ClassCastException',
    padroes: [/ClassCastException(?:: class (?<de>[\w.$]+) cannot be cast to class (?<para>[\w.$]+))?/],
    causa: 'Você fez um cast para `{para|um tipo}`, mas o objeto real é `{de|de outro tipo}`.',
    debugar: [
      'Imprima `obj.getClass()` antes do cast.',
      'Veja se você está usando tipos genéricos crus (`List` sem `<Tipo>`). Eles escondem esse erro até a execução.',
    ],
    correcao: {
      descricao: 'Cheque o tipo antes, com pattern matching:',
      codigo: `if (obj instanceof Cliente cliente) {
  cliente.getNome();
}`,
    },
  },
  {
    id: 'java-number-format',
    linguagem: 'Java',
    titulo: 'NumberFormatException',
    padroes: [/NumberFormatException(?:: For input string: "(?<valor>[^"]*)")?/],
    causa: 'Você tentou converter `"{valor|um texto}"` em número, mas ele não é um número válido (pode ter espaço, vírgula decimal, estar vazio ou ser `null`).',
    debugar: [
      'Veja exatamente qual texto chegou (a mensagem mostra entre aspas).',
      'Se vier de input do usuário/arquivo, faça `.trim()` e trate vírgula x ponto.',
    ],
    correcao: {
      descricao: 'Valide antes de converter:',
      codigo: `try {
  int idade = Integer.parseInt(texto.trim());
} catch (NumberFormatException e) {
  // trate entrada inválida
}`,
    },
  },
  {
    id: 'java-concurrent-mod',
    linguagem: 'Java',
    titulo: 'ConcurrentModificationException',
    padroes: [/ConcurrentModificationException/],
    causa: 'Você removeu ou adicionou itens numa coleção **enquanto** percorria ela com for-each.',
    debugar: ['Ache o for-each na linha indicada e veja se dentro dele há `lista.remove(...)` ou `lista.add(...)`.'],
    correcao: {
      descricao: 'Use removeIf ou um Iterator:',
      codigo: `lista.removeIf(p -> p.getEstoque() == 0);`,
    },
  },
  {
    id: 'java-stack-overflow',
    linguagem: 'Java',
    titulo: 'StackOverflowError',
    padroes: [/java\.lang\.StackOverflowError/],
    causa:
      'Recursão infinita. Em projetos Spring/JPA, a causa mais comum é um relacionamento bidirecional (`@OneToMany` ↔ `@ManyToOne`) sendo serializado para JSON, ou `toString`/`hashCode` do Lombok chamando um ao outro.',
    debugar: [
      'Na stack trace, veja quais métodos se repetem.',
      'Se aparecem `toString`, `hashCode` ou Jackson (`serialize`), é relacionamento bidirecional.',
    ],
    correcao: {
      descricao: 'Quebre o ciclo (ou devolva DTOs em vez de entidades):',
      codigo: `@OneToMany(mappedBy = "cliente")
@JsonManagedReference
private List<Pedido> pedidos;

@ManyToOne
@JsonBackReference
private Cliente cliente;

// Lombok: exclua o campo do toString/equals
@ToString.Exclude
@EqualsAndHashCode.Exclude`,
    },
  },
  {
    id: 'java-oom',
    linguagem: 'Java',
    titulo: 'OutOfMemoryError',
    padroes: [/java\.lang\.OutOfMemoryError(?:: (?<tipo>.+))?/],
    causa: 'A JVM ficou sem memória ({tipo|heap}). Pode ser um vazamento (coleção que só cresce), carregar dados demais de uma vez (ex.: `findAll()` numa tabela enorme) ou heap pequeno demais.',
    debugar: [
      'Veja se algum código carrega muitos registros de uma vez ou guarda objetos numa coleção estática.',
      'Use o VisualVM ou o `-XX:+HeapDumpOnOutOfMemoryError` para ver o que ocupa a memória.',
    ],
    correcao: { descricao: 'Pagine as consultas (`Pageable`), libere referências e, se for o caso, aumente o heap com `-Xmx`.' },
  },
  {
    id: 'java-cannot-find-symbol',
    linguagem: 'Java',
    titulo: 'Erro de compilação: cannot find symbol',
    padroes: [/error: cannot find symbol/i, /cannot find symbol\s+symbol:\s+(?:variable|method|class) (?<simbolo>\w+)/i],
    causa: 'O compilador não encontrou `{simbolo|o símbolo}`: falta import, o nome está errado, o método não existe nessa classe, ou a dependência não está no `pom.xml`.',
    debugar: [
      'Confira a grafia e as maiúsculas.',
      'Veja se há `import` da classe.',
      'Se é getter/setter gerado pelo Lombok: confira se o Lombok está no pom e com annotation processing ativo.',
    ],
    correcao: { descricao: 'Adicione o import ou a dependência, ou corrija o nome.' },
  },

  // ──────────────────────────── Spring Boot ────────────────────────────
  {
    id: 'spring-no-bean',
    linguagem: 'Spring Boot',
    titulo: 'Bean não encontrado para injeção',
    padroes: [
      /NoSuchBeanDefinitionException(?:: No qualifying bean of type '(?<tipo>[\w.$]+)')?/,
      /required a bean of type '(?<tipo>[\w.$]+)' that could not be found/,
      /UnsatisfiedDependencyException/,
    ],
    causa:
      'O Spring precisava injetar `{tipo|uma dependência}`, mas não existe nenhum bean desse tipo. A classe não tem `@Service`/`@Repository`/`@Component`, ou está num pacote fora do escaneamento (fora do pacote da classe `@SpringBootApplication`).',
    debugar: [
      'Procure no log a linha "required a bean of type ..." e veja qual classe falta.',
      'Confira se a implementação tem `@Service`, `@Component` ou `@Repository`.',
      'Confira se o pacote dela está **abaixo** do pacote da classe principal.',
      'Se é um `JpaRepository`, confira se a entidade tem `@Entity` e `@Id`.',
    ],
    correcao: {
      descricao: 'Anote a classe e mantenha-a dentro do pacote raiz:',
      codigo: `// com.loja.LojaApplication  (@SpringBootApplication)
// com.loja.service.ProdutoService certo: é escaneado
// com.outra.ProdutoService      errado: fora do pacote raiz

@Service
public class ProdutoService { ... }`,
    },
  },
  {
    id: 'spring-port-in-use',
    linguagem: 'Spring Boot',
    titulo: 'Porta 8080 em uso',
    padroes: [/Web server failed to start\. Port (?<porta>\d+) was already in use/i, /Port (?<porta>\d+) was already in use/i],
    causa: 'Já existe algo rodando na porta {porta|8080}, geralmente outra execução da própria aplicação que ficou aberta.',
    debugar: ['Pare a outra execução no IntelliJ/VS Code.', 'No Windows: `netstat -ano | findstr :{porta|8080}`.'],
    correcao: {
      descricao: 'Encerre o processo ou mude a porta:',
      codigo: `# application.properties
server.port=8081`,
    },
  },
  {
    id: 'spring-datasource',
    linguagem: 'Spring Boot',
    titulo: 'Falha ao configurar o DataSource',
    padroes: [/Failed to configure a DataSource/i, /'url' attribute is not specified/i],
    causa: 'Você tem uma dependência de banco (JPA/JDBC) no projeto, mas não configurou a URL do banco, ou o driver não está no classpath.',
    debugar: [
      'Confira o `application.properties`/`.yml`: existe `spring.datasource.url`?',
      'Se usa um profile (`application-dev.properties`), veja se o profile está ativo.',
      'Confira se o driver (`postgresql`, `mysql-connector-j`, `h2`) está no `pom.xml`.',
    ],
    correcao: {
      descricao: 'Configure o banco:',
      codigo: `spring.datasource.url=jdbc:postgresql://localhost:5432/loja
spring.datasource.username=postgres
spring.datasource.password=postgres
spring.jpa.hibernate.ddl-auto=update`,
    },
  },
  {
    id: 'spring-lazy-init',
    linguagem: 'Spring Boot',
    titulo: 'LazyInitializationException',
    padroes: [/LazyInitializationException/, /could not initialize proxy - no Session/i],
    causa: 'Você acessou uma coleção/relacionamento `LAZY` depois que a sessão do Hibernate foi fechada (ex.: ao serializar a entidade no controller).',
    debugar: [
      'Veja qual relacionamento a mensagem cita.',
      'Confira se a entidade está sendo devolvida direto no controller (o Jackson tenta ler tudo).',
    ],
    correcao: {
      descricao: 'Busque o que precisa na consulta e devolva DTO:',
      codigo: `@Query("select c from Cliente c join fetch c.pedidos where c.id = :id")
Optional<Cliente> buscarComPedidos(Long id);`,
    },
  },
  {
    id: 'spring-whitelabel',
    linguagem: 'Spring Boot',
    titulo: 'Whitelabel Error Page / 404',
    padroes: [/Whitelabel Error Page/i, /No static resource/i, /NoResourceFoundException/],
    causa: 'Nenhum controller atende essa URL: o caminho ou o método HTTP estão errados, ou o controller não está sendo escaneado.',
    debugar: [
      'Compare a URL chamada com o `@RequestMapping` + `@GetMapping` do controller.',
      'Confira o método HTTP (GET x POST).',
      'Confira se o controller tem `@RestController` e está dentro do pacote raiz.',
    ],
    correcao: { descricao: 'Ajuste a URL/método ou o mapeamento do controller.' },
  },
  {
    id: 'http-415-400',
    linguagem: 'HTTP',
    titulo: 'Corpo da requisição inválido (400/415)',
    padroes: [/HttpMediaTypeNotSupportedException/, /Content-Type '.*' is not supported/i, /HttpMessageNotReadableException/, /Required request body is missing/i],
    causa: 'O backend não conseguiu ler o corpo da requisição: faltou o header `Content-Type: application/json`, o JSON está mal formado, ou os campos não batem com a classe Java.',
    debugar: [
      'No front, confira se o fetch envia `headers: { "Content-Type": "application/json" }` e `body: JSON.stringify(...)`.',
      'Compare os nomes dos campos do JSON com os da classe/record do `@RequestBody`.',
    ],
    correcao: {
      descricao: 'Envie JSON corretamente:',
      codigo: `await fetch('/api/produtos', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ nome, preco }),
})`,
    },
  },

  // ─────────────────────────────── Python ───────────────────────────────
  {
    id: 'py-module-not-found',
    linguagem: 'Python',
    titulo: 'ModuleNotFoundError',
    padroes: [/ModuleNotFoundError: No module named '(?<mod>[^']+)'/, /ImportError: cannot import name '(?<mod>[^']+)'/],
    causa: 'O módulo `{mod|importado}` não está instalado **no Python que está rodando o script**, ou o nome está errado. É comum instalar num ambiente e rodar em outro (venv x global).',
    debugar: [
      'Rode `python -m pip show {mod|nome}` com o **mesmo** `python` que executa o script.',
      'Confira se o venv está ativado (o terminal mostra `(venv)`).',
      'Alguns pacotes têm nome diferente no pip (ex.: `import cv2` → `pip install opencv-python`).',
    ],
    correcao: {
      descricao: 'Instale no ambiente certo:',
      codigo: `python -m venv venv
venv\\Scripts\\activate
python -m pip install {mod|nome-do-pacote}`,
    },
  },
  {
    id: 'py-nonetype',
    linguagem: 'Python',
    titulo: 'Operação em None',
    padroes: [
      /'NoneType' object (?:is not subscriptable|is not iterable|is not callable|has no attribute '(?<attr>[^']+)')/,
    ],
    causa: 'Uma variável que você esperava ter valor é `None`. Normalmente uma função não tem `return` (e devolve `None`), ou uma busca não encontrou nada.',
    debugar: [
      'Na linha indicada, ache a variável e imprima `print(repr(variavel))` antes.',
      'Veja a função que gerou esse valor: ela tem `return` em todos os caminhos?',
      'Métodos como `lista.sort()` e `lista.append()` devolvem `None`. Não faça `lista = lista.sort()`.',
    ],
    correcao: {
      descricao: 'Garanta o retorno ou trate o None:',
      codigo: `usuario = buscar_usuario(id)
if usuario is None:
    raise ValueError(f"Usuário {id} não encontrado")
print(usuario["nome"])`,
    },
  },
  {
    id: 'py-key-error',
    linguagem: 'Python',
    titulo: 'KeyError',
    padroes: [/KeyError: (?<chave>.+)/],
    causa: 'A chave {chave|acessada} não existe no dicionário.',
    debugar: ['Imprima `dicionario.keys()` antes do acesso.', 'Confira maiúsculas, espaços e o tipo da chave (`1` ≠ `"1"`).'],
    correcao: {
      descricao: 'Use `.get` com valor padrão:',
      codigo: `nome = dados.get("nome", "Sem nome")`,
    },
  },
  {
    id: 'py-index-error',
    linguagem: 'Python',
    titulo: 'IndexError',
    padroes: [/IndexError: (?:list|tuple|string) index out of range/],
    causa: 'Você acessou uma posição que não existe na lista (lembre que começa em 0 e que a lista pode estar vazia).',
    debugar: ['Imprima `len(lista)` e o índice usado.', 'Veja se a lista foi preenchida como esperado.'],
    correcao: { descricao: 'Itere direto (`for item in lista`) ou cheque `if lista:` antes de acessar `lista[0]`.' },
  },
  {
    id: 'py-attribute',
    linguagem: 'Python',
    titulo: 'AttributeError',
    padroes: [/AttributeError: '(?<tipo>\w+)' object has no attribute '(?<attr>[^']+)'/],
    causa: 'Objetos do tipo `{tipo|esse}` não têm `{attr|esse atributo}`. Ou o nome está errado, ou a variável tem um tipo diferente do que você pensa.',
    debugar: ['Imprima `type(obj)` e `dir(obj)`.', 'Se o tipo é inesperado, volte e veja onde a variável recebeu esse valor.'],
    correcao: { descricao: 'Corrija o nome do atributo ou o tipo do objeto.' },
  },
  {
    id: 'py-type-error',
    linguagem: 'Python',
    titulo: 'TypeError de tipos incompatíveis',
    padroes: [/TypeError: (?:can only concatenate|unsupported operand type|can't multiply sequence|must be str, not)/],
    causa: 'Você misturou tipos numa operação, por exemplo somou texto com número. `input()` sempre devolve `str`.',
    debugar: ['Imprima `type(a), type(b)` dos dois lados da operação.'],
    correcao: {
      descricao: 'Converta explicitamente:',
      codigo: `idade = int(input("Idade: "))
print("Idade: " + str(idade))
print(f"Idade: {idade}")  # melhor`,
    },
  },
  {
    id: 'py-indentation',
    linguagem: 'Python',
    titulo: 'Erro de indentação',
    padroes: [/IndentationError/, /TabError/, /unexpected indent/i, /expected an indented block/i],
    causa: 'A indentação está inconsistente: espaços misturados com tab, um bloco vazio depois de `:` ou uma linha com recuo a mais.',
    debugar: ['No VS Code, ative "Render Whitespace" para ver tabs x espaços.', 'Use "Convert Indentation to Spaces".'],
    correcao: { descricao: 'Use sempre 4 espaços e coloque `pass` em blocos vazios.' },
  },
  {
    id: 'py-unbound',
    linguagem: 'Python',
    titulo: 'UnboundLocalError',
    padroes: [/UnboundLocalError/, /local variable '(?<nome>\w+)' referenced before assignment/, /cannot access local variable '(?<nome>\w+)'/],
    causa: '`{nome|A variável}` é atribuída dentro da função, o que a torna local, mas foi lida antes dessa atribuição. Também acontece quando ela só é definida dentro de um `if` que não executou.',
    debugar: ['Veja se existe uma variável global com o mesmo nome.', 'Veja se a variável só recebe valor dentro de `if`/`try`.'],
    correcao: { descricao: 'Inicialize a variável no começo da função ou passe o valor como parâmetro.' },
  },
  {
    id: 'py-zero-div',
    linguagem: 'Python',
    titulo: 'Divisão por zero',
    padroes: [/ZeroDivisionError/],
    causa: 'O divisor foi 0, geralmente uma contagem/lista vazia usada para calcular média.',
    debugar: ['Imprima o divisor antes da conta e descubra por que ele é 0.'],
    correcao: { descricao: 'Trate o caso vazio:', codigo: `media = soma / len(notas) if notas else 0` },
  },

  // ──────────────────────────────── SQL ────────────────────────────────
  {
    id: 'sql-duplicate',
    linguagem: 'SQL',
    titulo: 'Chave duplicada',
    padroes: [/duplicate key value violates unique constraint "?(?<constraint>[^"\s]+)"?/i, /Duplicate entry '(?<valor>[^']*)' for key/i, /UNIQUE constraint failed/i],
    causa: 'Você tentou inserir um valor que já existe numa coluna única ({constraint|chave primária ou unique}).',
    debugar: ['Veja qual valor já existe com um `SELECT`.', 'Se a chave é gerada, a sequence do banco pode estar dessincronizada (comum depois de inserts manuais).'],
    correcao: { descricao: 'Cheque a existência antes de inserir, ou trate a exceção e devolva 409 Conflict.' },
  },
  {
    id: 'sql-no-relation',
    linguagem: 'SQL',
    titulo: 'Tabela/coluna não existe',
    padroes: [/relation "(?<nome>[^"]+)" does not exist/i, /Table '(?<nome>[^']+)' doesn't exist/i, /no such table: (?<nome>\w+)/i, /column "(?<nome>[^"]+)" does not exist/i, /Unknown column '(?<nome>[^']+)'/i],
    causa: '`{nome|A tabela/coluna}` não existe no banco conectado: o nome está errado, a migration não rodou ou você está conectado no banco/schema errado.',
    debugar: [
      'Confira em qual banco a aplicação está conectada.',
      'No Postgres, nomes com maiúsculas precisam de aspas. O JPA converte `nomeCompleto` para `nome_completo`.',
      'Confira se as migrations (Flyway/Liquibase) ou o `ddl-auto` rodaram.',
    ],
    correcao: { descricao: 'Crie a tabela/coluna (migration) ou corrija o nome no mapeamento.' },
  },

  // ──────────────────────────────── Git ────────────────────────────────
  {
    id: 'git-rejected',
    linguagem: 'Git',
    titulo: 'Push rejeitado',
    padroes: [/\[rejected\].*\((?:fetch first|non-fast-forward)\)/i, /Updates were rejected because the (?:remote|tip)/i],
    causa: 'O repositório remoto tem commits que você não tem localmente. O Git não deixa o push sobrescrever esses commits.',
    debugar: ['Rode `git status` e `git log --oneline origin/main..main` para comparar.'],
    correcao: {
      descricao: 'Traga as mudanças e depois envie:',
      codigo: `git pull --rebase
# resolva conflitos se houver
git push`,
    },
  },
  {
    id: 'git-conflict',
    linguagem: 'Git',
    titulo: 'Conflito de merge',
    padroes: [/CONFLICT \(content\): Merge conflict in (?<arquivo>\S+)/i, /Automatic merge failed/i],
    causa: 'Você e outra pessoa (ou outra branch) mudaram as mesmas linhas de {arquivo|um arquivo}, e o Git não sabe qual versão manter.',
    debugar: ['`git status` lista os arquivos em conflito.', 'Procure por `<<<<<<<`, `=======` e `>>>>>>>` nos arquivos.'],
    correcao: {
      descricao: 'Escolha o conteúdo certo, remova os marcadores e finalize:',
      codigo: `git add {arquivo|arquivo-resolvido}
git commit   # ou: git rebase --continue`,
    },
  },
  {
    id: 'git-not-repo',
    linguagem: 'Git',
    titulo: 'Não é um repositório Git',
    padroes: [/fatal: not a git repository/i],
    causa: 'O comando foi rodado numa pasta que não tem `.git` (nem nas pastas acima).',
    debugar: ['Confira a pasta atual com `pwd`/`cd`.'],
    correcao: { descricao: 'Entre na pasta do projeto ou crie o repositório com `git init`.' },
  },
]
