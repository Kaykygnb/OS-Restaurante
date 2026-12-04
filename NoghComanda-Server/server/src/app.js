import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import rotas from './rotas/index.js';
import { naoEncontrado, tratarErros } from './middlewares/erros.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pastaPublic =
  process.env.NOGH_PUBLIC_DIR || path.join(__dirname, '..', 'public');
const adminDist =
  process.env.NOGH_ADMIN_DIST ||
  path.join(__dirname, '..', '..', 'administrativo', 'dist');
const usuarioDist =
  process.env.NOGH_USUARIO_DIST ||
  path.join(__dirname, '..', '..', 'usuario', 'dist');
const temAdmin = fs.existsSync(path.join(adminDist, 'index.html'));
const temUsuario = fs.existsSync(path.join(usuarioDist, 'index.html'));

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.use(
  '/avatars',
  express.static(path.join(pastaPublic, 'avatars'), {
    maxAge: '7d',
    fallthrough: true,
  }),
);

app.use('/api', rotas);

function spa(dist) {
  return (_req, res) => {
    res.sendFile(path.join(dist, 'index.html'));
  };
}

if (temUsuario) {
  app.use(
    '/usuario',
    express.static(usuarioDist, { index: false, fallthrough: true }),
  );
  app.get(/^\/usuario(?:\/.*)?$/, spa(usuarioDist));
}

if (temAdmin) {
  app.use(express.static(adminDist, { index: false }));
  app.get(/^(?!\/api(?:\/|$)|\/avatars(?:\/|$)|\/usuario(?:\/|$)).*/, spa(adminDist));
} else if (!temUsuario) {
  app.get('/', (_req, res) => {
    res.json({
      message: 'Nogh Comanda API',
      dica: 'Em dev: npm run dev (API :4000, admin :5173, usuario :5174). Em prod: npm run build.',
      admin: 'http://127.0.0.1:5173',
      usuario: 'http://127.0.0.1:5174',
    });
  });
  app.use(naoEncontrado);
}

app.use(tratarErros);

export default app;
