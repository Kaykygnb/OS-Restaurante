import { useState, type ReactNode } from 'react'
import { FISCAL_VISIVEL } from '../recursos'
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

type Secao = {
  id: AbaCfg
  grupo: string
  titulo: string
  resumo: string
  icone: ReactNode
  conteudo: ReactNode
}

function Icone({ children }: { children: ReactNode }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export default function Configuracoes({ abaInicial = 'operacao' }: Props) {
  const inicial =
    !FISCAL_VISIVEL && abaInicial === 'fiscal' ? 'operacao' : abaInicial
  const [aberta, setAberta] = useState<AbaCfg | null>(inicial)

  const secoes: Secao[] = [
    {
      id: 'operacao',
      grupo: 'Atendimento',
      titulo: 'Como a casa atende',
      resumo: 'Mesa, balcão, entrega e retirada. O caminho do pedido fica recolhido aqui dentro.',
      icone: (
        <Icone>
          <path d="M4 7h16" />
          <path d="M4 12h10" />
          <path d="M4 17h7" />
          <path d="m15 15 2 2 4-4" />
        </Icone>
      ),
      conteudo: <Operacao />,
    },
    {
      id: 'mesas',
      grupo: 'Atendimento',
      titulo: 'Mesas do salão',
      resumo: 'Quantas mesas existem e quais estão livres ou ocupadas.',
      icone: (
        <Icone>
          <rect x="3" y="8" width="18" height="8" rx="1.5" />
          <path d="M6 16v3" />
          <path d="M18 16v3" />
        </Icone>
      ),
      conteudo: <Mesas />,
    },
    {
      id: 'impressoras',
      grupo: 'Impressão',
      titulo: 'Impressoras',
      resumo: 'Onde o pedido e o cupom saem: cozinha, bar ou caixa.',
      icone: (
        <Icone>
          <path d="M7 8V4h10v4" />
          <rect x="5" y="8" width="14" height="8" rx="1.5" />
          <path d="M7 16h10v4H7z" />
        </Icone>
      ),
      conteudo: <Impressoras />,
    },
    {
      id: 'documentos',
      grupo: 'Impressão',
      titulo: 'O que imprime sozinho',
      resumo: 'Se o cupom sai na hora, só quando pedir, ou nunca.',
      icone: (
        <Icone>
          <path d="M7 3h8l4 4v14H7z" />
          <path d="M15 3v4h4" />
          <path d="M9 13h6" />
          <path d="M9 17h4" />
        </Icone>
      ),
      conteudo: <Documentos />,
    },
    {
      id: 'nota',
      grupo: 'Impressão',
      titulo: 'Cupom do cliente',
      resumo: 'Texto do comprovante impresso. Não é nota fiscal.',
      icone: (
        <Icone>
          <path d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21z" />
          <path d="M9 8h6" />
          <path d="M9 12h6" />
        </Icone>
      ),
      conteudo: <ModeloNota />,
    },
    {
      id: 'conexoes',
      grupo: 'Rede',
      titulo: 'Celular no salão',
      resumo: 'QR para o app do operador na mesma rede. Porta e IPs ficam recolhidos.',
      icone: (
        <Icone>
          <rect x="8" y="3" width="8" height="14" rx="1.5" />
          <path d="M11 17h2" />
          <path d="M4 9a8 8 0 0 1 2.5-2.5" />
          <path d="M20 9a8 8 0 0 0-2.5-2.5" />
        </Icone>
      ),
      conteudo: <Conexoes />,
    },
  ]

  if (FISCAL_VISIVEL) {
    secoes.splice(2, 0, {
      id: 'fiscal',
      grupo: 'Atendimento',
      titulo: 'Nota fiscal',
      resumo: 'Dados da NFC-e. Só aparece quando a emissão estiver ligada.',
      icone: (
        <Icone>
          <path d="M12 3v18" />
          <path d="M7 8h10" />
          <path d="M7 16h10" />
        </Icone>
      ),
      conteudo: <Fiscal />,
    })
  }

  let grupoAtual = ''

  return (
    <div className="config-page">
      <header className="config-topo">
        <div>
          <h1>Ajustes</h1>
          <p>
            Cada bloco explica o que muda na casa. Abra só o que for usar —
            o resto fica recolhido.
          </p>
        </div>
      </header>

      <div className="cfg-lista">
        {secoes.map((secao) => {
          const mostraGrupo = secao.grupo !== grupoAtual
          grupoAtual = secao.grupo
          const abertaAgora = aberta === secao.id
          return (
            <div key={secao.id} className="cfg-item">
              {mostraGrupo ? (
                <p className="cfg-grupo">{secao.grupo}</p>
              ) : null}
              <section className={`cfg-bloco${abertaAgora ? ' aberto' : ''}`}>
                <button
                  type="button"
                  className="cfg-bloco-cab"
                  aria-expanded={abertaAgora}
                  onClick={() =>
                    setAberta((atual) => (atual === secao.id ? null : secao.id))
                  }
                >
                  <span className="cfg-bloco-icone">{secao.icone}</span>
                  <span className="cfg-bloco-txt">
                    <strong>{secao.titulo}</strong>
                    <span>{secao.resumo}</span>
                  </span>
                  <span className="cfg-bloco-seta" aria-hidden="true">
                    {abertaAgora ? '−' : '+'}
                  </span>
                </button>
                {abertaAgora ? (
                  <div className="cfg-painel">{secao.conteudo}</div>
                ) : null}
              </section>
            </div>
          )
        })}
      </div>
    </div>
  )
}
