/**
 * Helper: lista de nomes de tamanho padrão (JSON string no SQLite).
 * Auxiliar de cadastro — não obriga nada na criação do item.
 */

export function parseTamanhosPadrao(raw) {
  if (raw == null || raw === '') return [];
  try {
    const v = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return [
      ...new Set(
        v
          .map((x) => String(x ?? '').trim())
          .filter((n) => n.length > 0)
          .map((n) => n.slice(0, 40)),
      ),
    ];
  } catch {
    return [];
  }
}

export function serializarTamanhosPadrao(lista) {
  if (lista === undefined) return undefined;
  if (lista === null) return null;
  if (!Array.isArray(lista)) return null;
  const nomes = [
    ...new Set(
      lista
        .map((x) => String(x ?? '').trim())
        .filter((n) => n.length > 0)
        .map((n) => n.slice(0, 40)),
    ),
  ];
  return nomes.length ? JSON.stringify(nomes) : null;
}
