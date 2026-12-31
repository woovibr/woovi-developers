---
id: stablecoin-endpoints
sidebar_position: 2
title: Endpoints
tags:
  - stablecoin
  - api
---

## Rotas da API de Stablecoin

Você pode ver os detalhes completos na [referência da API Stablecoin](/stable).

Todas as rotas ficam sob `/api/v1/stablecoin/` e exigem autenticação com o seu App (header `Authorization`). Cada rota exige um escopo (`scope`) específico no seu App:

| Escopo | Rotas |
| --- | --- |
| `STABLECOIN_DEPOSIT_CREATE` | `quote`, `deposit`, `deposit/approve`, `qualification-options` |
| `STABLECOIN_SUBACCOUNT_CREATE` | `subaccount` (POST — solicitar KYC/KYB), `terms` (GET/POST), `beneficiary-wallets` (POST/PATCH/DELETE, `enforcement`), `deposit-sender-wallets/{id}` (PATCH), `purpose-code-requests/{id}` (PATCH) |
| `STABLECOIN_SUBACCOUNT_LIST` | `subaccount` (listar/detalhe), `wallets`, `subaccount/{id}/wallets`, `subaccount/{id}/balances`, `beneficiary-wallets`, `deposit-sender-wallets`, `purpose-code-requests` (GET) |
| `STABLECOIN_PAYOUT_CREATE` | `payout/quote`, `payout` (criar/aprovar/consultar) |
| `STABLECOIN_SWAP_CREATE` | `swap/quote`, `swap` |

As rotas de qualificação de carteiras e finalidade exigidas pelo reporte ACAM 212 do Banco Central estão em [ACAM 212: qualificação de carteiras e finalidade](./stablecoin-acam212.md).

> A URL base de produção é `https://api.woovi.com`. Caso o App não tenha o escopo necessário, ou tenha sido criado sem escopos, a resposta é `401` com `Unauthorized`.

> Para receber um valor exato em USDT ou USDC, use `outputAmount` no lugar de `value` na cotação e no depósito. Veja [Receber um valor exato em USDT](./stablecoin-exact-amount.md).

### Cotação (Quote)

GET `/api/v1/stablecoin/quote`

Retorna uma cotação BRL → stablecoin **sem criar um depósito**. Use para exibir ao cliente exatamente quanto de stablecoin ele receberia antes de confirmar. A cotação é armazenada em cache por 60 segundos.

Query params:

- `value` (obrigatório sem `outputAmount`) — valor a cotar, **em centavos** de BRL (ex.: `10000` = R$ 100,00)
- `currency` (opcional) — `USDT` | `USDC` (padrão: `USDT`)

```bash
curl --request GET \
  --url 'https://api.woovi.com/api/v1/stablecoin/quote?value=10000&currency=USDT' \
  --header 'Authorization: <SEU_APP_ID>'
```

Resposta:

```json
{
  "status": "ok",
  "quote": {
    "basePrice": 5.25,
    "inputAmount": 100,
    "inputCurrency": "BRL",
    "outputAmount": 19.04,
    "outputCurrency": "USDT",
    "appliedFees": [
      { "type": "In Fee", "amount": 1.5, "currency": "BRL" }
    ],
    "pairName": "BRL/USDT"
  }
}
```

> `inputAmount` e `outputAmount` no retorno da cotação são em unidade de moeda (não em centavos). Caso o provedor não consiga cotar, a resposta é `502` com `{ "status": "error", "error": "Unable to fetch quote" }`.

### Criar um depósito

POST `/api/v1/stablecoin/deposit`

Cria um depósito de stablecoin a partir do saldo em BRL da conta. Retorna `depositId`, `correlationId` e uma cotação com as taxas aplicadas. A aprovação (`/deposit/approve`) é que debita o saldo da conta.

Body:

| campo | tipo | obrigatório | descrição |
| --- | --- | --- | --- |
| `value` | number | sim, sem `outputAmount` | valor em **centavos** de BRL (ex.: `10000` = R$ 100,00) |
| `currency` | string | sim | `USDT` \| `USDC` |
| `network` | string | não | `POLYGON` (padrão) \| `ETHEREUM` \| `BASE` \| `CELO` \| `TRON` |
| `subAccountId` | string | não | subconta a usar; resolvida pela empresa quando omitida |
| `correlationId` | string | não | identificador único para idempotência |
| `destinationWalletAddress` | string | não | carteira de destino explícita para a stablecoin |

