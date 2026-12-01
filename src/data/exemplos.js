// Erros de exemplo para experimentar o app sem precisar quebrar nada.
export const exemplos = [
  {
    nome: 'React: propriedade de undefined',
    texto: `Uncaught TypeError: Cannot read properties of undefined (reading 'map')
    at ListaProdutos (http://localhost:5173/src/components/ListaProdutos.jsx:14:22)
    at renderWithHooks (http://localhost:5173/node_modules/.vite/deps/react-dom_client.js:5654:24)
    at updateFunctionComponent (http://localhost:5173/node_modules/.vite/deps/react-dom_client.js:7475:21)`,
    codigo: `import { useEffect, useState } from 'react'

export default function ListaProdutos() {
  const [produtos, setProdutos] = useState()

  useEffect(() => {
    fetch('/api/produtos')
      .then(res => res.json())
      .then(dados => setProdutos(dados.itens))
  }, [])

  return (
    <ul>
      {produtos.map(p => (
        <li key={p.id}>{p.nome}</li>
      ))}
    </ul>
  )
}`,
  },
  {
    nome: 'Java: NullPointerException',
    texto: `Exception in thread "main" java.lang.NullPointerException: Cannot invoke "com.loja.model.Cliente.getEmail()" because "pedido.cliente" is null
\tat com.loja.service.PedidoService.enviarConfirmacao(PedidoService.java:42)
\tat com.loja.service.PedidoService.finalizar(PedidoService.java:27)
\tat com.loja.Main.main(Main.java:11)`,
  },
  {
    nome: 'Spring: bean não encontrado',
    texto: `***************************
APPLICATION FAILED TO START
***************************

Description:

Field produtoRepository in com.loja.service.ProdutoService required a bean of type 'com.loja.repository.ProdutoRepository' that could not be found.

Action:

Consider defining a bean of type 'com.loja.repository.ProdutoRepository' in your configuration.`,
  },
  {
    nome: 'fetch: JSON inválido',
    texto: `Uncaught (in promise) SyntaxError: Unexpected token '<', "<!DOCTYPE "... is not valid JSON
    at carregarPedidos (http://localhost:5173/src/api/pedidos.js:6:31)`,
  },
  {
    nome: 'Python: NoneType',
    texto: `Traceback (most recent call last):
  File "C:\\projetos\\notas\\main.py", line 21, in <module>
    print(media_da_turma(turma)["media"])
  File "C:\\projetos\\notas\\main.py", line 9, in media_da_turma
    return calcular(alunos)["resultado"]
TypeError: 'NoneType' object is not subscriptable`,
  },
  {
    nome: 'Erro que a base não conhece',
    texto: `Error: P1001: Can't reach database server at \`localhost\`:\`5432\`
Please make sure your database server is running at \`localhost\`:\`5432\`.
    at /app/node_modules/@prisma/client/runtime/library.js:123:9
    at async main (/app/src/seed.ts:4:3)`,
  },
]
