import { PrismaClient } from '@prisma/client';

/**
 * * SQLite + estoque: WAL e busy_timeout evitam corrida entre vendas simultâneas
 *   (um único processo de servidor — ver spec estoque §7).
 */
export const prisma = new PrismaClient();

async function configurarSqlite() {
  try {
    // * journal_mode retorna uma linha → queryRaw (executeRaw quebra no SQLite)
    await prisma.$queryRawUnsafe('PRAGMA journal_mode=WAL');
    await prisma.$queryRawUnsafe('PRAGMA busy_timeout=5000');
  } catch {
    // * Postgres/outros: ignore
  }
}

void configurarSqlite();
