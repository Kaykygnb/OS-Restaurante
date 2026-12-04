import { useEffect, useState } from 'react'
import type { ContaApi } from '@shared/api/conta'
import {
  gravarSessaoConta,
  limparSessaoConta,
  lerSessaoConta,
} from '@shared/auth/sessaoConta'
import { limparSessaoOperador } from '@shared/auth/sessaoOperador'
import { limparTurnoOperador } from '@shared/auth/turnoOperador'
import MenuLateral, { type ItemMenu } from '@shared/componentes/MenuLateral'
import Cardapio from '@shared/pages/Cardapio'
import Configuracoes from '@shared/pages/Configuracoes'
import Caixas from '@shared/pages/Caixas'
import Estoque from '@shared/pages/Estoque'
import Home from '@shared/pages/Home'
import LoginConta from '@shared/pages/LoginConta'
import Usuarios from '@shared/pages/Usuarios'
import Vendas from '@shared/pages/Vendas'
import MonitorTurnos from './pages/MonitorTurnos'
import '@shared/pages/LoginConta.css'

const ITENS: ItemMenu[] = [
  { id: 'home', label: 'Início', icon: '⌂', grupo: 'Hoje' },
  { id: 'pdv', label: 'Turnos', icon: '▦', grupo: 'Hoje' },
  { id: 'vendas', label: 'Vendas', icon: '◈', grupo: 'Hoje' },
  { id: 'caixas', label: 'Caixas', icon: '▣', grupo: 'Hoje' },
  { id: 'cardapio', label: 'Cardápio', icon: '☰', grupo: 'Casa' },
  { id: 'estoque', label: 'Estoque', icon: '▤', grupo: 'Casa' },
  { id: 'usuarios', label: 'Equipe', icon: '♟', grupo: 'Casa' },
  { id: 'configuracoes', label: 'Ajustes', icon: '⚙', grupo: 'Casa' },
]

type NavDetail = {
  pagina?: string
  aba?: string
}

function App() {
  const [conta, setConta] = useState<ContaApi | null>(() => lerSessaoConta())
  const [pagina, setPagina] = useState('home')
  const [cfgAba, setCfgAba] = useState<
    | 'operacao'
    | 'fiscal'
    | 'mesas'
    | 'impressoras'
    | 'documentos'
    | 'nota'
    | 'conexoes'
  >('operacao')

  useEffect(() => {
    function onNav(ev: Event) {
      const detail = (ev as CustomEvent<NavDetail>).detail ?? {}
      if (detail.pagina) setPagina(detail.pagina)
      if (detail.aba === 'conexoes') {
        setCfgAba('conexoes')
        setPagina('configuracoes')
      }
    }
    window.addEventListener('nogh-navegar', onNav as EventListener)
    return () =>
      window.removeEventListener('nogh-navegar', onNav as EventListener)
  }, [])

  function aoLogar(c: ContaApi) {
    limparSessaoOperador()
    limparTurnoOperador()
    gravarSessaoConta(c)
    setConta(c)
    setPagina('home')
  }

  function sair() {
    limparSessaoConta()
    limparTurnoOperador()
    setConta(null)
  }

  if (!conta) {
    return <LoginConta onSucesso={aoLogar} />
  }

  return (
    <div className="app-shell">
      <MenuLateral
        itens={ITENS}
        ativo={pagina}
        onNavegar={(id) => {
          setPagina(id)
          if (id !== 'configuracoes') setCfgAba('operacao')
        }}
        onSair={sair}
        titulo="Nogh Comanda"
        subtitulo="Administrativo"
        logoSrc="/marca-server.png"
        rodape={
          <div className="login-conta-user">
            <strong>{conta.nome || 'Conta'}</strong>
            <span>{conta.email}</span>
            <button type="button" className="login-conta-sair" onClick={sair}>
              Sair
            </button>
          </div>
        }
      />
      <main className="app-shell-conteudo">
        {pagina === 'home' ? <Home onIr={setPagina} /> : null}
        {pagina === 'pdv' ? <MonitorTurnos /> : null}
        {pagina === 'vendas' ? <Vendas consulta /> : null}
        {pagina === 'caixas' ? <Caixas modoPainel="admin" /> : null}
        {pagina === 'cardapio' ? <Cardapio /> : null}
        {pagina === 'estoque' ? <Estoque /> : null}
        {pagina === 'usuarios' ? <Usuarios /> : null}
        {pagina === 'configuracoes' ? (
          <Configuracoes key={cfgAba} abaInicial={cfgAba} />
        ) : null}
      </main>
    </div>
  )
}

export default App
