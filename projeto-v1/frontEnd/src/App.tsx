import { useState } from 'react'
import MenuLateral, { type ItemMenu } from './componentes/MenuLateral'
import Cardapio from './pages/Cardapio'
import Estabelecimento from './pages/Estabelecimento'
import Home from './pages/Home'

const ITENS_MENU: ItemMenu[] = [
  { id: 'home', label: 'Início', icon: '⌂' },
  { id: 'cardapio', label: 'Catálogo', icon: '☰' },
  { id: 'estabelecimento', label: 'Estabelecimento', icon: '⚙' },
]

function App() {
  const [pagina, setPagina] = useState('cardapio')

  return (
    <div className="app-shell">
      <MenuLateral
        itens={ITENS_MENU}
        ativo={pagina}
        onNavegar={setPagina}
      />
      <main className="app-shell-conteudo">
        {pagina === 'home' ? <Home /> : null}
        {pagina === 'cardapio' ? <Cardapio /> : null}
        {pagina === 'estabelecimento' ? <Estabelecimento /> : null}
      </main>
    </div>
  )
}

export default App
