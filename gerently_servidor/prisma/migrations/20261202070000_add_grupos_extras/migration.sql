-- AlterTable
ALTER TABLE "tamanho" ADD COLUMN "custoMedioCentavos" INTEGER;

-- CreateTable
CREATE TABLE "grupoExtra" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nome" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "status" BOOLEAN NOT NULL DEFAULT true,
    "minEscolhas" INTEGER NOT NULL DEFAULT 0,
    "maxEscolhas" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "grupoExtraCategoria" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "grupoExtraId" INTEGER NOT NULL,
    "categoriaId" INTEGER NOT NULL,
    CONSTRAINT "grupoExtraCategoria_grupoExtraId_fkey" FOREIGN KEY ("grupoExtraId") REFERENCES "grupoExtra" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "grupoExtraCategoria_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "categoria" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "grupoExtraExclusao" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "grupoExtraId" INTEGER NOT NULL,
    "produtoId" INTEGER NOT NULL,
    CONSTRAINT "grupoExtraExclusao_grupoExtraId_fkey" FOREIGN KEY ("grupoExtraId") REFERENCES "grupoExtra" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "grupoExtraExclusao_produtoId_fkey" FOREIGN KEY ("produtoId") REFERENCES "produto" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "extra" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "status" BOOLEAN NOT NULL DEFAULT true,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "minEscolhas" INTEGER NOT NULL DEFAULT 0,
    "maxEscolhas" INTEGER NOT NULL DEFAULT 1,
    "grupoExtraId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "extra_grupoExtraId_fkey" FOREIGN KEY ("grupoExtraId") REFERENCES "grupoExtra" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "tamanhoExtra" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nome" TEXT NOT NULL,
    "precoCentavos" INTEGER NOT NULL,
    "custoMedioCentavos" INTEGER,
    "codigo" TEXT NOT NULL,
    "codigoBarras" TEXT,
    "status" BOOLEAN NOT NULL DEFAULT true,
    "extraId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "tamanhoExtra_extraId_fkey" FOREIGN KEY ("extraId") REFERENCES "extra" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_produto" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "imageUrl" TEXT,
    "status" BOOLEAN NOT NULL DEFAULT true,
    "tipo" TEXT NOT NULL DEFAULT 'ITEM',
    "exigePreparo" BOOLEAN NOT NULL DEFAULT true,
    "categoriaId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "produto_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "categoria" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_produto" ("categoriaId", "createdAt", "descricao", "id", "imageUrl", "nome", "status", "tipo", "updatedAt") SELECT "categoriaId", "createdAt", "descricao", "id", "imageUrl", "nome", "status", "tipo", "updatedAt" FROM "produto";
DROP TABLE "produto";
ALTER TABLE "new_produto" RENAME TO "produto";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "grupoExtraCategoria_grupoExtraId_categoriaId_key" ON "grupoExtraCategoria"("grupoExtraId", "categoriaId");

-- CreateIndex
CREATE UNIQUE INDEX "grupoExtraExclusao_grupoExtraId_produtoId_key" ON "grupoExtraExclusao"("grupoExtraId", "produtoId");

-- CreateIndex
CREATE UNIQUE INDEX "tamanhoExtra_codigo_key" ON "tamanhoExtra"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "tamanhoExtra_extraId_nome_key" ON "tamanhoExtra"("extraId", "nome");

