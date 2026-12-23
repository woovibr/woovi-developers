---
id: stablecoin-exact-amount
sidebar_position: 3.5
title: Receber um valor exato em USDT
description: 'Use o campo outputAmount para criar um depósito de stablecoin que entrega um valor exato em USDT ou USDC.'
tags:
  - stablecoin
  - api
---

Precisa receber exatamente 100 USDT, por exemplo para pagar uma fatura? Envie `outputAmount` com o valor em stablecoin, e a Woovi calcula quantos reais serão debitados, já com as taxas.

## Qual campo usar

Envie **apenas um** destes campos na cotação e no depósito:

| Campo | O que você define | Unidade |
| --- | --- | --- |
| `outputAmount` | a stablecoin a receber | USDT ou USDC, até 6 casas decimais (`33.33` = 33,33 USDT) |
| `grossAmount` | o total em reais debitado da conta, com as taxas | centavos de BRL (`10000` = R$ 100,00) |
| `value` | os reais convertidos, com a taxa Woovi cobrada à parte | centavos de BRL (`10000` = R$ 100,00) |

## 1. Cotar (opcional)

```bash
curl --request GET \
  --url 'https://api.woovi.com/api/v1/stablecoin/quote?outputAmount=33.33&currency=USDT' \
  --header 'Authorization: <SEU_APP_ID>'
```

Trecho da resposta:

```json
{
  "status": "ok",
  "quote": {
    "inputAmount": 190.51,
    "wooviFee": 3.89,
    "grossAmount": 194.4,
    "outputAmount": 33.33,
    "outputCurrency": "USDT"
  }
}
```

`grossAmount` é o total em reais que será debitado da conta. Na resposta, os valores vêm em unidade de moeda, não em centavos.

## 2. Criar o depósito

```bash
curl --request POST \
  --url https://api.woovi.com/api/v1/stablecoin/deposit \
  --header 'Authorization: <SEU_APP_ID>' \
  --header 'content-type: application/json' \
  --data '{
    "outputAmount": 33.33,
    "currency": "USDT",
    "correlationId": "my-unique-id"
  }'
```

O valor em reais é cotado de novo nesta chamada e pode mudar em relação à cotação anterior. O valor em stablecoin não muda. Confira o `quote.grossAmount` da resposta antes de aprovar.

## 3. Aprovar

```bash
curl --request POST \
  --url https://api.woovi.com/api/v1/stablecoin/deposit/approve \
  --header 'Authorization: <SEU_APP_ID>' \
  --header 'content-type: application/json' \
  --data '{ "correlationId": "my-unique-id" }'
```

A aprovação debita o saldo em reais da conta. Acompanhe a conclusão pelos [webhooks](./stablecoin-webhooks.md).

## Erros

Todos retornam `400`:

| `errorCode` | O que fazer |
| --- | --- |
| `STABLE_DEPOSIT_OUTPUT_MISMATCH` | O provedor não confirmou o valor exato. Tente de novo. |
| `STABLE_DEPOSIT_QUOTE_UNAVAILABLE` | Não foi possível cotar. Tente de novo. |
| `STABLE_DEPOSIT_FEE_UNAVAILABLE` | Não foi possível calcular a taxa. Tente de novo. |
| `STABLE_DEPOSIT_OUTPUT_AMOUNT_NOT_SUPPORTED` | `outputAmount` só vale para depósitos em BRL pagos com Pix. Use `value`. |

Enviar mais de um dos três campos, zero ou mais de 6 casas decimais também retorna `400`, com a explicação em `error`.
