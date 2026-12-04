import { useEffect, useState } from 'react'
import { AVATAR_LADO_PX, urlAvatarUsuario } from '../api/usuarios'
import './AvatarUsuario.css'

function iniciais(nome: string) {
  const p = nome.trim().split(/\s+/).filter(Boolean)
  if (!p.length) return '?'
  if (p.length === 1) return p[0]!.slice(0, 2).toUpperCase()
  return `${p[0]![0] ?? ''}${p[1]![0] ?? ''}`.toUpperCase()
}

type Props = {
  imageUrl: string | null
  nome: string
  label?: string
  selecionado?: boolean
  onClick?: () => void
  tamanho?: number
  className?: string
}

export default function AvatarUsuario({
  imageUrl,
  nome,
  label,
  selecionado,
  onClick,
  tamanho = AVATAR_LADO_PX,
  className = '',
}: Props) {
  const Tag = onClick ? 'button' : 'div'
  const src = urlAvatarUsuario(imageUrl)
  const [imgOk, setImgOk] = useState(Boolean(src))

  useEffect(() => {
    setImgOk(Boolean(src))
  }, [src])

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className={`avatar-usr${selecionado ? ' sel' : ''}${onClick ? ' clicavel' : ''}${src && imgOk ? ' com-foto' : ''}${className ? ` ${className}` : ''}`}
      style={{ width: tamanho, height: tamanho }}
      onClick={onClick}
      title={label ?? imageUrl ?? 'Sem foto'}
      aria-label={label ?? (imageUrl ? 'Avatar' : 'Sem foto')}
      aria-pressed={selecionado}
    >
      {src && imgOk ? (
        <img
          src={src}
          alt={label ?? ''}
          width={tamanho}
          height={tamanho}
          onError={() => setImgOk(false)}
        />
      ) : (
        <span>{iniciais(nome || 'U')}</span>
      )}
    </Tag>
  )
}
