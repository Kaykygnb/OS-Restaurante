import { useEffect, useState } from 'react'
import './MenuLateral.css'

export type ItemMenu = {
  id: string
  label: string
  icon: string
}

type MenuLateralProps = {
  itens: ItemMenu[]
  ativo: string
  onNavegar: (id: string) => void
  titulo?: string
}

const STORAGE_KEY = 'os-menu-colapsado'

export default function MenuLateral({
  itens,
  ativo,
  onNavegar,
  titulo = 'OS Restaurante',
}: MenuLateralProps) {
  const [colapsado, setColapsado] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, colapsado ? '1' : '0')
    } catch {
      /* ignore */
    }
  }, [colapsado])

  return (
    <aside
      className={`menu-lateral${colapsado ? ' colapsado' : ''}`}
      aria-label="Menu principal"
    >
      <div className="menu-lateral-topo">
        {!colapsado ? (
          <span className="menu-lateral-titulo">{titulo}</span>
        ) : (
          <span className="menu-lateral-titulo-curto" aria-hidden="true">
            OS
          </span>
        )}
        <button
          type="button"
          className="menu-lateral-toggle"
          onClick={() => setColapsado((v) => !v)}
          aria-expanded={!colapsado}
          aria-label={colapsado ? 'Expandir menu' : 'Recolher menu'}
          title={colapsado ? 'Expandir' : 'Recolher'}
        >
          {colapsado ? '»' : '«'}
        </button>
      </div>

      <nav className="menu-lateral-nav">
        {itens.map((item) => {
          const selecionado = item.id === ativo
          return (
            <button
              key={item.id}
              type="button"
              className={`menu-lateral-item${selecionado ? ' ativo' : ''}`}
              onClick={() => onNavegar(item.id)}
              aria-current={selecionado ? 'page' : undefined}
              title={colapsado ? item.label : undefined}
            >
              <span className="menu-lateral-icon" aria-hidden="true">
                {item.icon}
              </span>
              {!colapsado ? (
                <span className="menu-lateral-label">{item.label}</span>
              ) : (
                <span className="sr-only">{item.label}</span>
              )}
            </button>
          )
        })}
      </nav>
    </aside>
  )
}
