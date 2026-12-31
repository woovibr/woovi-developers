---
id: psav-appids-e-contas
title: AppIDs e contas
sidebar_position: 2
description: 'Como o AppID define a conta em uso: AppID MASTER, criação de um AppID por conta e como operar a conta de cada cliente no PSAV as a Service.'
tags:
  - psav
  - baas
  - api
  - appid
---

**O AppID define a conta.** Não existe um parâmetro "agir como a conta X": para operar a conta de um cliente, você usa o AppID **daquela conta** no header `Authorization`.

```bash
--header 'Authorization: <SEU_APP_ID>'
```

Envie o valor cru, sem o prefixo `Bearer`.

## Os dois tipos de AppID

| | AppID MASTER | AppID da conta do cliente |
| --- | --- | --- |
| Ligado a | conta da sua plataforma | conta do cliente |
| Como criar | painel da Woovi ([passo a passo](../baas/baas-api-master.md)) | `POST /api/v1/application` com o MASTER |
| Abrir contas e acompanhar o KYC | sim | use o MASTER |
| Criar outros AppIDs | sim | não |
| Solicitar a conta stable do cliente | sim, informando `companyBankAccountId` | sim, com o corpo vazio |
| Consultar a subconta e o saldo stable do cliente | **não** | sim |
| Depósito e payout do cliente | **não** | sim |

:::caution O MASTER não opera a conta stable do cliente
Um AppID ligado a uma conta só enxerga subcontas da própria conta e das outras contas **abertas** da mesma empresa com o **mesmo CPF/CNPJ**. O MASTER está ligado à conta da plataforma, então `GET /subaccount` com ele não lista os clientes, e um payout com ele usa a subconta da plataforma.
:::

```mermaid
flowchart TD
  M["AppID MASTER<br/>conta da plataforma"] -->|"POST /application"| A["AppID do cliente A"]
  M -->|"POST /application"| B["AppID do cliente B"]
  A --> RA["Conta em reais A"]
  A --> SA["Conta stable A"]
  B --> RB["Conta em reais B"]
  B --> SB["Conta stable B"]
```

## Criar o AppID de uma conta

Você precisa do `accountId` da conta do cliente. Ele chega no webhook `ACCOUNT_REGISTER_APPROVED` (`account.accountId`) e também aparece em `GET /api/v1/account`.

O MASTER precisa do escopo `APPLICATION_POST`.

```bash
curl --request POST \
  --url https://api.woovi.com/api/v1/application \
  --header 'Authorization: <APP_ID_MASTER>' \
  --header 'Content-Type: application/json' \
  --data '{
    "accountId": "6286b467a7910113577e00ce",
    "application": {
      "name": "cliente-123",
      "type": "API",
      "scopes": [
        "ACCOUNT_GET",
        "CHARGE_POST",
        "CHARGE_GET",
        "STABLECOIN_SUBACCOUNT_CREATE",
        "STABLECOIN_SUBACCOUNT_LIST",
        "STABLECOIN_DEPOSIT_CREATE",
        "STABLECOIN_PAYOUT_CREATE"
      ],
      "allowedIPs": ["203.0.113.10"]
    }
  }'
```

Resposta `201`:

```json
{
  "application": {
    "name": "cliente-123",
    "isActive": true,
    "type": "API",
    "clientId": "Client_Id_...",
    "clientSecret": "Client_Secret_...",
    "appID": "<APP_ID_DO_CLIENTE>",
    "scopes": ["ACCOUNT_GET", "CHARGE_POST", "CHARGE_GET", "STABLECOIN_SUBACCOUNT_CREATE", "STABLECOIN_SUBACCOUNT_LIST", "STABLECOIN_DEPOSIT_CREATE", "STABLECOIN_PAYOUT_CREATE"]
  }
}
```

:::caution Esta rota não é idempotente
Cada chamada cria **outro** AppID para a mesma conta. O webhook `ACCOUNT_REGISTER_APPROVED` pode chegar mais de uma vez: antes de chamar, confira se o cliente já tem um AppID salvo e use uma trava por `accountId`, para que duas entregas simultâneas não criem dois.
:::

:::warning Guarde o `clientSecret` e o `appID` agora
O segredo só aparece nesta resposta. Guarde os dois cifrados, no seu back-end, associados ao cliente. Um AppID com escopo de payout movimenta dinheiro: nunca o envie ao navegador nem ao aplicativo.
:::

Três regras evitam a maioria dos erros:

- **Sempre envie `scopes`.** Um AppID sem escopos é recusado nas rotas de stablecoin.
- **Peça só os escopos que a conta usa.** Veja a tabela em [Referência](./referencia.md#escopos).
- **`type` não pode ser `MASTER`.** Só o painel cria um MASTER.

| Erro | Motivo |
| --- | --- |
| `Only MASTER application can create other application types` | a chamada não usou o MASTER |
| `Company bank account not found` | o `accountId` não é de uma conta da sua empresa |
| `Scopes are required` | sua empresa exige escopos explícitos |
| `Invalid scopes: ...` | nome de escopo inexistente |

## Usar como se fosse outra conta

Com o AppID do cliente, as mesmas rotas passam a valer para a conta dele, sem nenhum parâmetro extra:

```bash
# Dados e saldo em reais da conta do cliente
curl https://api.woovi.com/api/v1/account/6286b467a7910113577e00ce \
  --header 'Authorization: <APP_ID_DO_CLIENTE>'

# Cobrança Pix que cai na conta do cliente
curl --request POST \
  --url https://api.woovi.com/api/v1/charge \
  --header 'Authorization: <APP_ID_DO_CLIENTE>' \
  --header 'Content-Type: application/json' \
  --data '{ "correlationID": "pedido-001", "value": 10000 }'

# Subconta stable do cliente
curl https://api.woovi.com/api/v1/stablecoin/subaccount \
  --header 'Authorization: <APP_ID_DO_CLIENTE>'
```

No seu sistema, guarde um registro por cliente:

| Campo | De onde vem |
| --- | --- |
| `correlationID` | você define no onboarding |
| `accountId` | `ACCOUNT_REGISTER_APPROVED` |
| `appID` (cifrado) | `POST /application` |
| `accountRegisterId` | `POST /stablecoin/subaccount`; liga os webhooks da subconta ao cliente |
| `subAccountId` e status | webhook `STABLECOIN_SUBACCOUNT_CONFIRMED` ou `GET /stablecoin/subaccount` |

E escolha a credencial **a partir do cliente autenticado no seu sistema**, nunca de um identificador enviado pelo navegador.

Para remover o acesso, use `DELETE /api/v1/application` (escopo `APPLICATION_DELETE`).

## Leia também

- [Conceitos do BaaS](../baas/conceitos-baas.md)
- [Criar cobranças por conta](../baas/cobrancas-por-conta.md)
- [Movimentando saldo entre contas](../baas/movimentando-saldo.md)
