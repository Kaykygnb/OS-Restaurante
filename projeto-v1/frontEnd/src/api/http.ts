import { API_BASE } from './config' // Imporamos a URL da API base do backend



// * Classe personalizada e exportada para ser usada em outros arquivos
// Classe que representa erros HTTP
export class ApiError extends Error { // A classe ApiError herda da classe nativa (Error) do JavaScript
  status: number // Status HTTP ex: 404, 500, 200, etc.

  constructor(status: number, message: string) { // Método construtor executado sempre que a classe é instanciada
    // Passamos dois parametros para o construtor: status e message(mensagem de erro) 
    // para inicializar a classe é necessário passar esses parametros para a classe nativa (Error) do JavaScript
    /* Exemplo de uso:
    !Quando criarmos uma instância da classe ApiError, passamos o status e a mensagem de erro para o construtor
    * const erro = new ApiError(404, 'Página não encontrada')
    Isso cria uma instância da classe ApiError com o status 404 e a mensagem 'Página não encontrada'
    ao executar esse código, o JavaScript chama automaticamente o construtor, atribuindo aos porãmetros
    status =404 e message ='Página não encontrada'
    */
    super(message) // Executando o construtor da classe pai (Error) do JavaScript, passando a mensagem de erro para o construtor da classe pai
    this.name = 'ApiError' // Nome da classe, isso é usado para identificar o tipo de erro
    this.status = status // Status HTTP, isso é usado para identificar o status do erro
  }
}



// Função que faz a requisição HTTP para a API base do backend
export async function api<T>(
  path: string, 
  init?: RequestInit): 
  Promise<T> 
  { 
  // T -> Tipo genérico
  
  // Função que faz a requisição HTTP para a API base do backend
  let res: Response // Variável sem valor inicial, será atribuida com o resultado da requisição HTTP
  // * Execução da requisição HTTP para a API base do backend
  try { // Bloco de código no qual vamos tentar fazer a requisição HTTP para a API base do backend em caso de erro passamos para o bloco catch
    res = await fetch(`${API_BASE}${path}`, { // Faz a requisição HTTP para a API base do backend
      ...init,// (...) -> Spread operator, nesse contexto ele expalha as propriedades do objeto init para dentro do objeto fetch
      headers: { // Headers -> Cabeçalhos da requisição HTTP, nesse contexto estamos adicionando o header Content-Type com o valor application/json
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}), // (...) -> Spread operator, nesse contexto ele expalha as propriedades do objeto init?.headers para dentro do objeto headers
      },
    })
  } catch (err) // ! Bloco de código no qual vamos tratar o erro caso a requisição HTTP para a API base do backend falhe
  {
    const causa = // Constante que recebe 
      err instanceof Error && 'cause' in err 
        ? String((err as Error & { cause?: unknown }).cause ?? '')
        : ''
    const detalhe =
      causa.includes('bad port') || API_BASE.includes(':6666')
        ? ` Porta bloqueada pelo navegador. Use outra porta (ex.: 3001), não 6666.`
        : ''
    throw new ApiError(
      0,
      `Não foi possível conectar em ${API_BASE}.${detalhe}`,
    )
  }

  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    const mensagem =
      typeof data?.erro === 'string' ? data.erro : 'Erro na comunicação com a API'
    throw new ApiError(res.status, mensagem)
  }

  return data as T
}
