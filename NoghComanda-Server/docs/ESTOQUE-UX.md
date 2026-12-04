# Estoque — UX do balcão (parcial na branch)

Spec completa de Marcos/Aline. Já na branch `feature/estoque-v1`:

## Feito neste passo
- Quantidades legíveis (fardo/kg/L) — sem milésimos na UI
- Painel com cards + ações rápidas
- Cadastro mínimo / completo (saldo e custo inicial)
- Perda com motivos grandes + preview em R$ + limite cozinha (pendente gerente)
- Lista de compras arredondada na unidade de compra
- Aba **Ficha técnica** no modal do produto + **Controlar estoque** (revenda 1:1)
- Permissões: `estoque.ver`, `estoque.perda`, `estoque.contar`, `estoque.editar`

## Ainda falta (próximos PRs)
- Contagem cega multi-usuário / ordem de prateleira
- Extrato do item com estorno de lançamento manual
- Onboarding 4 passos + barra de progresso
- Importar planilha (UC-05)
- Duplicar ficha / histórico de versões na UI
- Margem de pratos no painel + alerta de custo subindo
- Cancelamento em preparo: escolha devolver/perda na UI do PDV
- Câmera para código de barras

**Não mergear sem aprovação do Kayky.**
