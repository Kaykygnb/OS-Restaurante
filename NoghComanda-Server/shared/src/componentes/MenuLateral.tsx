import { useEffect, useRef, useState, type ReactNode } from 'react'
import './MenuLateral.css'

export type ItemMenu = {
  id: string
  label: string
  icon: string
  /** Agrupa itens no menu (ex.: Hoje, Casa). */
  grupo?: string
}

type MenuLateralProps = {
  itens: ItemMenu[]
  ativo: string
  onNavegar: (id: string) => void
  onSair?: () => void
  titulo?: string
  subtitulo?: string
  /** Ícone ao lado do nome. Sem isso, mostra as iniciais. */
  logoSrc?: string
  siteUrl?: string
  rodape?: ReactNode
}

const STORAGE_KEY = 'os-menu-colapsado'

function IconeMenu({ id, fallback }: { id: string; fallback: string }) {
  const props = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.85,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  }

  switch (id) {
    case 'home':
      return (
        <svg {...props}>
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5.5 9.5V20a1 1 0 0 0 1 1h4v-6h3v6h4a1 1 0 0 0 1-1V9.5" />
        </svg>
      )
    case 'vendas':
      return (
        <svg {...props}>
          <path d="M6 3h12a1 1 0 0 1 1 1v17l-3-2-2 2-2-2-2 2-2-2-3 2V4a1 1 0 0 1 1-1Z" />
          <path d="M9 8h6" />
          <path d="M9 12h6" />
          <path d="M9 16h3.5" />
        </svg>
      )
    case 'pdv':
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 9h18" />
          <path d="M8 13h3" />
          <path d="M13 13h3" />
          <path d="M8 16h8" />
        </svg>
      )
    case 'caixas':
      return (
        <svg {...props}>
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path d="M6 9h12" />
          <path d="M8 13h8" />
          <path d="M9 19v2" />
          <path d="M15 19v2" />
          <path d="M7 21h10" />
        </svg>
      )
    case 'cardapio':
      return (
        <svg {...props}>
          <path d="M4 6.5h16" />
          <path d="M4 12h16" />
          <path d="M4 17.5h11" />
          <circle cx="19" cy="17.5" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      )
    case 'estoque':
      return (
        <svg {...props}>
          <path d="M3 7h18v12H3z" />
          <path d="M3 7l9-4 9 4" />
          <path d="M8 12h8" />
          <path d="M8 16h5" />
        </svg>
      )
    case 'usuarios':
      return (
        <svg {...props}>
          <circle cx="9.5" cy="8" r="3.5" />
          <path d="M3.5 19.5a6 6 0 0 1 12 0" />
          <path d="M16.5 6.5a2.75 2.75 0 0 1 0 5" />
          <path d="M17.5 14.5a4.5 4.5 0 0 1 3.5 4.5" />
        </svg>
      )
    case 'perfil':
      return (
        <svg {...props}>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 19.5a7 7 0 0 1 14 0" />
        </svg>
      )
    case 'configuracoes':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="3.2" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.08a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </svg>
      )
    default:
      return <span aria-hidden="true">{fallback}</span>
  }
}

function IconeSidebar({ colapsado }: { colapsado: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <path d="M9 4v16" />
      {colapsado ? (
        <path d="m13 9.5 2.5 2.5-2.5 2.5" />
      ) : (
        <path d="m15.5 9.5-2.5 2.5 2.5 2.5" />
      )}
    </svg>
  )
}

