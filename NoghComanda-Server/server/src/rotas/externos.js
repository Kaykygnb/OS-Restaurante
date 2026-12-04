/**
 * Proxies de APIs externas — `/api/externos`
 *   GET /cnpj/:cnpj  → serviço Focus (VPS) + shape DadosCnpj
 */

import { Router } from 'express';
import { consultarCnpjFocus } from '../servicos/focusnfe.js';

const router = Router();

router.get('/cnpj/:cnpj', async (req, res, next) => {
  try {
    const dados = await consultarCnpjFocus(req.params.cnpj);
    if (!dados?.razaoSocial) {
      return res.status(404).json({ erro: 'CNPJ não encontrado' });
    }
    res.json(dados);
  } catch (err) {
    next(err);
  }
});

export default router;
