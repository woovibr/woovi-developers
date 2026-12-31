---
title: Adicionando filtro de IP à sua API
tags:
  - api
  - security
---

Como forma de garantir uma melhor segurança no uso da sua API, você pode adicionar uma lista de permissões de IP à sua API.
Assim, apenas os IPs que estão na lista de permissões poderão acessar sua API.

Vamos ver como você pode adicionar uma lista de permissões de IP à sua API.

## Adicionando uma lista de permissões de IP à sua API

Primeiramente, como um requisito, você precisa ter uma API criada.
Se você ainda não criou uma API, pode seguir os passos no guia [Primeiros Passos](./api-getting-started.md).

Após criar a API, você pode acessar os detalhes dela clicando no nome da API na [lista de APIs](https://app.woovi.com.br/home/applications/tab/list).

![Detalhe da API](./__assets__/api-detail-route.png)

Nos detalhes da API, você pode clicar na seção de "IPs permitidos" para adicionar um novo IP.

Após clicar no modal, irá aparecer um campo onde poderá inserir o IP que deseja adicionar à lista de permissões.

![Detalhe da API mostrando o modal de adição de IPs](./__assets__/api-detail-allowed-ip-modal.png)

Após a adição, será necessário efetuar a confirmação utilizando um código multi-fator,
é o meio de assegurar que somente você poderá adicionar IPs à lista de permissões.

Após a confirmação, o IP será adicionado à lista de permissões e poderá acessar a API.

Lembrando que, caso não tenha adicionado nenhum IP a lista de permissões, a API poderá estar
sendo utilizada por quaisquer IPs.

## Definindo os IPs permitidos ao criar a aplicação pela API

Se você cria aplicações com [`POST /api/v1/application`](/api#tag/application), envie os IPs no campo `allowedIPs`, dentro de `application`:

```bash
curl --request POST \
  --url https://api.woovi.com/api/v1/application \
  --header 'Authorization: <MASTER_APP_ID>' \
  --header 'Content-Type: application/json' \
  --data '{
    "accountId": "6286b467a7910113577e00ce",
    "application": {
      "name": "Pagamentos",
      "type": "API",
      "scopes": ["PAYMENT_POST"],
      "allowedIPs": ["<IP_PUBLICO_DO_SEU_SERVIDOR>"]
    }
  }'
```

- Use o IP público de saída do seu servidor. IPs privados e reservados são recusados.
- Com pelo menos um IP na lista, a aplicação só responde a chamadas feitas a partir dos IPs permitidos, inclusive em consultas.
- Os IPs permitidos da empresa e do parceiro também valem para a aplicação.
- A resposta não devolve o campo `allowedIPs`.

Em [`POST /api/v1/partner/application`](/api#tag/partner-request-access/POST/api/v1/partner/application), o campo é o mesmo.

### Quando o IP é obrigatório

Algumas empresas exigem um IP permitido para enviar dinheiro pela API. Nesse caso:

- a aplicação que envia dinheiro precisa ter um IP permitido, próprio ou herdado da empresa ou do parceiro;
- a aplicação usada para criar outras aplicações, como a `MASTER`, também precisa.

Sem um IP permitido, essas chamadas retornam `401`:

```json
{
  "error": "An allowed IP is required on this application to move money out"
}
```

Se a aplicação `MASTER` ainda não tem um IP permitido, adicione-o primeiro pela plataforma.

### E se a aplicação já existe?

Não há endpoint em `/api/v1/application` para alterar os IPs de uma aplicação existente. Adicione o IP pela plataforma, como mostrado acima, ou crie outra aplicação já com `allowedIPs`.

## Como posso pegar o IP da minha máquina?

Existe algumas ferramentas que facilitam a obtenção do IP da sua máquina, como por exemplo:

- [Meu IP](https://meuip.com/).
- [ifconfig.me](https://ifconfig.me/)

Com essas ferramentas, é possível saber qual IP você deve inserir na lista de permissões da sua API.
