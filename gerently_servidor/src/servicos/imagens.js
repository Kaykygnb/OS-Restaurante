/**
 * Persistência de fotos de produto em disco (`uploads/`).
 * Retorna caminho relativo `/uploads/{uuid}.webp` para gravar em `produto.imageUrl`.
 */

import { randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FOTO_PRODUTO,
  NOME_ARQUIVO_SEGURO,
} from '../util/imagem-produto.js';

const diretorioUploads =
  process.env.UPLOADS_DIR ||
  join(dirname(fileURLToPath(import.meta.url)), '../../uploads');

function erroHttp(status, message) {
  const erro = new Error(message);
  erro.status = status;
  return erro;
}

export function caminhoAbsolutoUploads() {
  return diretorioUploads;
}

/**
 * Aceita data URL WebP (ou base64 puro), valida tamanho/assinatura e grava no disco.
 * @returns {{ imageUrl: string, ladoPx: number, proporcao: string }}
 */
export async function salvarFotoProduto(imagem) {
  if (typeof imagem !== 'string' || !imagem.trim()) {
    throw erroHttp(400, 'Envie a imagem (data URL WebP)');
  }

  const match = /^data:image\/webp;base64,([A-Za-z0-9+/]+={0,2})$/i.exec(
    imagem.trim(),
  );
  const base64 = match?.[1] ?? null;
  if (!base64) {
    throw erroHttp(
      400,
      `Envie WebP ${FOTO_PRODUTO.ladoPx}×${FOTO_PRODUTO.ladoPx} (proporção ${FOTO_PRODUTO.proporcao})`,
    );
  }

  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length < 16) {
    throw erroHttp(400, 'Imagem inválida');
  }
  if (buffer.length > FOTO_PRODUTO.maxBytes) {
    throw erroHttp(
      400,
      `A imagem precisa ter até ${Math.round(FOTO_PRODUTO.maxBytes / 1024)} KB`,
    );
  }
  // Assinatura RIFF....WEBP
  if (
    buffer.toString('ascii', 0, 4) !== 'RIFF' ||
    buffer.toString('ascii', 8, 12) !== 'WEBP'
  ) {
    throw erroHttp(400, 'A imagem precisa ser WebP válida');
  }

  await mkdir(diretorioUploads, { recursive: true });
  const nome = `${randomUUID()}.${FOTO_PRODUTO.extensao}`;
  await writeFile(join(diretorioUploads, nome), buffer, { flag: 'wx' });

  return {
    imageUrl: `/uploads/${nome}`,
    ladoPx: FOTO_PRODUTO.ladoPx,
    proporcao: FOTO_PRODUTO.proporcao,
  };
}

/** Lê arquivo de upload pelo nome seguro; null se inválido/ausente. */
export async function lerFotoProduto(nome) {
  if (!NOME_ARQUIVO_SEGURO.test(nome)) return null;
  try {
    return await readFile(join(diretorioUploads, nome));
  } catch {
    return null;
  }
}

export function especificacoesFoto() {
  return { ...FOTO_PRODUTO };
}

/**
 * Lista fotos já gravadas em `uploads/` (mais recentes primeiro).
 * @returns {Promise<Array<{ imageUrl: string, nome: string, bytes: number, atualizadoEm: string }>>}
 */
export async function listarFotosProduto() {
  await mkdir(diretorioUploads, { recursive: true });
  const nomes = await readdir(diretorioUploads);
  const itens = [];

  for (const nome of nomes) {
    if (!NOME_ARQUIVO_SEGURO.test(nome)) continue;
    try {
      const info = await stat(join(diretorioUploads, nome));
      if (!info.isFile()) continue;
      itens.push({
        nome,
        imageUrl: `/uploads/${nome}`,
        bytes: info.size,
        atualizadoEm: info.mtime.toISOString(),
      });
    } catch {
      // arquivo sumiu entre readdir e stat — ignora
    }
  }

  itens.sort((a, b) => (a.atualizadoEm < b.atualizadoEm ? 1 : -1));
  return itens;
}
