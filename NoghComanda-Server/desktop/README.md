# Nogh Comanda Server (Electron)

App de desktop que sobe a API e serve os painéis **administrativo** + **usuário**.

Ícone: `../../icons/server` (copiado em `assets/`).

## Dev

```bash
# 1) Build dos fronts (uma vez / quando mudar UI)
cd ..
npm run build

# 2) Instalar deps do desktop
cd desktop
npm install

# 3) Abrir
npm start
```

Ou na raiz do Server: `npm run desktop:dev`

## Empacotar (Windows .exe)

```bash
cd NoghComanda-Server
npm run dist:desktop
```

Saída: `desktop/dist-installer/`.

## Client

No Client, use preset **Prod**: mesma porta da API (4000) → abre `/usuario/`.
