import 'dotenv/config';
import app from './src/app.js';
import { prisma } from './src/db.js';
import { garantirContaDoEnv } from './src/servicos/conta.js';
import {
  iniciarHttp,
  obterPortaAtual,
  statusConexoes,
} from './src/servicos/conexoes.js';
import { garantirPermissoesPadrao } from './src/servicos/usuarios.js';

const PORTA_INICIAL = Number(process.env.PORT) || 3000;

async function boot() {
  const porta = await iniciarHttp(app, PORTA_INICIAL);
  const info = statusConexoes();
  console.log(`Servidor rodando na porta ${porta} (0.0.0.0)`);
  for (const url of info.urls) {
    console.log(`  → ${url}`);
  }
  void garantirContaDoEnv().catch((err) => {
    console.error('[conta] Falha ao garantir conta admin:', err.message);
  });
  void garantirPermissoesPadrao().catch((err) => {
    console.error('[permissoes] Backfill falhou:', err.message);
  });
}

async function encerrar() {
  console.log('Encerrando servidor...');
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', encerrar);
process.on('SIGTERM', encerrar);

boot().catch((err) => {
  console.error('Falha ao iniciar:', err);
  process.exit(1);
});

export { obterPortaAtual };
