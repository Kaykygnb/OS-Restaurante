import { useEffect, useState } from 'react'
import {
  atualizarModeloNota,
  obterModeloNota,
  type ModeloNotaApi,
} from '../../api/impressao/modelo-nota'
import { mensagemErro } from './labels'
import './ModeloNota.css'

type FormNota = {
  mostrarLogo: boolean
  mostrarCnpj: boolean
  mostrarEndereco: boolean
  mostrarTelefone: boolean
  cabecalhoExtra: string
  rodape: string
  mensagemAgradecimento: string
  mostrarTaxaServico: boolean
  mostrarTaxaEntrega: boolean
}

function formDeApi(m: ModeloNotaApi): FormNota {
  return {
    mostrarLogo: m.mostrarLogo,
    mostrarCnpj: m.mostrarCnpj,
    mostrarEndereco: m.mostrarEndereco,
    mostrarTelefone: m.mostrarTelefone,
    cabecalhoExtra: m.cabecalhoExtra ?? '',
    rodape: m.rodape ?? '',
    mensagemAgradecimento: m.mensagemAgradecimento ?? '',
    mostrarTaxaServico: m.mostrarTaxaServico,
    mostrarTaxaEntrega: m.mostrarTaxaEntrega,
  }
}

export default function ModeloNota() {
  const [form, setForm] = useState<FormNota | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')

  useEffect(() => {
    void (async () => {
      setCarregando(true)
      setErro('')
      try {
        setForm(formDeApi(await obterModeloNota()))
      } catch (err) {
        setErro(mensagemErro(err, 'Não foi possível carregar o modelo.'))
      } finally {
        setCarregando(false)
      }
    })()
  }, [])

  function toggle(campo: keyof FormNota) {
    setForm((f) => (f ? { ...f, [campo]: !f[campo] } : f))
    setOk('')
  }

  function salvar(e: React.FormEvent) {
    e.preventDefault()
    if (!form || salvando) return
    void (async () => {
      setSalvando(true)
      setErro('')
      setOk('')
      try {
        const atualizado = await atualizarModeloNota({
          mostrarLogo: form.mostrarLogo,
          mostrarCnpj: form.mostrarCnpj,
          mostrarEndereco: form.mostrarEndereco,
          mostrarTelefone: form.mostrarTelefone,
          cabecalhoExtra: form.cabecalhoExtra.trim() || null,
          rodape: form.rodape.trim() || null,
          mensagemAgradecimento: form.mensagemAgradecimento.trim() || null,
          mostrarTaxaServico: form.mostrarTaxaServico,
          mostrarTaxaEntrega: form.mostrarTaxaEntrega,
        })
        setForm(formDeApi(atualizado))
        setOk('Modelo salvo.')
      } catch (err) {
        setErro(mensagemErro(err, 'Não foi possível salvar.'))
      } finally {
        setSalvando(false)
      }
    })()
  }

  return (
    <section className="cfg-secao">
      <div className="cfg-secao-cab">
        <div>
          <h2>Nota não fiscal</h2>
          <p>Layout do comprovante impresso (não é NFC-e).</p>
        </div>
      </div>

      {erro ? (
        <p className="cfg-banner erro" role="alert">
          {erro}
        </p>
      ) : null}
      {ok ? (
        <p className="cfg-banner ok" role="status">
          {ok}
        </p>
      ) : null}

      {carregando || !form ? (
        <div className="cfg-vazio">
          <h3>Carregando…</h3>
        </div>
      ) : (
        <form className="nota-form" onSubmit={salvar}>
          <fieldset className="nota-fieldset">
            <legend>Exibir no comprovante</legend>
            {(
              [
                ['mostrarLogo', 'Logo'],
                ['mostrarCnpj', 'CNPJ'],
                ['mostrarEndereco', 'Endereço'],
                ['mostrarTelefone', 'Telefone'],
                ['mostrarTaxaServico', 'Taxa de serviço'],
                ['mostrarTaxaEntrega', 'Taxa de entrega'],
              ] as const
            ).map(([campo, label]) => (
              <label key={campo} className="check-item">
                <input
                  type="checkbox"
                  checked={form[campo]}
                  onChange={() => toggle(campo)}
                  disabled={salvando}
                />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>

          <label className="fld">
            <span>Cabeçalho extra</span>
            <textarea
              rows={2}
              value={form.cabecalhoExtra}
              onChange={(e) => {
                setForm((f) =>
                  f ? { ...f, cabecalhoExtra: e.target.value } : f,
                )
                setOk('')
              }}
              placeholder="Texto acima dos itens…"
              maxLength={240}
              disabled={salvando}
            />
          </label>

          <label className="fld">
            <span>Rodapé</span>
            <textarea
              rows={2}
              value={form.rodape}
              onChange={(e) => {
                setForm((f) => (f ? { ...f, rodape: e.target.value } : f))
                setOk('')
              }}
              placeholder="Ex: Documento não fiscal"
              maxLength={240}
              disabled={salvando}
            />
          </label>

          <label className="fld">
            <span>Mensagem de agradecimento</span>
            <input
              value={form.mensagemAgradecimento}
              onChange={(e) => {
                setForm((f) =>
                  f
                    ? { ...f, mensagemAgradecimento: e.target.value }
                    : f,
                )
                setOk('')
              }}
              placeholder="Obrigado pela preferência!"
              maxLength={120}
              disabled={salvando}
            />
          </label>

          <footer className="nota-acoes">
            <button
              type="submit"
              className="btn btn-pri"
              disabled={salvando}
            >
              {salvando ? 'Salvando…' : 'Salvar modelo'}
            </button>
          </footer>
        </form>
      )}
    </section>
  )
}
