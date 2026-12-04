import { Router } from 'express';

const router = Router();

router.get('/', (_req, res) => {
  res.json({
    ok: true,
    servico: 'noghcomanda-api',
    agora: new Date().toISOString(),
  });
});

export default router;