```bash
curl --request POST \
  --url https://api.woovi.com/api/v1/stablecoin/deposit \
  --header 'Authorization: <SEU_APP_ID>' \
  --header 'content-type: application/json' \
  --data '{
    "value": 10000,
    "currency": "USDT",
    "network": "POLYGON",
    "correlationId": "my-unique-id"
  }'
```

Resposta:

```json
{
  "status": "PENDING",
  "depositId": "6650abc1234def567890aaaa",
  "correlationId": "my-unique-id",
  "expiration": "2026-06-05T12:00:00.000Z",
  "quote": {
    "inputAmount": 10000,
    "inputCurrency": "BRL",
    "outputAmount": 18.45,
    "outputCurrency": "USDT",
    "rate": 5.42,
    "fee": 50
  }
}
```

Erros comuns (`400`):

```json
{ "error": "value must be a positive number (in cents)" }
{ "error": "currency must be one of: USDT, USDC" }
{ "error": "USDT is not available on BASE. Supported networks: POLYGON, ETHEREUM, CELO, TRON" }
{ "error": "Nenhuma subconta de stablecoin ativa. É necessário um KYB, entre em contato com o suporte." }
```

### Aprovar (liquidar) um depósito

POST `/api/v1/stablecoin/deposit/approve`

Aprova um depósito já criado, identificado pelo `correlationId`, disparando a liquidação on-chain (pagamento do QR Code stablecoin). O depósito passa para `PROCESSING` enquanto a liquidação está em andamento.

Body:

- `correlationId` (obrigatório) — o `correlationId` informado na criação do depósito

```bash
curl --request POST \
  --url https://api.woovi.com/api/v1/stablecoin/deposit/approve \
  --header 'Authorization: <SEU_APP_ID>' \
  --header 'content-type: application/json' \
  --data '{ "correlationId": "my-unique-id" }'
```

Resposta:

```json
{
  "status": "PROCESSING",
  "correlationId": "my-unique-id",
  "depositId": "6650abc1234def567890aaaa"
}
```

A aprovação é rejeitada com `400` quando o depósito não pode ser aprovado, por exemplo: já está `COMPLETED`, já está `PROCESSING`, não há conta de origem para pagar, ou a cotação/pagamento do provedor falhou.

```json
{ "error": "Stablecoin deposit already completed", "correlationId": "my-unique-id", "depositId": "6650abc1234def567890aaaa" }
```

### Acompanhar um depósito

Não há rota de consulta ou listagem de depósitos. O acompanhamento é feito pelos webhooks `STABLECOIN_DEPOSIT_COMPLETED` e `STABLECOIN_DEPOSIT_FAILED` (veja [Webhooks](./stablecoin-webhooks.md)), que trazem o `correlationID` do depósito.

### Carteiras de depósito (INTERNAL float)

GET `/api/v1/stablecoin/wallets`

Retorna os endereços custodiados da subconta ligada ao `companyBankAccount` do AppID. Enviar USDT/USDC/BRLA on-chain para um desses endereços credita o float INTERNAL usado pelo payout.

Exige o escopo `STABLECOIN_SUBACCOUNT_LIST`.

```bash
curl --request GET \
  --url https://api.woovi.com/api/v1/stablecoin/wallets \
  --header 'Authorization: <SEU_APP_ID>'
```

```json
{
  "status": "ok",
  "companyBankAccountId": "682b62fe5afc2e15760223c5",
  "subAccountId": "b3e144dd-7d10-457c-9b85-033085722ed1",
  "wallets": [
    { "address": "0xa5A558fedfCeFa9ac2751649Fa21CA0279F216Ce", "currency": "USDT", "network": "POLYGON" },
    { "address": "TR54aGQPQghGDmHVuTQfSShP3ce8a6pCiT", "currency": "USDT", "network": "TRON" }
  ]
}
```

Para um `subAccountId` explícito: `GET /api/v1/stablecoin/subaccount/{subAccountId}/wallets`.

### Saldos do float INTERNAL

GET `/api/v1/stablecoin/subaccount/{subAccountId}/balances`

Retorna o saldo INTERNAL por ativo (unidade da moeda, não centavos). Faça poll após enviar on-chain para as wallets e só então chame o payout.

Exige o escopo `STABLECOIN_SUBACCOUNT_LIST`.

```bash
curl --request GET \
  --url https://api.woovi.com/api/v1/stablecoin/subaccount/b3e144dd-7d10-457c-9b85-033085722ed1/balances \
  --header 'Authorization: <SEU_APP_ID>'
```

```json
{
  "status": "ok",
  "subAccountId": "b3e144dd-7d10-457c-9b85-033085722ed1",
  "balances": { "USDT": 0.425458, "USDC": 0, "BRLA": 0 }
}
```

