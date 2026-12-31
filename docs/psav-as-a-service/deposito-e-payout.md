---
id: psav-deposito-e-payout
title: Depósito e payout
sidebar_position: 6
description: 'Compre stablecoin com o saldo em reais e pague via Pix com stablecoin: cotar, criar, validar o beneficiário e só então aprovar.'
tags:
  - psav
  - stablecoin
  - payout
---

As duas operações seguem o mesmo padrão: **cotar → criar → conferir → aprovar**. Criar não move dinheiro. **Aprovar move.**

Use sempre o AppID **da conta do cliente**, com a conta stable em `CONFIRMED`.

| | Depósito | Payout |
| --- | --- | --- |
| Sentido | reais → stablecoin | stablecoin → Pix |
| Sai de | conta em reais | saldo da conta stable |
| Vai para | conta stable ou carteira externa | chave Pix ou BR Code |
| Escopo | `STABLECOIN_DEPOSIT_CREATE` | `STABLECOIN_PAYOUT_CREATE` |

## Depósito: comprar stablecoin

```bash
# 1. Cotar
curl 'https://api.woovi.com/api/v1/stablecoin/quote?value=10000&currency=USDT' \
  --header 'Authorization: <APP_ID_DO_CLIENTE>'

# 2. Criar
curl --request POST \
  --url https://api.woovi.com/api/v1/stablecoin/deposit \
  --header 'Authorization: <APP_ID_DO_CLIENTE>' \
  --header 'Content-Type: application/json' \
  --data '{
    "grossAmount": 10000,
    "currency": "USDT",
    "correlationId": "deposito-001"
  }'

# 3. Aprovar
curl --request POST \
  --url https://api.woovi.com/api/v1/stablecoin/deposit/approve \
  --header 'Authorization: <APP_ID_DO_CLIENTE>' \
  --header 'Content-Type: application/json' \
  --data '{ "correlationId": "deposito-001" }'
```

Os valores de entrada são em **centavos de BRL**. Envie exatamente um:

- `grossAmount` (recomendado): total debitado, com a tarifa Woovi já incluída;
- `value`: valor da compra, com a tarifa Woovi cobrada **por cima**;
- `outputAmount`: quantidade exata de stablecoin a receber. Veja [Receber um valor exato](../stablecoin/stablecoin-exact-amount.md).

### Para onde vai a stablecoin

| `destinationWalletAddress` | Destino | Pode ser usada no payout? |
| --- | --- | --- |
| omitido | saldo da conta stable do cliente | **sim** |
| carteira externa | a carteira informada, na `network` escolhida | não |

Carteira externa exige qualificação do beneficiário. Veja [ACAM 212](../stablecoin/stablecoin-acam212.md). O resultado chega por webhook; veja o [fluxo de depósito](../stablecoin/stablecoin-flow.md).

## Payout: pagar via Pix com stablecoin

:::warning A cotação não valida o beneficiário
`GET /payout/quote` recebe só valor e moeda: ela informa o **preço**. Quem valida a chave Pix e devolve o nome do titular é o `POST /payout`, que cria o pagamento em `PENDING` **sem enviar o Pix**. Confira o beneficiário nessa resposta e só depois aprove.
:::

```mermaid
sequenceDiagram
    participant U as Seu cliente
    participant E as Sua empresa
    participant W as Woovi
    participant P as Pix
    E->>W: 1. GET /payout/quote (preço)
    W-->>E: USDT necessário e tarifas
    E->>W: 2. POST /payout (chave Pix)
    Note over W: Confere saldo e valida a chave
    W-->>E: PENDING + pixKeyOwner
    E->>U: 3. "Pagar R$ 100,00 para MARIA S.?"
    alt Confirmou
        U->>E: Sim
        E->>W: 4. POST /payout/approve
        Note over W: Refaz a cotação, confere saldo e limite
        W->>P: Envia o Pix
        W->>E: STABLECOIN_PAYOUT_COMPLETED
    else Não é a pessoa certa
        U->>E: Não
        Note over E,W: Não aprove. Nada foi debitado
    end
```

### 1. Cotar

