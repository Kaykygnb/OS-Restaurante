/**
 * Envia buffer RAW para uma impressora cadastrada.
 */

import { imprimirRede } from './rede.js';
import { imprimirSistema } from './sistema.js';

export async function enviarParaImpressora(impressora, dados) {
  if (!impressora?.status) {
    throw new Error(`Impressora "${impressora?.nome ?? '?'}" está inativa`);
  }
  if (impressora.tipoConexao === 'SISTEMA') {
    if (!impressora.nomeSistema) {
      throw new Error(`Impressora "${impressora.nome}" sem nomeSistema`);
    }
    await imprimirSistema(impressora.nomeSistema, dados);
    return;
  }
  if (!impressora.ip) {
    throw new Error(`Impressora "${impressora.nome}" sem IP`);
  }
  await imprimirRede(impressora.ip, impressora.porta || 9100, dados);
}
