export function naoEncontrado(req, res) {
  res.status(404).json({ erro: 'Rota não encontrada' });
}

export function tratarErros(err, req, res, next) {
  console.error(err);

  if (err.code === 'P2002') {
    return res.status(409).json({ erro: 'Registro já existe (campo único)' });
  }

  if (err.code === 'P2025') {
    return res.status(404).json({ erro: 'Registro não encontrado' });
  }

  const status = err.status || 500;
  res.status(status).json({
    erro: err.message || 'Erro interno do servidor',
  });
}
