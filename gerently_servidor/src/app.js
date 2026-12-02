import express from 'express';
import cors from 'cors';
import rotas from './rotas/index.js';
import { naoEncontrado, tratarErros } from './middlewares/erros.js';

const app = express();

app.use(cors());
// 1mb: POST /api/uploads manda WebP em data URL (base64 ≈ +33%)
app.use(express.json({ limit: '1mb' }));

app.get('/', (req, res) => {
  res.json({ message: 'API Gerently - Bem-vindo ao servidor!' });
});

app.use('/api', rotas);

app.use(naoEncontrado);
app.use(tratarErros);

export default app;
