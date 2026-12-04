/**
 * Avatares de usuário: só escolha entre presets (sem upload).
 * Arquivos em `gerently_servidor/public/avatars/` (128×128 px).
 * Servidos em `http://host:4000/avatars/...`
 *
 * 5 masculinos + 5 femininos.
 */

/** Lado do avatar em pixels (contrato visual). */
export const AVATAR_USUARIO_LADO_PX = 128;

/** @typedef {'feminino' | 'masculino'} SexoAvatar */

/**
 * Presets permitidos em `usuario.imageUrl`.
 * @type {ReadonlyArray<{ imageUrl: string, sexo: SexoAvatar, label: string }>}
 */
export const AVATARES_USUARIO = [
  {
    imageUrl: '/avatars/01-masc-curto.png',
    sexo: 'masculino',
    label: 'Masculino — cabelo curto',
  },
  {
    imageUrl: '/avatars/02-masc-cacheado.png',
    sexo: 'masculino',
    label: 'Masculino — cacheado',
  },
  {
    imageUrl: '/avatars/03-masc-barba.png',
    sexo: 'masculino',
    label: 'Masculino — barba',
  },
  {
    imageUrl: '/avatars/04-masc-oculos.png',
    sexo: 'masculino',
    label: 'Masculino — óculos',
  },
  {
    imageUrl: '/avatars/05-masc-topete.png',
    sexo: 'masculino',
    label: 'Masculino — topete',
  },
  {
    imageUrl: '/avatars/06-fem-longo.png',
    sexo: 'feminino',
    label: 'Feminino — cabelo longo',
  },
  {
    imageUrl: '/avatars/07-fem-rabo.png',
    sexo: 'feminino',
    label: 'Feminino — rabo de cavalo',
  },
  {
    imageUrl: '/avatars/08-fem-black.png',
    sexo: 'feminino',
    label: 'Feminino — black',
  },
  {
    imageUrl: '/avatars/09-fem-chanel.png',
    sexo: 'feminino',
    label: 'Feminino — chanel',
  },
  {
    imageUrl: '/avatars/10-fem-coque.png',
    sexo: 'feminino',
    label: 'Feminino — coque',
  },
];

const SET = new Set(AVATARES_USUARIO.map((a) => a.imageUrl));

/**
 * @param {unknown} valor
 * @returns {string | null}
 */
export function normalizarAvatarUsuario(valor) {
  if (valor === null || valor === undefined || valor === '') return null;
  const path = String(valor).trim();
  if (!SET.has(path)) {
    const err = new Error(
      `Avatar inválido. Use um dos presets (${AVATAR_USUARIO_LADO_PX}×${AVATAR_USUARIO_LADO_PX} px)`,
    );
    err.status = 400;
    throw err;
  }
  return path;
}
