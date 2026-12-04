-- Estoque v1 (livro-razão). Aplicar com prisma migrate deploy
-- ou, em SQLite local com histórico quebrado: prisma db push.

-- Alterações em pedidoItem
ALTER TABLE "pedidoItem" ADD COLUMN "cancelamentoEstoqueAcao" TEXT;
ALTER TABLE "pedidoItem" ADD COLUMN "fichaVersaoId" INTEGER;
ALTER TABLE "pedidoItem" ADD COLUMN "cmvCentavos" INTEGER;

-- itemEstoque
CREATE TABLE "itemEstoque" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nome" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "unidadeBase" TEXT NOT NULL,
    "estoqueMinimo" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "saldoAtual" INTEGER NOT NULL DEFAULT 0,
    "custoMedioAtual" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE TABLE "unidadeConversao" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nome" TEXT NOT NULL,
    "fator" INTEGER NOT NULL,
    "itemId" INTEGER NOT NULL,
    CONSTRAINT "unidadeConversao_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "itemEstoque" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "unidadeConversao_itemId_nome_key" ON "unidadeConversao"("itemId", "nome");

CREATE TABLE "fichaTecnica" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "tamanhoId" INTEGER,
    "tamanhoExtraId" INTEGER,
    "preparoItemId" INTEGER,
    "versao" INTEGER NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "criadaEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "fichaTecnica_tamanhoId_versao_key" ON "fichaTecnica"("tamanhoId", "versao");
CREATE UNIQUE INDEX "fichaTecnica_tamanhoExtraId_versao_key" ON "fichaTecnica"("tamanhoExtraId", "versao");
CREATE UNIQUE INDEX "fichaTecnica_preparoItemId_versao_key" ON "fichaTecnica"("preparoItemId", "versao");

CREATE TABLE "fichaItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "quantidade" INTEGER NOT NULL,
    "fatorPerdaPct" INTEGER NOT NULL DEFAULT 0,
    "fichaId" INTEGER NOT NULL,
    "itemEstoqueId" INTEGER NOT NULL,
    CONSTRAINT "fichaItem_fichaId_fkey" FOREIGN KEY ("fichaId") REFERENCES "fichaTecnica" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "fichaItem_itemEstoqueId_fkey" FOREIGN KEY ("itemEstoqueId") REFERENCES "itemEstoque" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "fichaItem_fichaId_itemEstoqueId_key" ON "fichaItem"("fichaId", "itemEstoqueId");

CREATE TABLE "estoqueMovimento" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "itemId" INTEGER NOT NULL,
    "localId" INTEGER,
    "tipo" TEXT NOT NULL,
    "quantidade" INTEGER NOT NULL,
    "custoUnitMicro" INTEGER NOT NULL,
    "custoTotalCentavos" INTEGER NOT NULL,
    "motivo" TEXT,
    "origemTipo" TEXT NOT NULL,
    "origemId" INTEGER NOT NULL,
    "usuarioId" INTEGER,
    "criadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estornoDeId" INTEGER,
    CONSTRAINT "estoqueMovimento_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "itemEstoque" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "estoqueMovimento_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuario" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "estoqueMovimento_estornoDeId_fkey" FOREIGN KEY ("estornoDeId") REFERENCES "estoqueMovimento" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "estoqueMovimento_origemTipo_origemId_itemId_tipo_key" ON "estoqueMovimento"("origemTipo", "origemId", "itemId", "tipo");
CREATE INDEX "estoqueMovimento_itemId_criadoEm_idx" ON "estoqueMovimento"("itemId", "criadoEm");

CREATE TABLE "inventario" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "status" TEXT NOT NULL DEFAULT 'ABERTO',
    "abertoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fechadoEm" DATETIME,
    "usuarioId" INTEGER
);

CREATE TABLE "inventarioItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "inventarioId" INTEGER NOT NULL,
    "itemId" INTEGER NOT NULL,
    "saldoSistema" INTEGER NOT NULL,
    "saldoContado" INTEGER,
    "diferenca" INTEGER,
    "valorDiferencaCentavos" INTEGER,
    CONSTRAINT "inventarioItem_inventarioId_fkey" FOREIGN KEY ("inventarioId") REFERENCES "inventario" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "inventarioItem_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "itemEstoque" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "inventarioItem_inventarioId_itemId_key" ON "inventarioItem"("inventarioId", "itemId");

CREATE TABLE "fornecedor" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "cnpj" TEXT NOT NULL,
    "razaoSocial" TEXT NOT NULL,
    "nomeFantasia" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
CREATE UNIQUE INDEX "fornecedor_cnpj_key" ON "fornecedor"("cnpj");

CREATE TABLE "fornecedorItemVinculo" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "fornecedorId" INTEGER NOT NULL,
    "cprodFornecedor" TEXT NOT NULL,
    "ean" TEXT,
    "itemId" INTEGER NOT NULL,
    "fatorConversao" INTEGER NOT NULL DEFAULT 1000,
    CONSTRAINT "fornecedorItemVinculo_fornecedorId_fkey" FOREIGN KEY ("fornecedorId") REFERENCES "fornecedor" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "fornecedorItemVinculo_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "itemEstoque" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "fornecedorItemVinculo_fornecedorId_cprodFornecedor_key" ON "fornecedorItemVinculo"("fornecedorId", "cprodFornecedor");

CREATE TABLE "nfeEntrada" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "chave" TEXT NOT NULL,
    "fornecedorId" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'RASCUNHO',
    "caminhoXml" TEXT,
    "payloadJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmadaEm" DATETIME,
    CONSTRAINT "nfeEntrada_fornecedorId_fkey" FOREIGN KEY ("fornecedorId") REFERENCES "fornecedor" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "nfeEntrada_chave_key" ON "nfeEntrada"("chave");

CREATE TABLE "estoqueAlerta" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "itemId" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "mensagem" TEXT NOT NULL,
    "lido" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "estoqueAlerta_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "itemEstoque" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "estoqueAlerta_lido_criadoEm_idx" ON "estoqueAlerta"("lido", "criadoEm");
