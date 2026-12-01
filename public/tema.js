// Aplica o tema antes da página pintar, para o modo escuro não piscar branco.
// Fica num arquivo (e não inline no HTML) porque a CSP só aceita scripts do próprio app.
// A escolha feita no botão vale; sem escolha, segue o tema do sistema.
;(function () {
  var salvo = null
  try {
    salvo = localStorage.getItem('explicador:tema')
  } catch (e) {
    /* navegação privada sem localStorage: segue o sistema */
  }
  var escuro = salvo ? salvo === 'escuro' : window.matchMedia('(prefers-color-scheme: dark)').matches
  document.documentElement.dataset.tema = escuro ? 'escuro' : 'claro'
})()
