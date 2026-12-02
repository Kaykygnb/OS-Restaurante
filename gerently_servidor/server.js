import 'dotenv/config';
import app from './src/app.js';
import { prisma } from './src/db.js';

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});

async function encerrar() {
  console.log('Encerrando servidor...');
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', encerrar);
process.on('SIGTERM', encerrar);
