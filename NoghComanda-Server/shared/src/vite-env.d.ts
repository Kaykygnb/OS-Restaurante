/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_MODO?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
