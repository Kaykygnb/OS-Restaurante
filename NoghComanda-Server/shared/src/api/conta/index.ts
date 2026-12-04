import { api } from '../http'
import type { ContaApi, LoginContaBody } from './tipos'

export type { ContaApi, LoginContaBody }

export function loginConta(body: LoginContaBody) {
  return api<ContaApi>('/conta/login', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}
