import { useEffect, useState } from 'react'
import {
  atualizarDocumentoImpressao,
  listarDocumentosImpressao,
  type DocumentoImpressaoApi,
  type ModoDocumentoApi,
  type TipoDocumentoApi,
} from '../../api/impressao/documentos'
import { listarImpressoras, type ImpressoraApi } from '../../api/impressao/impressoras'
import {
  LABEL_MODO_DOCUMENTO,
  LABEL_TIPO_DOCUMENTO,
  mensagemErro,
} from './labels'
import './Documentos.css'

const MODOS: ModoDocumentoApi[] = ['AUTOMATICO', 'MANUAL', 'NUNCA']

export default function Documentos() {
  const [docs, setDocs] = useState<DocumentoImpressaoApi[]>([])
  const [impressoras, setImpressoras] = useState<ImpressoraApi[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [salvandoTipo, setSalvandoTipo] = useState<string | null>(null)

  async function carregar() {
    setCarregando(true)
    setErro('')
    try {
      const [d, imps] = await Promise.all([
        listarDocumentosImpressao(),
        listarImpressoras(true),
      ])
      setDocs(d)
      setImpressoras(imps.filter((i) => i.status))
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível carregar os documentos.'))
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    void carregar()
  }, [])

  async function patch(
    tipo: TipoDocumentoApi,
    body: Parameters<typeof atualizarDocumentoImpressao>[1],
  ) {
    setSalvandoTipo(tipo)
    setErro('')
    try {
      const atualizado = await atualizarDocumentoImpressao(tipo, body)
      setDocs((atual) =>
        atual.map((d) => (d.tipo === atualizado.tipo ? atualizado : d)),
      )
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível salvar.'))
      await carregar()
    } finally {
      setSalvandoTipo(null)
    }
  }

  return (
    <section className="cfg-secao">
      <div className="cfg-secao-cab">
        <div>
          <h2>Documentos</h2>
          <p>
            Modo, vias e impressora por tipo de cupom. Alterações salvam na hora.
          </p>
        </div>
      </div>

      {erro ? (
        <p className="cfg-banner erro" role="alert">
          {erro}
        </p>
      ) : null}

      {carregando ? (
        <div className="cfg-vazio">
          <h3>Carregando…</h3>
        </div>
      ) : (
        <div className="docs-tabela-wrap">
          <table className="docs-tabela">
            <thead>
              <tr>
                <th>Documento</th>
                <th>Modo</th>
                <th>Vias</th>
                <th>Impressora</th>
                <th>Gaveta</th>
              </tr>
            </thead>
            <tbody>
              {docs.map((doc) => {
                const busy = salvandoTipo === doc.tipo
                return (
                  <tr key={doc.tipo} className={busy ? 'salvando' : ''}>
                    <td>
                      <strong>
                        {LABEL_TIPO_DOCUMENTO[doc.tipo] ?? doc.tipo}
                      </strong>
                      <code className="docs-tipo-api">{doc.tipo}</code>
                    </td>
                    <td>
                      <select
                        value={doc.modo}
                        disabled={busy}
                        onChange={(e) =>
                          void patch(doc.tipo, {
                            modo: e.target.value as ModoDocumentoApi,
                          })
                        }
                      >
                        {MODOS.map((m) => (
                          <option key={m} value={m}>
                            {LABEL_MODO_DOCUMENTO[m]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        value={doc.vias}
                        disabled={busy}
                        onChange={(e) =>
                          void patch(doc.tipo, { vias: Number(e.target.value) })
                        }
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        value={doc.impressoraId ?? ''}
                        disabled={busy}
                        onChange={(e) => {
                          const v = e.target.value
                          void patch(doc.tipo, {
                            impressoraId: v === '' ? null : Number(v),
                          })
                        }}
                      >
                        <option value="">— Nenhuma —</option>
                        {impressoras.map((imp) => (
                          <option key={imp.id} value={imp.id}>
                            {imp.nome}
                          </option>
                        ))}
                        {doc.impressoraId &&
                        !impressoras.some((i) => i.id === doc.impressoraId) &&
                        doc.impressora ? (
                          <option value={doc.impressora.id}>
                            {doc.impressora.nome} (pausada)
                          </option>
                        ) : null}
                      </select>
                    </td>
                    <td>
                      <label className="check-item docs-gaveta">
                        <input
                          type="checkbox"
                          checked={doc.abreGaveta}
                          disabled={busy}
                          onChange={(e) =>
                            void patch(doc.tipo, {
                              abreGaveta: e.target.checked,
                            })
                          }
                        />
                        <span>Abrir</span>
                      </label>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