### Cotação de payout (USDT/USDC/BRLA → Pix)

GET `/api/v1/stablecoin/payout/quote`

Cota um **Pix alvo em BRL**, debitando float INTERNAL. `value` é em **centavos de BRL** (ex.: `10000` = R$ 100,00). A resposta traz quanto de `currency` será debitado (`inputAmount`).

Exige o escopo `STABLECOIN_PAYOUT_CREATE`.

```bash
curl --request GET \
  --url 'https://api.woovi.com/api/v1/stablecoin/payout/quote?value=10000&currency=USDT' \
  --header 'Authorization: <SEU_APP_ID>'
```

```json
{
  "status": "ok",
  "quote": {
    "basePrice": 5.12,
    "inputAmount": 19.68,
    "inputCurrency": "USDT",
    "outputAmount": 100,
    "outputCurrency": "BRL",
    "pairName": "USDTBRL"
  }
}
```

### Criar um payout (off-ramp para Pix)

POST `/api/v1/stablecoin/payout`

Cria o payout em `PENDING` (mesmo padrão do depósito): cota o **Pix alvo em BRL**, valida o saldo INTERNAL e resolve o beneficiário. **Nenhum dinheiro se move aqui**: o limite **OUT** é consumido e o ticket do provedor é aberto **no approve**.

Confira o `pixKeyOwner` da resposta antes de aprovar. A cotação (`payout/quote`) informa só o preço e **não** valida o beneficiário.

Exige o escopo `STABLECOIN_PAYOUT_CREATE`.

| campo | tipo | obrigatório | descrição |
| --- | --- | --- | --- |
| `value` | number | sim | valor Pix alvo em **centavos de BRL** (ex.: `10000` = R$ 100,00) |
| `currency` | string | sim | `USDT` \| `USDC` \| `BRLA` — ativo INTERNAL a debitar |
| `pixKey` | string | sim, sem `brCode` | chave Pix de destino |
| `brCode` | string | sim, sem `pixKey` | Pix copia e cola. A resposta não traz `pixKeyOwner` |
| `subAccountId` | string | não | subconta a debitar; por padrão, a da conta do App. Só aceita subcontas do mesmo CPF/CNPJ |
| `correlationId` | string | não | idempotência |
| `pixMessage` | string | não | mensagem Pix |

```bash
curl --request POST \
  --url https://api.woovi.com/api/v1/stablecoin/payout \
  --header 'Authorization: <SEU_APP_ID>' \
  --header 'content-type: application/json' \
  --data '{
    "value": 10000,
    "currency": "USDT",
    "pixKey": "beneficiario@example.com",
    "correlationId": "payout-001"
  }'
```

```json
{
  "status": "PENDING",
  "payoutId": "6a721b1e3c785acfaebfa01c",
  "correlationId": "payout-001",
  "pixKey": "beneficiario@example.com",
  "pixKeyOwner": {
    "name": "NOME_DO_BENEFICIARIO",
    "taxId": "***.XXX.XXX-**",
    "bankName": "BANCO_DO_BENEFICIARIO"
  },
  "quote": {
    "inputAmount": 19.68,
    "inputCurrency": "USDT",
    "outputAmount": 100,
    "outputCurrency": "BRL",
    "rate": 5.12,
    "fee": 0.04
  }
}
```

### Aprovar um payout

POST `/api/v1/stablecoin/payout/approve`

Aprova um payout `PENDING` pelo `correlationId`, refaz a cotação, consome o limite **OUT**, abre o ticket no provedor (debita INTERNAL e envia o Pix) e passa para `PROCESSING`. Acima do limite, responde `400` e o payout continua `PENDING`.

```bash
curl --request POST \
  --url https://api.woovi.com/api/v1/stablecoin/payout/approve \
  --header 'Authorization: <SEU_APP_ID>' \
  --header 'content-type: application/json' \
  --data '{ "correlationId": "payout-001" }'
```

```json
{
  "status": "PROCESSING",
  "correlationId": "payout-001",
  "payoutId": "6a721b1e3c785acfaebfa01c"
}
```

### Consultar um payout

- `GET /api/v1/stablecoin/payout/{payoutId}`
- `GET /api/v1/stablecoin/payout?correlationId={correlationId}`

Enquanto não estiver terminal e já existir ticket, o status no provedor é relido (incluindo `PAID` → `COMPLETED`).

### Solicitar uma subconta (KYC/KYB)

POST `/api/v1/stablecoin/subaccount`

