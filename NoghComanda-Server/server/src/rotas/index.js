/**
 * Agregador das rotas da API (`/api/...`).
 * Montado em `server.js` sob o prefixo `/api`.
 */
import { Router } from 'express';
import { exigirAuth } from '../middlewares/auth.js';
import health from './health.js';
import categorias from './categorias.js';
import produtos from './produtos.js';
import uploads from './uploads.js';
import gruposExtras from './grupos-extras.js';
import extras from './extras.js';
import estabelecimento from './estabelecimento.js';
import fiscal from './fiscal.js';
import operacao from './operacao.js';
import taxaServico from './taxa-servico.js';
import entrega from './entrega.js';
import agendamento from './agendamento.js';
import impressoras from './impressoras.js';
import documentosImpressao from './documentos-impressao.js';
import modeloNota from './modelo-nota.js';
import mesas from './mesas.js';
import formasPagamento from './formas-pagamento.js';
import vendas from './vendas.js';
import usuarios from './usuarios.js';
import conta from './conta.js';
import conexoes from './conexoes.js';
import caixas from './caixas.js';
import caixaSessoes from './caixa-sessoes.js';
import externos from './externos.js';
import estoque from './estoque.js';

const router = Router();

router.use(exigirAuth);

router.use('/health', health);
router.use('/externos', externos);

// Cardápio
router.use('/categorias', categorias);
router.use('/produtos', produtos);
router.use('/uploads', uploads);
router.use('/grupos-extras', gruposExtras);
router.use('/extras', extras);
// Configurações (1 domínio = 1 endpoint)
router.use('/estabelecimento', estabelecimento);
router.use('/fiscal', fiscal);
router.use('/operacao', operacao);
router.use('/taxa-servico', taxaServico);
router.use('/entrega', entrega);
router.use('/agendamento', agendamento);

// Impressão
router.use('/impressoras', impressoras);
router.use('/documentos-impressao', documentosImpressao);
router.use('/modelo-nota', modeloNota);

// Vendas
router.use('/mesas', mesas);
router.use('/formas-pagamento', formasPagamento);
router.use('/vendas', vendas);

// Caixa (multi-terminal)
router.use('/caixas', caixas);
router.use('/caixa-sessoes', caixaSessoes);

// Equipe (PDV) + conta do painel + rede
router.use('/usuarios', usuarios);
router.use('/conta', conta);
router.use('/conexoes', conexoes);

// Estoque (livro-razão)
router.use('/estoque', estoque);

export default router;
