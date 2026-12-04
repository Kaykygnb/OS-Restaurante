/**
 * Configuração fiscal do estabelecimento (NFC-e / Focus).
 * Singleton. Certificado A1 e senha NÃO são persistidos — só metadados.
 */

import { prisma } from '../db.js';
import { garantirUm, erroHttp } from '../util/singleton.js';

const REGIMES = new Set([1, 2, 3, 4]);
const AMBIENTES = new Set(['homologacao', 'producao']);

function soDigitos(valor) {
  return String(valor ?? '').replace(/\D/g, '');
}

function mascaraSegredo(valor) {
  if (!valor) return null;
  const s = String(valor);
  if (s.length <= 4) return '••••';
  return `••••${s.slice(-4)}`;
}

/** Validação superficial de CNPJ (DV). */
export function validarCnpj(cnpj) {
  const n = soDigitos(cnpj);
  if (n.length !== 14) return false;
  if (/^(\d)\1+$/.test(n)) return false;
  const calc = (base, pesos) => {
    let soma = 0;
    for (let i = 0; i < pesos.length; i++) soma += Number(base[i]) * pesos[i];
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const d1 = calc(n, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calc(n, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return n[12] === String(d1) && n[13] === String(d2);
}

/**
 * Campos obrigatórios para emitir NFC-e.
 * Homologação: CSC/ID de teste. Produção: CSC/ID de produção.
 */
export function faltandoParaNfce(cfg) {
  const faltando = [];
  if (!soDigitos(cfg.cnpj) || !validarCnpj(cfg.cnpj)) faltando.push('CNPJ');
  if (!String(cfg.razaoSocial ?? '').trim()) faltando.push('razão social');
  if (!soDigitos(cfg.inscricaoEstadual)) faltando.push('Inscrição Estadual');
  if (![1, 2, 3, 4].includes(Number(cfg.regimeTributario))) {
    faltando.push('regime tributário');
  }
  if (soDigitos(cfg.cep).length !== 8) faltando.push('CEP');
  if (!String(cfg.logradouro ?? '').trim()) faltando.push('logradouro');
  if (!String(cfg.numero ?? '').trim()) faltando.push('número');
  if (!String(cfg.bairro ?? '').trim()) faltando.push('bairro');
  if (!String(cfg.municipio ?? '').trim()) faltando.push('município');
  if (!String(cfg.uf ?? '').trim()) faltando.push('UF');
  if (soDigitos(cfg.municipioIbge).length !== 7) {
    faltando.push('código IBGE do município');
  }
  if (!cfg.certificadoEnviadoEm && !cfg.certificadoNomeArquivo) {
    faltando.push('certificado A1');
  }
  const amb = String(cfg.ambiente ?? 'homologacao');
  if (amb === 'producao') {
    if (!cfg.cscProducao) faltando.push('CSC de produção');
    if (!cfg.idTokenProducao) faltando.push('ID do token de produção');
  } else {
    if (!cfg.cscHomologacao) faltando.push('CSC de homologação');
    if (!cfg.idTokenHomologacao) faltando.push('ID do token de homologação');
  }
  return faltando;
}

function serializar(cfg) {
  if (!cfg) return null;
  const faltando = faltandoParaNfce(cfg);
  return {
    id: cfg.id,
    cnpj: cfg.cnpj,
    razaoSocial: cfg.razaoSocial,
    nomeFantasia: cfg.nomeFantasia,
    inscricaoEstadual: cfg.inscricaoEstadual,
    regimeTributario: cfg.regimeTributario,
    cep: cfg.cep,
    logradouro: cfg.logradouro,
    numero: cfg.numero,
    complemento: cfg.complemento,
    bairro: cfg.bairro,
    municipio: cfg.municipio,
    municipioIbge: cfg.municipioIbge,
    uf: cfg.uf,
    telefone: cfg.telefone,
    email: cfg.email,
    certificado: {
      temArquivo: Boolean(cfg.certificadoEnviadoEm || cfg.certificadoNomeArquivo),
      nomeArquivo: cfg.certificadoNomeArquivo,
      validade: cfg.certificadoValidade,
      cnpj: cfg.certificadoCnpj,
      enviadoEm: cfg.certificadoEnviadoEm,
      venceEm30Dias: cfg.certificadoValidade
        ? new Date(cfg.certificadoValidade).getTime() - Date.now() <
          30 * 24 * 60 * 60 * 1000
        : false,
    },
    habilitaNfce: cfg.habilitaNfce,
    ambiente: cfg.ambiente,
    cscHomologacao: mascaraSegredo(cfg.cscHomologacao),
    idTokenHomologacao: mascaraSegredo(cfg.idTokenHomologacao),
    cscProducao: mascaraSegredo(cfg.cscProducao),
    idTokenProducao: mascaraSegredo(cfg.idTokenProducao),
    temCscHomologacao: Boolean(cfg.cscHomologacao),
    temIdTokenHomologacao: Boolean(cfg.idTokenHomologacao),
    temCscProducao: Boolean(cfg.cscProducao),
    temIdTokenProducao: Boolean(cfg.idTokenProducao),
    serieHomologacao: cfg.serieHomologacao,
    proximoNumeroHomologacao: cfg.proximoNumeroHomologacao,
    serieProducao: cfg.serieProducao,
    proximoNumeroProducao: cfg.proximoNumeroProducao,
    habilitaContingenciaOffline: cfg.habilitaContingenciaOffline,
    discriminaImpostos: cfg.discriminaImpostos,
    pisCofinsCstPadrao: cfg.pisCofinsCstPadrao,
    ncmPadrao: cfg.ncmPadrao,
    cfopPadrao: cfg.cfopPadrao,
    csosnPadrao: cfg.csosnPadrao,
    origemPadrao: cfg.origemPadrao,
    unidadePadrao: cfg.unidadePadrao,
    bebidasComSt: cfg.bebidasComSt,
    cnpjIntermediador: cfg.cnpjIntermediador,
    idIntermediador: cfg.idIntermediador,
    faltandoParaNfce: faltando,
    prontoParaNfce: faltando.length === 0,
    createdAt: cfg.createdAt,
    updatedAt: cfg.updatedAt,
  };
}

/** Garante registro e, na 1ª vez, copia o que já existir em estabelecimento. */
export async function obterFiscal() {
  const qtd = await prisma.configFiscal.count();
  if (qtd === 0) {
    const est = await garantirUm(prisma, 'estabelecimento');
    await prisma.configFiscal.create({
      data: {
        cnpj: soDigitos(est.cnpj) || null,
        razaoSocial: est.razaoSocial,
        nomeFantasia: est.nomeFantasia,
        cep: soDigitos(est.cep) || null,
        logradouro: est.logradouro,
        numero: est.numero,
        complemento: est.complemento,
        bairro: est.bairro,
        municipio: est.cidade,
        uf: est.uf ? String(est.uf).toUpperCase().slice(0, 2) : null,
        telefone: est.telefone || est.whatsapp,
        email: est.email,
      },
    });
  }
  const cfg = await garantirUm(prisma, 'configFiscal');
  return serializar(cfg);
}

function textoOuNull(valor, max) {
  if (valor === undefined) return undefined;
  if (valor === null || valor === '') return null;
  const t = String(valor).trim();
  if (!t) return null;
  return max ? t.slice(0, max) : t;
}

export async function atualizarFiscal(body = {}) {
  const atual = await garantirUm(prisma, 'configFiscal');
  const data = {};

  if (body.cnpj !== undefined) {
    const cnpj = soDigitos(body.cnpj);
    if (cnpj && !validarCnpj(cnpj)) throw erroHttp(400, 'CNPJ inválido');
    data.cnpj = cnpj || null;
  }
  if (body.razaoSocial !== undefined) {
    data.razaoSocial = textoOuNull(body.razaoSocial, 60);
  }
  if (body.nomeFantasia !== undefined) {
    data.nomeFantasia = textoOuNull(body.nomeFantasia, 60);
  }
  if (body.inscricaoEstadual !== undefined) {
    const ie = soDigitos(body.inscricaoEstadual);
    data.inscricaoEstadual = ie || null;
  }
  if (body.regimeTributario !== undefined) {
    const crt = Number(body.regimeTributario);
    if (!REGIMES.has(crt)) throw erroHttp(400, 'regimeTributario inválido (1–4)');
    data.regimeTributario = crt;
  }

  if (body.cep !== undefined) {
    const cep = soDigitos(body.cep);
    if (cep && cep.length !== 8) throw erroHttp(400, 'CEP deve ter 8 dígitos');
    data.cep = cep || null;
  }
  if (body.logradouro !== undefined) {
    data.logradouro = textoOuNull(body.logradouro, 60);
  }
  if (body.numero !== undefined) {
    data.numero = textoOuNull(body.numero, 60);
  }
  if (body.complemento !== undefined) {
    data.complemento = textoOuNull(body.complemento, 60);
  }
  if (body.bairro !== undefined) {
    data.bairro = textoOuNull(body.bairro, 60);
  }
  if (body.municipio !== undefined) {
    data.municipio = textoOuNull(body.municipio, 60);
  }
  if (body.municipioIbge !== undefined) {
    const ibge = soDigitos(body.municipioIbge);
    if (ibge && ibge.length !== 7) {
      throw erroHttp(400, 'municipioIbge deve ter 7 dígitos');
    }
    data.municipioIbge = ibge || null;
  }
  if (body.uf !== undefined) {
    const uf = String(body.uf ?? '')
      .trim()
      .toUpperCase()
      .slice(0, 2);
    data.uf = uf || null;
  }
  if (body.telefone !== undefined) {
    data.telefone = textoOuNull(body.telefone, 20);
  }
  if (body.email !== undefined) {
    data.email = textoOuNull(body.email, 80);
  }

  if (body.habilitaNfce !== undefined) {
    data.habilitaNfce = Boolean(body.habilitaNfce);
  }
  if (body.ambiente !== undefined) {
    const amb = String(body.ambiente).toLowerCase();
    if (!AMBIENTES.has(amb)) {
      throw erroHttp(400, 'ambiente inválido (homologacao|producao)');
    }
    data.ambiente = amb;
  }

  // Segredos: só grava se vier valor novo (não mascara)
  if (body.cscHomologacao !== undefined) {
    const v = String(body.cscHomologacao ?? '').trim();
    if (v && !v.startsWith('••••')) {
      if (v.length < 16 || v.length > 36) {
        throw erroHttp(400, 'CSC homologação deve ter 16–36 caracteres');
      }
      data.cscHomologacao = v;
    }
    if (v === '') data.cscHomologacao = null;
  }
  if (body.idTokenHomologacao !== undefined) {
    const v = String(body.idTokenHomologacao ?? '').trim();
    if (v && !v.startsWith('••••')) data.idTokenHomologacao = v;
    if (v === '') data.idTokenHomologacao = null;
  }
  if (body.cscProducao !== undefined) {
    const v = String(body.cscProducao ?? '').trim();
    if (v && !v.startsWith('••••')) {
      if (v.length < 16 || v.length > 36) {
        throw erroHttp(400, 'CSC produção deve ter 16–36 caracteres');
      }
      data.cscProducao = v;
    }
    if (v === '') data.cscProducao = null;
  }
  if (body.idTokenProducao !== undefined) {
    const v = String(body.idTokenProducao ?? '').trim();
    if (v && !v.startsWith('••••')) data.idTokenProducao = v;
    if (v === '') data.idTokenProducao = null;
  }

  if (body.serieHomologacao !== undefined) {
    const n = Number(body.serieHomologacao);
    if (!Number.isSafeInteger(n) || n < 1) {
      throw erroHttp(400, 'serieHomologacao inválida');
    }
    data.serieHomologacao = n;
  }
  if (body.proximoNumeroHomologacao !== undefined) {
    if (body.proximoNumeroHomologacao === null || body.proximoNumeroHomologacao === '') {
      data.proximoNumeroHomologacao = null;
    } else {
      const n = Number(body.proximoNumeroHomologacao);
      if (!Number.isSafeInteger(n) || n < 1) {
        throw erroHttp(400, 'proximoNumeroHomologacao inválido');
      }
      data.proximoNumeroHomologacao = n;
    }
  }
  if (body.serieProducao !== undefined) {
    const n = Number(body.serieProducao);
    if (!Number.isSafeInteger(n) || n < 1) {
      throw erroHttp(400, 'serieProducao inválida');
    }
    data.serieProducao = n;
  }
  if (body.proximoNumeroProducao !== undefined) {
    if (body.proximoNumeroProducao === null || body.proximoNumeroProducao === '') {
      data.proximoNumeroProducao = null;
    } else {
      const n = Number(body.proximoNumeroProducao);
      if (!Number.isSafeInteger(n) || n < 1) {
        throw erroHttp(400, 'proximoNumeroProducao inválido');
      }
      data.proximoNumeroProducao = n;
    }
  }

  if (body.habilitaContingenciaOffline !== undefined) {
    data.habilitaContingenciaOffline = Boolean(body.habilitaContingenciaOffline);
  }
  if (body.discriminaImpostos !== undefined) {
    data.discriminaImpostos = Boolean(body.discriminaImpostos);
  }
  if (body.pisCofinsCstPadrao !== undefined) {
    const cst = soDigitos(body.pisCofinsCstPadrao).padStart(2, '0').slice(0, 2);
    if (!/^\d{2}$/.test(cst)) throw erroHttp(400, 'pisCofinsCstPadrao inválido');
    data.pisCofinsCstPadrao = cst;
  }
  if (body.ncmPadrao !== undefined) {
    const ncm = soDigitos(body.ncmPadrao);
    if (ncm && ncm.length !== 8) throw erroHttp(400, 'ncmPadrao deve ter 8 dígitos');
    data.ncmPadrao = ncm || null;
  }
  if (body.cfopPadrao !== undefined) {
    const cfop = soDigitos(body.cfopPadrao);
    if (cfop && cfop.length !== 4) throw erroHttp(400, 'cfopPadrao deve ter 4 dígitos');
    data.cfopPadrao = cfop || '5102';
  }
  if (body.csosnPadrao !== undefined) {
    const csosn = soDigitos(body.csosnPadrao);
    if (csosn && ![3, 4].includes(csosn.length)) {
      throw erroHttp(400, 'csosnPadrao deve ter 3 ou 4 dígitos');
    }
    data.csosnPadrao = csosn || '102';
  }
  if (body.origemPadrao !== undefined) {
    const origem = soDigitos(body.origemPadrao).slice(0, 1);
    if (origem && !/^[0-8]$/.test(origem)) {
      throw erroHttp(400, 'origemPadrao inválida (0–8)');
    }
    data.origemPadrao = origem || '0';
  }
  if (body.unidadePadrao !== undefined) {
    const u = String(body.unidadePadrao ?? '')
      .trim()
      .toUpperCase()
      .slice(0, 6);
    data.unidadePadrao = u || 'UN';
  }
  if (body.bebidasComSt !== undefined) {
    data.bebidasComSt = Boolean(body.bebidasComSt);
  }
  if (body.cnpjIntermediador !== undefined) {
    const c = soDigitos(body.cnpjIntermediador);
    if (c && !validarCnpj(c)) throw erroHttp(400, 'CNPJ do intermediador inválido');
    data.cnpjIntermediador = c || null;
  }
  if (body.idIntermediador !== undefined) {
    data.idIntermediador = textoOuNull(body.idIntermediador, 60);
  }

  // Metadados do certificado (sem gravar .pfx nem senha)
  if (body.certificadoNomeArquivo !== undefined) {
    data.certificadoNomeArquivo = textoOuNull(body.certificadoNomeArquivo, 120);
  }
  if (body.certificadoValidade !== undefined) {
    if (!body.certificadoValidade) {
      data.certificadoValidade = null;
    } else {
      const d = new Date(body.certificadoValidade);
      if (Number.isNaN(d.getTime())) throw erroHttp(400, 'certificadoValidade inválida');
      data.certificadoValidade = d;
    }
  }
  if (body.certificadoCnpj !== undefined) {
    const c = soDigitos(body.certificadoCnpj);
    data.certificadoCnpj = c || null;
  }
  if (body.marcarCertificadoEnviado === true) {
    data.certificadoEnviadoEm = new Date();
  }
  if (body.removerCertificado === true) {
    data.certificadoNomeArquivo = null;
    data.certificadoValidade = null;
    data.certificadoCnpj = null;
    data.certificadoEnviadoEm = null;
  }

  if (Object.keys(data).length === 0) {
    return serializar(atual);
  }

  // Dados fiscais são opcionais: salva incompleto. Status vem em prontoParaNfce.
  const atualizado = await prisma.configFiscal.update({
    where: { id: atual.id },
    data,
  });
  return serializar(atualizado);
}
