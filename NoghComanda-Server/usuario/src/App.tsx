import { useEffect, useMemo, useState } from 'react'
import type { UsuarioApi } from '@shared/api/usuarios'
import { buscarTurnoUsuario } from '@shared/api/caixas'
import { limparSessaoConta } from '@shared/auth/sessaoConta'
import {
  gravarSessaoOperador,
  limparSessaoOperador,
  lerSessaoOperador,
  temPermissaoOperador,
} from '@shared/auth/sessaoOperador'
import {
  gravarTurnoOperador,
  limparTurnoOperador,
  turnoDeSessao,
} from '@shared/auth/turnoOperador'
import AvatarUsuario from '@shared/componentes/AvatarUsuario'
import MenuLateral, { type ItemMenu } from '@shared/componentes/MenuLateral'
import Cardapio from '@shared/pages/Cardapio'
import Caixas from '@shared/pages/Caixas'
import Home from '@shared/pages/Home'
import LoginUsuario from '@shared/pages/LoginUsuario'
import MeuPerfil from '@shared/pages/MeuPerfil'
import Usuarios from '@shared/pages/Usuarios'
import Vendas from '@shared/pages/Vendas'
import '@shared/pages/LoginConta.css'

type ItemMenuOps = ItemMenu & { perm?: string }

const ITENS: ItemMenuOps[] = [
  { id: 'home', label: 'Início', icon: '⌂', perm: 'app.inicio', grupo: 'Hoje' },
  { id: 'pdv', label: 'PDV', icon: '▦', perm: 'app.pdv', grupo: 'Hoje' },
  { id: 'vendas', label: 'Vendas', icon: '◈', perm: 'app.vendas', grupo: 'Hoje' },
  { id: 'caixas', label: 'Caixas', icon: '▣', perm: 'app.caixa', grupo: 'Hoje' },
  { id: 'cardapio', label: 'Cardápio', icon: '☰', perm: 'app.catalogo', grupo: 'Casa' },
  { id: 'usuarios', label: 'Equipe', icon: '♟', perm: 'usuarios.ver', grupo: 'Casa' },
  { id: 'perfil', label: 'Meu perfil', icon: '☺', grupo: 'Casa' },
]

async function sincronizarTurno(usuarioId: number) {
  try {
    const s = await buscarTurnoUsuario(usuarioId)
    gravarTurnoOperador(turnoDeSessao(s))
  } catch (err) {
    // Sem turno (404) ou falha: limpa fantasma no aparelho
    limparTurnoOperador()
    if (
      err &&
      typeof err === 'object' &&
      'status' in err &&
      (err as { status?: number }).status === 401
    ) {
      limparSessaoOperador()
    }
  }
}

