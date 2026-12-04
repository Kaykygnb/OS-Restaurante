import { useState } from 'react'
import Conexoes from './configuracoes/Conexoes'
import Documentos from './configuracoes/Documentos'
import Fiscal from './configuracoes/Fiscal'
import Impressoras from './configuracoes/Impressoras'
import Mesas from './configuracoes/Mesas'
import ModeloNota from './configuracoes/ModeloNota'
import Operacao from './configuracoes/Operacao'
import './Configuracoes.css'

type AbaCfg =
  | 'operacao'
  | 'fiscal'
  | 'mesas'
  | 'impressoras'
  | 'documentos'
  | 'nota'
  | 'conexoes'

type Props = {
  /** Aba inicial (ex.: menu Electron → Conexões) */
  abaInicial?: AbaCfg
}

export default function Configuracoes({ abaInicial = 'operacao' }: Props) {
  const [aba, setAba] = useState<AbaCfg>(abaInicial)

  return (
    <div className="config-page">
      <header className="config-topo">
        <div>
          <h1>Configurações</h1>
          <p>Canais, fiscal NFC-e, mesas, impressão, documentos e rede.</p>
        </div>
      </header>

      <nav className="config-abas" aria-label="Seções de configurações">
        <button
          type="button"
          className={aba === 'operacao' ? 'ativa' : ''}
          aria-pressed={aba === 'operacao'}
          onClick={() => setAba('operacao')}
        >
          Operação
        </button>
        <button
          type="button"
          className={aba === 'fiscal' ? 'ativa' : ''}
          aria-pressed={aba === 'fiscal'}
          onClick={() => setAba('fiscal')}
        >
          Fiscal
        </button>
        <button
          type="button"
          className={aba === 'mesas' ? 'ativa' : ''}
          aria-pressed={aba === 'mesas'}
          onClick={() => setAba('mesas')}
        >
          Mesas
        </button>
        <button
          type="button"
          className={aba === 'impressoras' ? 'ativa' : ''}
          aria-pressed={aba === 'impressoras'}
          onClick={() => setAba('impressoras')}
        >
          Impressoras
        </button>
        <button
          type="button"
          className={aba === 'documentos' ? 'ativa' : ''}
          aria-pressed={aba === 'documentos'}
          onClick={() => setAba('documentos')}
        >
          Documentos
        </button>
        <button
          type="button"
          className={aba === 'nota' ? 'ativa' : ''}
          aria-pressed={aba === 'nota'}
          onClick={() => setAba('nota')}
        >
          Nota não fiscal
        </button>
        <button
          type="button"
          className={aba === 'conexoes' ? 'ativa' : ''}
          aria-pressed={aba === 'conexoes'}
          onClick={() => setAba('conexoes')}
        >
          Conexões
        </button>
      </nav>

      {aba === 'operacao' ? <Operacao /> : null}
      {aba === 'fiscal' ? <Fiscal /> : null}
      {aba === 'mesas' ? <Mesas /> : null}
      {aba === 'impressoras' ? <Impressoras /> : null}
      {aba === 'documentos' ? <Documentos /> : null}
      {aba === 'nota' ? <ModeloNota /> : null}
      {aba === 'conexoes' ? <Conexoes /> : null}
    </div>
  )
}
