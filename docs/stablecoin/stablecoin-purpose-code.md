---
id: stablecoin-purpose-code
sidebar_position: 10
title: 'Como informar a finalidade de um depósito retido'
sidebar_label: Informar finalidade
tags:
  - stablecoin
  - api
  - compliance
---

Um depósito recebido sem finalidade fica retido (`DEPOSIT_HOLD`) até você informar o `purposeCode`. Você pode informar pela tela da Woovi ou pela API. As regras completas, os escopos do AppID e a tabela de erros estão em [ACAM 212](./stablecoin-acam212.md).

## Pela tela

A tela aparece para administradores e usuários com permissão de pagamentos, em empresas com Stablecoin e este recurso liberados.

### 1. Abra Stablecoin > Pendências de finalidade

O aviso no topo mostra quantas operações esperam uma finalidade.

![Lista de pendências de finalidade com um depósito retido](./__assets__/purpose-code-1-list.png)

### 2. Clique em **Informar finalidade**

![Janela Informar finalidade, ainda sem valor escolhido](./__assets__/purpose-code-2-dialog.png)

### 3. Escolha o **Valor da operação**

A lista de finalidades mostra só os códigos aceitos na faixa escolhida.

![Faixa até US$ 50 mil escolhida e a lista de finalidades aberta](./__assets__/purpose-code-3-band.png)

### 4. Escolha a **Finalidade da operação** e clique em **Enviar finalidade**

![Finalidade 46002 escolhida e o botão Enviar finalidade habilitado](./__assets__/purpose-code-4-selected.png)

Se a finalidade for recusada, a linha fica com o status **Falhou** e mostra o motivo. Clique em **Informar finalidade** de novo para corrigir.

## Pela API

### 1. Liste as pendências

```bash
curl --url 'https://api.woovi.com/api/v1/stablecoin/purpose-code-requests?status=PENDING' \
  --header 'Authorization: <SEU_APP_ID>'
```

```json
{
  "purposeCodeRequests": [
    {
      "id": "6b2d11ee02ee1736865d7b22",
      "kind": "DEPOSIT_HOLD",
      "status": "PENDING",
      "subAccountId": "00000000-0000-4000-8000-000000000001",
      "aveniaTicketId": null,
      "aveniaDepositHoldId": "00000000-0000-4000-8000-000000000002",
      "linkedEntity": null,
      "purposeCode": null,
      "failureReason": null,
      "resolvedAt": null,
      "createdAt": "2026-12-24T12:37:02.676Z"
    }
  ],
  "cursor": null
}
```

Guarde o `id`: ele vai na URL do passo 3.

### 2. Escolha o código pela faixa de valor

```bash
curl --url 'https://api.woovi.com/api/v1/stablecoin/qualification-options' \
  --header 'Authorization: <SEU_APP_ID>'
```

A resposta traz todos os códigos e países. Um trecho:

```json
{
  "purposeCodes": [
    {
      "code": "12995",
      "group": {
        "pt": "Comércio exterior",
        "en": "Foreign trade",
        "es": "Comercio exterior"
      },
      "description": {
        "pt": "Compra ou venda de mercadoria",
        "en": "Purchase or sale of goods",
        "es": "Compra o venta de mercancías"
      },
      "bands": ["UP_TO_50K"]
    },
    {
      "code": "46002",
      "group": {
        "pt": "Serviços diversos",
        "en": "Miscellaneous services",
        "es": "Servicios diversos"
      },
      "description": {
        "pt": "Serviços de computação e de informação",
        "en": "Computer and information services",
        "es": "Servicios de informática y de información"
      },
      "bands": ["UP_TO_50K", "ABOVE_50K"]
    }
  ],
  "countries": [{ "code": "AD", "name": "Andorra" }]
}
```

O Banco Central tem uma tabela para cada faixa de valor em USD. Use apenas códigos cujo `bands` inclua a faixa da operação:

| Valor da operação   | `bands`     |
| ------------------- | ----------- |
| Até USD 50 mil      | `UP_TO_50K` |
| Acima de USD 50 mil | `ABOVE_50K` |

No exemplo, `12995` só serve para operações de até USD 50 mil, e `46002` serve para as duas faixas.

### 3. Informe a finalidade

```bash
curl --request PATCH \
  --url 'https://api.woovi.com/api/v1/stablecoin/purpose-code-requests/<ID_DA_PENDENCIA>' \
  --header 'Authorization: <SEU_APP_ID>' \
  --header 'Content-Type: application/json' \
  --data '{ "purposeCode": "46002" }'
```

Quando a finalidade é aceita, a pendência volta como `RESOLVED`:

```json
{
  "id": "6650abc1234def567890cccc",
  "kind": "DEPOSIT_HOLD",
  "status": "RESOLVED",
  "subAccountId": "6965563f1ad794345eb3ee3a",
  "aveniaTicketId": null,
  "aveniaDepositHoldId": "b8a6e1c2-0f3d-4d1e-9a7b-2c3d4e5f6a7b",
  "linkedEntity": null,
  "purposeCode": "46002",
  "failureReason": null,
  "resolvedAt": "2026-11-15T13:20:00.000Z",
  "createdAt": "2026-11-15T13:02:11.000Z"
}
```

#### Se a resposta for recusada

A resposta é `422`, a pendência fica `FAILED` e o motivo vem em `failureReason`:

```json
{
  "error": "The provider did not accept the purpose code",
  "errorCode": "STABLE_PURPOSE_CODE_PROVIDER_REJECTED",
  "purposeCodeRequest": {
    "id": "6b2d11ee02ee1736865d7b22",
    "kind": "DEPOSIT_HOLD",
    "status": "FAILED",
    "subAccountId": "00000000-0000-4000-8000-000000000001",
    "aveniaTicketId": null,
    "aveniaDepositHoldId": "00000000-0000-4000-8000-000000000002",
    "linkedEntity": null,
    "purposeCode": null,
    "failureReason": "Avenia 404: NotFoundError: subAccountId not found",
    "resolvedAt": null,
    "createdAt": "2026-12-24T12:37:02.676Z"
  }
}
```

O texto de `failureReason` varia com a causa. Neste exemplo de teste, a subconta não existe na Avenia. Leia o motivo, confira se o `bands` do código inclui a faixa da operação e repita o `PATCH`: uma pendência `FAILED` pode ser respondida de novo.
