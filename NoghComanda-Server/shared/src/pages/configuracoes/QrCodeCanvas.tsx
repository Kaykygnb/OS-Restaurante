import { useEffect, useRef } from 'react'

type Props = {
  value: string
  tamanho?: number
  titulo?: string
}

/** QR local (lib `qrcode` no front administrativo). */
export default function QrCodeCanvas({
  value,
  tamanho = 200,
  titulo,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let cancelado = false
    void (async () => {
      try {
        const QR = await import('qrcode')
        if (cancelado || !ref.current) return
        await QR.toCanvas(ref.current, value, {
          width: tamanho,
          margin: 2,
          color: { dark: '#111827', light: '#ffffff' },
        })
      } catch (err) {
        console.error('[qr]', err)
      }
    })()
    return () => {
      cancelado = true
    }
  }, [value, tamanho])

  return (
    <figure className="cx-qr">
      <canvas ref={ref} width={tamanho} height={tamanho} aria-label={titulo || 'QR code'} />
      {titulo ? <figcaption>{titulo}</figcaption> : null}
    </figure>
  )
}
