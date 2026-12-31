---
id: psav-termos
title: Termos da conta stable
sidebar_label: Termos
sidebar_position: 4
description: 'Como o seu cliente aceita os termos da conta stable: pelo link da Woovi ou na sua própria interface, com GET e POST /api/v1/stablecoin/terms.'
tags:
  - psav
  - stablecoin
  - termos
---

Para abrir a conta stable, o **titular** precisa aceitar os Termos de Uso e a Política de Privacidade da PSAV. O aceite vale para um cadastro e para uma versão dos termos.

:::warning O aceite é do cliente, não da plataforma
O aceite da sua empresa não vale pelos seus clientes. Só registre um aceite que o titular fez de verdade, com a data, o IP e o navegador dele.
:::

## Três jeitos de coletar

| Jeito | Como funciona | Quando usar |
| --- | --- | --- |
| **No link de onboarding** | o cliente aceita junto com o KYC, quando a etapa aparece no link | cadastro novo |
| **Pelo link do RFI** | `POST /subaccount` responde `AWAITING_DOCUMENTS` com `rfi.url`, e você envia o link ao cliente | conta já aprovada, sem tela própria |
| **Na sua interface** | você mostra os documentos e registra o aceite por API | experiência 100% sua |

```mermaid
flowchart TD
  A["POST /stablecoin/subaccount"] --> B{"Termos vigentes aceitos?"}
  B -- "Sim" --> R["IN_REVIEW<br/>KYC segue para a PSAV"]
  B -- "Não" --> D["AWAITING_DOCUMENTS<br/>reasonCode STABLECOIN_TERMS_REQUESTED"]
  D --> L["Cliente abre rfi.url"]
  D --> U["Cliente aceita na sua tela<br/>POST /stablecoin/terms"]
  L --> R
  U --> R
```

Depois do aceite, o processo **continua sozinho**. Não é preciso chamar `POST /subaccount` de novo.

## Aceite na sua interface

As duas rotas exigem o escopo `STABLECOIN_SUBACCOUNT_CREATE`.

### 1. Buscar os termos vigentes

```bash
curl https://api.woovi.com/api/v1/stablecoin/terms \
  --header 'Authorization: <SEU_APP_ID>'
```

```json
{
  "bundleKey": "terms-and-privacy",
  "bundleVersion": 3,
  "documents": [
    {
      "documentKey": "terms-of-use",
      "displayName": "Terms of Use",
      "contentUrl": "https://example.com/terms-of-use",
      "contentType": "text/html"
    },
    {
      "documentKey": "privacy-policy",
      "displayName": "Privacy Policy",
      "contentUrl": "https://example.com/privacy-policy",
      "contentType": "text/html"
    }
  ]
}
```

Os valores acima são ilustrativos. Use sempre o `bundleKey` e o `bundleVersion` devolvidos, sem fixá-los no código, e mostre **todos** os documentos da lista antes de pedir o aceite.

### 2. Registrar o aceite

```bash
curl --request POST \
  --url https://api.woovi.com/api/v1/stablecoin/terms \
  --header 'Authorization: <SEU_APP_ID>' \
  --header 'Content-Type: application/json' \
  --data '{
    "correlationID": "cliente-123",
    "bundleKey": "terms-and-privacy",
    "bundleVersion": 3,
    "accepted": true,
    "acceptedAt": "2026-12-30T14:05:00-03:00",
    "ip": "203.0.113.25",
    "userAgent": "Mozilla/5.0 ..."
  }'
```

| Campo | Regra |
| --- | --- |
| `correlationID` ou `accountRegisterId` | exatamente **um** dos dois. O `correlationID` é o que você enviou no onboarding |
| `bundleKey`, `bundleVersion` | os valores do `GET /terms`; a versão é um número inteiro |
| `accepted` | sempre `true` |
| `acceptedAt` | ISO 8601 **com fuso** (`Z` ou `-03:00`) |
| `ip` | IP do cliente, até 64 caracteres |
| `userAgent` | navegador do cliente, até 512 caracteres |

Resposta `201` (ou `200`, se essa versão já estava aceita):

```json
{
  "accountRegisterId": "6650def1234abc567890bbbb",
  "bundleKey": "terms-and-privacy",
  "bundleVersion": 3,
  "acceptedAt": "2026-12-30T17:05:00.000Z",
  "alreadyAccepted": false,
  "kybResumed": true,
  "correlationId": "0f2c8d6a-1b3e-4f5a-9c7d-8e2a1b4c6d8f"
}
```

`kybResumed: true` indica que havia uma solicitação parada esperando o aceite e que ela foi retomada.

:::tip Registre o aceite antes de pedir a conta stable
O cadastro não precisa estar aprovado para receber o aceite. Se ele já existir quando você chamar `POST /subaccount`, a etapa `AWAITING_DOCUMENTS` por termos não acontece.
:::

## Erros

| Status | `error` | O que fazer |
| --- | --- | --- |
| `400` | `ACCOUNT_REGISTER_NOT_OWNED` | o cadastro não é da sua empresa; confira o `correlationID` |
| `400` | `ACCEPTED_AT_IN_FUTURE` | corrija o relógio do servidor |
| `409` | `STABLE_TERMS_VERSION_OUTDATED` | saiu uma versão nova: busque os termos e **peça o aceite de novo** |
| `502` | `STABLE_TERMS_UNAVAILABLE` | nada foi gravado; tente novamente |

:::caution Não trate o `409` só trocando a versão
Reenviar o aceite antigo com o número novo registra um aceite que o cliente não deu.
:::