export default function MenuLateral({
  itens,
  ativo,
  onNavegar,
  onSair,
  titulo = 'Nogh Comanda',
  subtitulo = 'nogh.tech',
  logoSrc,
  siteUrl = 'https://nogh.tech/',
  rodape,
}: MenuLateralProps) {
  const [colapsado, setColapsado] = useState(() => {
    try {
      const salvo = localStorage.getItem(STORAGE_KEY)
      if (salvo === '0') return false
      return true
    } catch {
      return true
    }
  })
  const [revelado, setRevelado] = useState(false)

  const itemAtivoRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, colapsado ? '1' : '0')
    } catch {
      /* ignore */
    }
  }, [colapsado])

  useEffect(() => {
    if (typeof window === 'undefined' || window.innerWidth > 720) return
    itemAtivoRef.current?.scrollIntoView({
      inline: 'nearest',
      block: 'nearest',
      behavior: 'smooth',
    })
  }, [ativo])

  const iniciais =
    titulo
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'NC'

  return (
    <aside
      className={`menu-lateral${colapsado ? ' colapsado' : ''}${
        colapsado && revelado ? ' revelado' : ''
      }`}
      aria-label="Menu principal"
      onMouseEnter={() => {
        if (colapsado && window.innerWidth > 720) setRevelado(true)
      }}
      onMouseLeave={() => setRevelado(false)}
    >
      <div className="menu-lateral-topo">
        <div className="menu-lateral-marca">
          {logoSrc ? (
            <img
              className="menu-lateral-logo menu-lateral-logo-img"
              src={logoSrc}
              alt=""
            />
          ) : (
            <span className="menu-lateral-logo" aria-hidden="true">
              {iniciais}
            </span>
          )}
          <div className="menu-lateral-marca-texto">
            <span className="menu-lateral-titulo">{titulo}</span>
            <span className="menu-lateral-subtitulo">{subtitulo}</span>
          </div>
        </div>
        <button
          type="button"
          className="menu-lateral-toggle"
          onClick={() => {
            setRevelado(false)
            setColapsado((v) => !v)
          }}
          aria-expanded={!colapsado}
          aria-label={colapsado ? 'Fixar menu aberto' : 'Recolher menu'}
          title={colapsado ? 'Fixar menu aberto' : 'Recolher menu'}
        >
          <IconeSidebar colapsado={colapsado} />
        </button>
      </div>

      <nav className="menu-lateral-nav">
        {itens.map((item, index) => {
          const selecionado = item.id === ativo
          const grupoNovo =
            item.grupo && item.grupo !== itens[index - 1]?.grupo
          return (
            <span key={item.id} className="menu-lateral-entrada">
              {grupoNovo ? (
                <span className="menu-lateral-secao">{item.grupo}</span>
              ) : null}
            <button
              ref={selecionado ? itemAtivoRef : undefined}
              type="button"
              className={`menu-lateral-item${selecionado ? ' ativo' : ''}`}
              onClick={() => {
                setRevelado(false)
                onNavegar(item.id)
              }}
              aria-current={selecionado ? 'page' : undefined}
              data-tooltip={colapsado && !revelado ? item.label : undefined}
            >
              <span className="menu-lateral-icon" aria-hidden="true">
                <IconeMenu id={item.id} fallback={item.icon} />
              </span>
              <span className="menu-lateral-label">{item.label}</span>
            </button>
            </span>
          )
        })}
      </nav>

      {onSair ? (
        <button
          type="button"
          className="menu-lateral-sair-mobile"
          onClick={onSair}
          aria-label="Sair"
          title="Sair"
        >
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
        </button>
      ) : null}

      <div className="menu-lateral-rodape">
        {rodape}
        {onSair ? (
          <button
            type="button"
            className="menu-lateral-sair-colapsado"
            onClick={onSair}
            aria-label="Sair"
            data-tooltip="Sair"
          >
            <span className="menu-lateral-icon" aria-hidden="true">
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </span>
          </button>
        ) : null}
        {siteUrl ? (
          <a
            href={siteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="menu-lateral-link"
            aria-label="Site oficial Nogh (abre em nova aba)"
            data-tooltip={colapsado ? 'nogh.tech' : undefined}
          >
            <span className="menu-lateral-icon" aria-hidden="true">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.85"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 4h6v6" />
                <path d="M10 14 20 4" />
                <path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" />
              </svg>
            </span>
            <span className="menu-lateral-label">nogh.tech</span>
          </a>
        ) : null}
      </div>
    </aside>
  )
}