```bash
curl 'https://api.woovi.com/api/v1/stablecoin/payout/quote?value=10000&currency=USDT' \
  --header 'Authorization: <APP_ID_DO_CLIENTE>'
```

`value` é o Pix que o beneficiário recebe, em centavos de BRL. `quote.inputAmount` é quanto sai do saldo stable.

`quote.wooviFee`, quando presente, é cobrada **em reais**, na aprovação. Ela não é descontada do Pix.

#### Quem paga a tarifa Woovi

| Configuração | De onde sai a tarifa |
| --- | --- |
| padrão | conta em reais do cliente |
| tarifa na conta padrão, sempre usada em [conta PF](../baas/kyc/api-onboarding-conta-pf.mdx) | conta padrão da sua empresa |

Mantenha saldo em reais na conta que paga. Se a conta padrão da sua empresa não tiver saldo para a tarifa, o payout é recusado com `FEE_PAYER_NOT_ENOUGH_BALANCE`, na criação ou na aprovação. Para saber qual configuração vale para você, fale com o [suporte](../baas/suporte-baas.md).

### 2. Criar e validar o beneficiário

```bash
curl --request POST \
  --url https://api.woovi.com/api/v1/stablecoin/payout \
  --header 'Authorization: <APP_ID_DO_CLIENTE>' \
  --header 'Content-Type: application/json' \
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

Pontos de atenção:

- **O saldo é conferido antes da chave.** Sem saldo stable suficiente, a resposta é `400` e o beneficiário não chega a ser validado.
- Envie `pixKey` **ou** `brCode`, nunca os dois. Com `brCode`, o `pixKeyOwner` **não** é devolvido.
- Repetir o `correlationId` devolve o payout já criado. Para corrigir a chave ou o valor, use um `correlationId` **novo**.

### 3. Conferir

Mostre `pixKeyOwner.name`, `taxId` e `bankName` a quem autoriza o pagamento. Se você já conhece o beneficiário, compare também no seu back-end e pare se não bater.

Se estiver errado, **não aprove**. Não há rota de cancelamento: um payout `PENDING` não debita saldo nem consome limite. Marque-o como descartado no seu sistema para que ninguém o aprove depois.

### 4. Aprovar

```bash
curl --request POST \
  --url https://api.woovi.com/api/v1/stablecoin/payout/approve \
  --header 'Authorization: <APP_ID_DO_CLIENTE>' \
  --header 'Content-Type: application/json' \
  --data '{ "correlationId": "payout-001" }'
```

Na aprovação, a Woovi **refaz a cotação**, confere saldo e limite de saída, debita a stablecoin e envia o Pix. O beneficiário recebe o valor em BRL pedido, mas o total em USDT pode variar em relação à primeira cotação. Se houver demora entre criar e aprovar, avise o cliente.

Acima do limite, a resposta é `400` e o payout continua `PENDING`.

:::caution `PROCESSING` não é pago
Só dê baixa com `STABLECOIN_PAYOUT_COMPLETED`. Se a chamada de aprovação der _timeout_, consulte `GET /api/v1/stablecoin/payout?correlationId=payout-001` antes de qualquer nova tentativa, e nunca crie outro payout às cegas.
:::

Um Pix pago ainda pode ser devolvido dias depois. Veja [Webhooks do payout](../stablecoin/stablecoin-payout-flow.md#webhooks-do-payout).

### Por que não consultar a chave antes?

As consultas de chave Pix sem pagamento têm [limite por conta](../baas/consultas-chave-pix-sem-pagamento.md). O `POST /payout` já devolve o titular, então ele basta.

## Consultar o saldo stable

```bash
curl https://api.woovi.com/api/v1/stablecoin/subaccount/<SUB_ACCOUNT_ID>/balances \
  --header 'Authorization: <APP_ID_DO_CLIENTE>'
```

```json
{
  "status": "ok",
  "subAccountId": "b3e144dd-7d10-457c-9b85-033085722ed1",
  "balances": { "USDT": 19.04, "USDC": 0, "BRLA": 0 }
}
```

Os saldos vêm na unidade da moeda, não em centavos. Para receber stablecoin de fora, use os endereços de `GET /api/v1/stablecoin/wallets` e confira **ativo e rede** antes de enviar.
