// Ícones de contorno, 16px, traço 1.5. Herdam a cor do texto.
const base = { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }

export const IconeExplicar = () => (
  <svg {...base}><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" /><path d="M8 5.5v2M8 9.2v.1" /></svg>
)
export const IconeCodigo = () => (
  <svg {...base}><path d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5" /></svg>
)
export const IconeHistorico = () => (
  <svg {...base}><circle cx="8" cy="8" r="5.5" /><path d="M8 5v3l2 1.5" /></svg>
)
export const IconeBase = () => (
  <svg {...base}><path d="M3 2.5h7.5a2 2 0 0 1 2 2v9H5a2 2 0 0 1-2-2z" /><path d="M3 11.5a2 2 0 0 1 2-2h7.5" /></svg>
)
export const IconeIA = () => (
  <svg {...base}><rect x="4" y="4" width="8" height="8" rx="1.5" /><path d="M6.5 1.5V4M9.5 1.5V4M6.5 12v2.5M9.5 12v2.5M1.5 6.5H4M1.5 9.5H4M12 6.5h2.5M12 9.5h2.5" /></svg>
)
export const IconeSol = () => (
  <svg {...base}><circle cx="8" cy="8" r="2.75" /><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1.06 1.06M11.54 11.54l1.06 1.06M3.4 12.6l1.06-1.06M11.54 4.46l1.06-1.06" /></svg>
)
export const IconeLua = () => (
  <svg {...base}><path d="M13.5 9.5A5.5 5.5 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7z" /></svg>
)
export const IconeMenu = () => (
  <svg {...base}><path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" /></svg>
)
export const IconeFechar = () => (
  <svg {...base}><path d="M4 4l8 8M12 4l-8 8" /></svg>
)
export const IconeCopiar = () => (
  <svg {...base} width="14" height="14"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" /><path d="M10.5 5.5v-2a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2" /></svg>
)
export const IconeCheck = () => (
  <svg {...base} width="12" height="12" viewBox="0 0 12 12" strokeWidth="2"><path d="M2.5 6.5l2.2 2.2 4.8-5" /></svg>
)

export const Marca = () => (
  <img className="marca" src={`${import.meta.env.BASE_URL}favicon.svg`} width="28" height="28" alt="" />
)
