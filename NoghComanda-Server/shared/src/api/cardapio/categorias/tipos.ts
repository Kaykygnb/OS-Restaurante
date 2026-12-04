/*
 */

/** Forma exata que a API devolve. */
/* Explicação:
 export -> permite que outros arquivos importem essa definição 
 type -> declara um tipo de dado personalizado no typescript
 CategoriaApi -> nome que demos para esse tipo de dado
 O conteudo entre as chaves{} é o tipo de dado que esse tipo de dado vai ter.

 * Usado para tipar o retorno da API "o molde do JSON que o backend devolve"
 * Usado para converter a API no cardápio para o tipo de dado que vamos usar no frontend
*/
export type CategoriaApi = { // * Tipo de dados usado para tipar o retorno da API
  id: number // No banco é numero inteiro no frontend é string para facilitar o uso de keys React=
  nome: string // No banco é unico e case-insensitive (pt-BR)
  ordem: number // Posição na lista.
  status: boolean // true = ativa, false = pausada.
  /** Nomes auxiliares ao criar produto nesta categoria. */
  tamanhosPadrao: string[]
  createdAt: string // Data de criação da categoria.
  updatedAt: string // Data de atualização da categoria.
}


// ! POST
// Usado nas operações POST (criar) 
/* Explicação:
 export -> permite que outros arquivos importem essa definição 
 type -> declara um tipo de dado personalizado no typescript
 CategoriaApi -> nome que demos para esse tipo de dado
*/
export type CriarCategoriaBody = { // * Tipo de dados usado para representar os dados que o frontend envia para o backend quando deseja criar uma categoria
  nome: string
  ordem?: number
  tamanhosPadrao?: string[]
}

/**
 * Payload de atualização parcial.
 * - `nome`   → rename
 * - `ordem`  → drag & drop / reordenação
 * - `status` → pausar (`false`) ou despausar (`true`)
 */
// ! PUT
// Usado nas operações PUT (atualizar)
/* Explicação:
Aqui todas as propriedades são opcionais porque fazemos uma atualização parcial
ou seja, não podemos enviar todas as propriedades, apenas as que queremos atualizar
*/
export type AtualizarCategoriaBody = { // * Tipo de dados usado para representar os dados que o frontend envia para o backend quando deseja atualizar uma categoria
  nome?: string // ? -> significa que a propriedade é opcional
  ordem?: number // ? -> significa que a propriedade é opcional
  status?: boolean // ? -> significa que a propriedade é opcional
  tamanhosPadrao?: string[]
}
