/**
 * Rede / porta do servidor HTTP (painel + cliente Electron).
 */

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { erroHttp } from '../util/singleton.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..', '..');
const ENV_PATH = path.join(ROOT, '.env');

/** @type {import('express').Express | null} */
let expressApp = null;
/** @type {import('node:http').Server | null} */
let httpServer = null;
let portaAtual = Number(process.env.PORT) || 3000;

export function obterPortaAtual() {
  return portaAtual;
}

export function listarIpsLocais() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const [iface, lista] of Object.entries(nets)) {
    for (const net of lista ?? []) {
      if (net.family !== 'IPv4' && net.family !== 4) continue;
      if (net.internal) continue;
      ips.push({
        endereco: net.address,
        interface: iface,
        cidr: net.cidr ?? null,
      });
    }
  }
  ips.sort((a, b) => a.endereco.localeCompare(b.endereco, 'en'));
  return ips;
}

function urlCliente(host, porta) {
  const api = `http://${host}:${porta}/api`;
  return `http://${host}:${porta}/usuario/?api=${encodeURIComponent(api)}`;
}

export function statusConexoes() {
  const ips = listarIpsLocais();
  const porta = obterPortaAtual();
  const hosts = [
    { endereco: '127.0.0.1', interface: 'loopback', cidr: null },
    ...ips,
  ];
  const clientes = hosts.map((h) => ({
    endereco: h.endereco,
    interface: h.interface,
    api: `http://${h.endereco}:${porta}/api`,
    admin: `http://${h.endereco}:${porta}/`,
    cliente: urlCliente(h.endereco, porta),
  }));
  return {
    porta,
    host: '::',
    hostname: os.hostname(),
    ips,
    urls: [
      `http://127.0.0.1:${porta}`,
      ...ips.map((i) => `http://${i.endereco}:${porta}`),
    ],
    clientes,
    /** Preferir IP de LAN para o celular (não loopback). */
    clienteSugerido: clientes.find((c) => c.endereco !== '127.0.0.1') ?? clientes[0],
    apiBaseSugerida: ips[0]
      ? `http://${ips[0].endereco}:${porta}/api`
      : `http://127.0.0.1:${porta}/api`,
  };
}

function validarPorta(raw) {
  const porta = Number(raw);
  if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
    throw erroHttp(400, 'Porta inválida (use 1–65535)');
  }
  if (porta === 6666) {
    throw erroHttp(400, 'Porta 6666 é bloqueada por navegadores. Escolha outra.');
  }
  return porta;
}

export function gravarPortaNoEnv(porta) {
  let texto = '';
  try {
    texto = fs.readFileSync(ENV_PATH, 'utf8');
  } catch {
    texto = '';
  }
  if (/^PORT=/m.test(texto)) {
    texto = texto.replace(/^PORT=.*$/m, `PORT=${porta}`);
  } else {
    texto = `${texto.trimEnd()}${texto.trim() ? '\n' : ''}PORT=${porta}\n`;
  }
  fs.writeFileSync(ENV_PATH, texto, 'utf8');
  process.env.PORT = String(porta);
}

function criarServerNaPorta(porta) {
  return new Promise((resolve, reject) => {
    if (!expressApp) {
      reject(erroHttp(503, 'App Express não inicializado'));
      return;
    }
    const server = http.createServer(expressApp);
    const onError = (err) => {
      server.off('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.off('error', onError);
      resolve(server);
    };
    server.once('error', onError);
    server.once('listening', onListening);
    // Dual-stack (:: + IPv4) evita um segundo Node antigo ficar só no ::1
    // enquanto 0.0.0.0 sobe — aí o localhost do Windows ia no processo velho.
    server.listen({ port: porta, host: '::', ipv6Only: false });
  });
}

/** Sobe o HTTP pela primeira vez e guarda o app Express. */
export async function iniciarHttp(app, portaInicial) {
  expressApp = app;
  const porta = validarPorta(portaInicial ?? process.env.PORT ?? 3000);
  httpServer = await criarServerNaPorta(porta);
  portaAtual = porta;
  return portaAtual;
}

/**
 * Troca a porta em runtime: sobe a nova primeiro, responde no socket antigo,
 * depois fecha o listen antigo (pra o PUT não morrer no meio).
 */
export async function alterarPorta(portaRaw) {
  const nova = validarPorta(portaRaw);
  if (!expressApp) throw erroHttp(503, 'Servidor ainda não está pronto');
  if (nova === portaAtual) return statusConexoes();

  let novoServer;
  try {
    novoServer = await criarServerNaPorta(nova);
  } catch (err) {
    throw erroHttp(
      500,
      `Não abriu na porta ${nova}: ${err.message}. Mantida a porta ${portaAtual}.`,
    );
  }

  const antigo = httpServer;
  httpServer = novoServer;
  portaAtual = nova;

  try {
    gravarPortaNoEnv(nova);
  } catch (e) {
    console.warn('[conexoes] porta mudou, mas falhou ao gravar .env:', e.message);
  }

  console.log(`Servidor agora na porta ${nova}`);

  if (antigo) {
    // Fecha depois do response atual sair.
    setTimeout(() => {
      antigo.close((err) => {
        if (err) console.warn('[conexoes] ao fechar porta antiga:', err.message);
      });
    }, 400);
  }

  return statusConexoes();
}