function App() {
  const [operador, setOperador] = useState<UsuarioApi | null>(() =>
    lerSessaoOperador(),
  )
  const [pagina, setPagina] = useState('home')

  useEffect(() => {
    limparSessaoConta()
  }, [])

  useEffect(() => {
    if (!operador) return
    void sincronizarTurno(operador.id)
  }, [operador])

  const menu = useMemo(() => {
    if (!operador) return [] as ItemMenu[]
    return ITENS.filter((i) => {
      if (!i.perm) return true
      if (temPermissaoOperador(operador, i.perm)) return true
      if (i.perm === 'app.pdv' && temPermissaoOperador(operador, 'app.vendas')) {
        return true
      }
      return false
    }).map(({ id, label, icon }) => ({ id, label, icon }))
  }, [operador])

  useEffect(() => {
    if (!menu.length) return
    if (!menu.some((i) => i.id === pagina)) setPagina(menu[0].id)
  }, [menu, pagina])

  const catalogoCaps = useMemo(
    () => ({
      criar: temPermissaoOperador(operador, 'catalogo.criar'),
      editar: temPermissaoOperador(operador, 'catalogo.editar'),
      excluir: temPermissaoOperador(operador, 'catalogo.excluir'),
    }),
    [operador],
  )

  const vendasCaps = useMemo(
    () => ({
      abrir: temPermissaoOperador(operador, 'vendas.abrir'),
      editar: temPermissaoOperador(operador, 'vendas.editar'),
      pagar: temPermissaoOperador(operador, 'vendas.pagar'),
      cancelarItem: temPermissaoOperador(operador, 'vendas.cancelar_item'),
      cancelarVenda: temPermissaoOperador(operador, 'vendas.cancelar_venda'),
    }),
    [operador],
  )

  function aoLogar(u: UsuarioApi) {
    limparSessaoConta()
    gravarSessaoOperador(u)
    setOperador(u)
    setPagina('home')
    void sincronizarTurno(u.id)
  }

  function aoAtualizar(u: UsuarioApi) {
    gravarSessaoOperador(u)
    setOperador(u)
  }

  function sair() {
    limparSessaoOperador()
    limparTurnoOperador()
    setOperador(null)
  }

  if (!operador) {
    return <LoginUsuario onSucesso={aoLogar} />
  }

  return (
    <div className="app-shell">
      <MenuLateral
        itens={menu}
        ativo={pagina}
        onNavegar={setPagina}
        onSair={sair}
        titulo="Nogh Comanda"
        subtitulo="Usuário"
        rodape={
          <div className="login-conta-user login-conta-user-ops">
            <button
              type="button"
              className="login-ops-perfil"
              onClick={() => setPagina('perfil')}
              title="Meu perfil"
            >
              <AvatarUsuario
                imageUrl={operador.imageUrl}
                nome={operador.nome}
                tamanho={36}
              />
              <span className="login-ops-texto">
                <strong>{operador.nome}</strong>
                <span>@{operador.login}</span>
              </span>
            </button>
            <button type="button" className="login-conta-sair" onClick={sair}>
              Sair
            </button>
          </div>
        }
      />
      <main className="app-shell-conteudo">
        {!menu.length ? (
          <div style={{ padding: 24, color: '#6b7280' }}>
            Nenhuma permissão de menu. Peça ao administrador para liberar o
            acesso.
          </div>
        ) : null}
        {pagina === 'home' && temPermissaoOperador(operador, 'app.inicio') ? (
          <Home onIr={setPagina} />
        ) : null}
        {pagina === 'pdv' &&
        (temPermissaoOperador(operador, 'app.pdv') ||
          temPermissaoOperador(operador, 'app.vendas')) ? (
          <Vendas key="pdv" inicioPdv caps={vendasCaps} />
        ) : null}
        {pagina === 'vendas' && temPermissaoOperador(operador, 'app.vendas') ? (
          <Vendas key="vendas" caps={vendasCaps} />
        ) : null}
        {pagina === 'caixas' && temPermissaoOperador(operador, 'app.caixa') ? (
          <Caixas
            onIr={setPagina}
            operadorLogado={operador}
            modoPainel="operador"
          />
        ) : null}
        {pagina === 'cardapio' &&
        temPermissaoOperador(operador, 'app.catalogo') ? (
          <Cardapio caps={catalogoCaps} />
        ) : null}
        {pagina === 'usuarios' &&
        temPermissaoOperador(operador, 'usuarios.ver') ? (
          <Usuarios
            caps={{
              restringir: true,
              criar: temPermissaoOperador(operador, 'usuarios.criar'),
              editar: temPermissaoOperador(operador, 'usuarios.editar'),
              excluir: temPermissaoOperador(operador, 'usuarios.excluir'),
              trocarSenha: temPermissaoOperador(
                operador,
                'usuarios.trocar_senha',
              ),
            }}
          />
        ) : null}
        {pagina === 'perfil' ? (
          <MeuPerfil usuario={operador} onAtualizado={aoAtualizar} />
        ) : null}
      </main>
    </div>
  )
}

export default App
