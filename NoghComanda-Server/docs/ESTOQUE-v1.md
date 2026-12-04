# Estoque v1

Branch: `feature/estoque-v1` — **não mergear sem aprovação do Kayky**.

## O que entrou

- Prisma: `itemEstoque`, `unidadeConversao`, `fichaTecnica`/`fichaItem`, `estoqueMovimento` (só INSERT), inventário, fornecedor/vínculo, `nfeEntrada`, `estoqueAlerta`.
- `pedidoItem.fichaVersaoId`, `cmvCentavos`, `cancelamentoEstoqueAcao`.
- `EstoqueService`: explodir ficha, baixa na venda, estorno, perda, consumo, entrada, NF-e, produção, inventário, recalcular.
- Baixa em `enviarPedido` (mesma transação). Cancelamento trata estoque por status do pedido.
- API `/api/estoque/*` + tela admin **Estoque**.
- Testes Vitest (`npm test` em `server/`).

## Quantidades

Milésimos da unidade base · centavos · micro-reais (R$1 = 1e6) · pontos-base (1% = 100).

## Fora da v1

Múltiplos locais, lote/validade, abater “sem cebola” da ficha, contingência fiscal.