Solicita a conta stable de uma pessoa física ou empresa, reaproveitando o KYC já feito na abertura da conta em reais. Exige o escopo `STABLECOIN_SUBACCOUNT_CREATE`. O passo a passo está em [Da conta em reais à conta stable](../psav-as-a-service/conta-reais-para-conta-stable.md).

A análise é **assíncrona**: o resultado chega em `STABLECOIN_SUBACCOUNT_CONFIRMED` ou `STABLECOIN_SUBACCOUNT_REJECTED` (veja [Webhooks](./stablecoin-webhooks.md)). A subconta só opera depois do `CONFIRMED`.

Body (todos os campos são opcionais):

| campo | tipo | descrição |
| --- | --- | --- |
| `companyBankAccountId` | string | conta bancária do titular; é o `accountId` das rotas de BaaS. Por padrão, a conta do App |
| `accountRegisterId` | string | cadastro cujos dados serão usados. Por padrão, o cadastro da conta |

```bash
curl --request POST \
  --url https://api.woovi.com/api/v1/stablecoin/subaccount \
  --header 'Authorization: <SEU_APP_ID>' \
  --header 'content-type: application/json' \
  --data '{
    "companyBankAccountId": "6650def1234abc567890bbbb"
  }'
```

Resposta (`201` na criação, `200` quando a subconta já existia; a rota é idempotente por cadastro):

```json
{
  "subAccountId": null,
  "status": "IN_REVIEW",
  "accountRegisterId": "6650abc1234def567890aaaa",
  "account": "6650def1234abc567890bbbb",
  "correlationId": "0f2c8d6a-1b3e-4f5a-9c7d-8e2a1b4c6d8f"
}
```

O `subAccountId` vem `null` na criação, porque a subconta é aberta no provedor depois da resposta. Guarde o `accountRegisterId` para ligar o webhook ao titular e salve o `subAccountId` quando ele chegar no webhook ou na consulta.

| `status` | Significado |
| --- | --- |
| `IN_REVIEW`, `SUBMITTED` | em análise |
| `AWAITING_DOCUMENTS` | faltam documentos ou o aceite dos termos; envie `rfi.url` ao titular |
| `CONFIRMED` | pronta para operar |
| `REJECTED` | recusada; veja `reasonCode` e `reason` |
| `FAILED` | lacuna no cadastro que só a Woovi corrige |

Erros comuns:

```json
{ "error": "INVALID_ACCOUNT_REGISTER_ID", "correlationId": "..." }
{ "error": "ACCOUNT_REGISTER_NOT_FOUND", "correlationId": "..." }
{ "error": "COMPANY_BANK_ACCOUNT_NOT_FOUND", "correlationId": "..." }
{ "error": "ACCOUNT_REGISTER_MISSING_OFFICIAL_NAME", "correlationId": "..." }
```

> Erros que o chamador pode corrigir retornam `400`. Falhas temporárias retornam `502` (ex.: `STABLE_TERMS_UNAVAILABLE`), indicando que a chamada pode ser repetida.

### Termos da conta stable

- GET `/api/v1/stablecoin/terms` — documentos vigentes, com `bundleKey` e `bundleVersion`
- POST `/api/v1/stablecoin/terms` — registra o aceite que o titular fez na sua interface

Exigem o escopo `STABLECOIN_SUBACCOUNT_CREATE`. Campos, exemplos e erros em [Termos da conta stable](../psav-as-a-service/termos.md).

### Listar subcontas

GET `/api/v1/stablecoin/subaccount`

Lista as subcontas de stablecoin que o App alcança: a da própria conta bancária e as das outras contas abertas com o mesmo CPF/CNPJ. Um App `MASTER` não lista as subcontas dos seus clientes: use o App de cada conta. Veja [AppIDs e contas](../psav-as-a-service/appids-e-contas.md).

```json
{
  "status": "ok",
  "subAccounts": [
    {
      "id": "6650abc1234def567890aaaa",
      "subAccountId": "sub_01HZ...",
      "account": "6650def1234abc567890bbbb",
      "status": "CONFIRMED",
      "createdAt": "2026-06-05T12:00:00.000Z"
    }
  ]
}
```

### Buscar uma subconta

GET `/api/v1/stablecoin/subaccount/{subAccountId}`

```json
{
  "status": "ok",
  "subAccount": {
    "id": "6650abc1234def567890aaaa",
    "subAccountId": "sub_01HZ...",
    "account": "6650def1234abc567890bbbb",
    "status": "CONFIRMED",
    "createdAt": "2026-06-05T12:00:00.000Z"
  }
}
```
