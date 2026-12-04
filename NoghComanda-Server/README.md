# Nogh Comanda Server

API + dois fronts no mesmo programa.

```
NoghComanda-Server/
  server/           # API :4000
  administrativo/   # painel conta (e-mail) :5173
  usuario/          # operadores PIN :5174  ← NoghComanda-Client
```

Documentação:

- Como funciona → **[../COMO-FUNCIONA.md](../COMO-FUNCIONA.md)**  
- Plano de revisão / implementação → **[../PLANO-REVISAO.md](../PLANO-REVISAO.md)**

## Desenvolvimento

```bash
cd NoghComanda-Server
npm install
npm run dev
```

| Serviço | URL |
|---|---|
| API | http://127.0.0.1:4000 |
| Administrativo | http://127.0.0.1:5173 |
| Usuário | http://127.0.0.1:5174 |

## Produção

```bash
npm run start:prod
```

- `/` → administrativo  
- `/usuario/` → front usuário  
- `/api` → API  

## Prisma

```bash
npm run prisma:generate
npm run prisma:migrate
```

`.env` em `server/.env`.
