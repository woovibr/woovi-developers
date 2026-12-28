---
id: card-chargeback-webhooks
sidebar_position: 6
title: Como receber os webhooks de chargeback do cartão de crédito?
sidebar_label: Webhooks de chargeback
tags:
  - card
  - webhook
---

O chargeback acontece quando o portador do cartão contesta uma compra com o banco emissor. A Woovi avisa a sua aplicação por webhook quando um chargeback é aberto e quando ele termina.

Os dois webhooks trazem a cobrança original, com o mesmo `correlationID` que você recebeu no `OPENPIX:CHARGE_COMPLETED`.

## Eventos

| Evento | Quando dispara | `chargeback.outcome` |
| --- | --- | --- |
| `CARD_CHARGEBACK_CREATED` | O chargeback foi aberto | `null` enquanto não há resultado |
| `CARD_CHARGEBACK_CLOSED` | O chargeback terminou | `WON` ou `LOST` |

- Não existe webhook para o chargeback em análise (`UNDER_REVIEW`).
- O chargeback de cartão não dispara os eventos `OPENPIX:DISPUTE_*`.

:::info Disponibilidade
Para saber se a sua conta recebe esses eventos, fale com o nosso suporte.
:::

## Como cadastrar o webhook

Cadastre um webhook por evento ou um só webhook com os dois eventos. Veja [Vários eventos no mesmo webhook](../webhook/webhook-multiple-events.md).

Se a sua conta ainda não tem vários eventos por webhook, cadastre um webhook para cada evento. Sem essa opção, a API ignora o campo `events`.

### Pela plataforma

1. Acesse a lista de **[API/Plugins → Webhooks](https://app.woovi.com/home/api/list)**.
2. Clique em **[Adicionar webhook](https://app.woovi.com/home/openpix/webhook-create)**.
3. Informe a **URL** do seu endpoint.
4. Selecione os eventos `CARD_CHARGEBACK_CREATED` e `CARD_CHARGEBACK_CLOSED`.
5. Salve e mantenha o webhook **ativo**.

### Pela API

```bash
curl --request POST \
  --url https://api.woovi.com/api/v1/webhook \
  --header 'Authorization: {APP_ID}' \
  --header 'Content-Type: application/json' \
  --data '{
    "webhook": {
      "name": "Chargeback do cartão",
      "event": "CARD_CHARGEBACK_CREATED",
      "events": ["CARD_CHARGEBACK_CLOSED"],
      "url": "https://seu-dominio.com/webhooks/woovi",
      "authorization": "opcional-token-que-voce-recebe-de-volta",
      "isActive": true
    }
  }'
```

Veja [Webhook API](../webhook/webhook-api.mdx) para o restante da API de webhooks.

## Payload

### Chargeback aberto

```json
{
  "event": "CARD_CHARGEBACK_CREATED",
  "charge": {
    "correlationID": "c782e0ac-833d-4a89-9e73-9b60b2b41d3a",
    "identifier": "c782e0ac833d4a899e739b60b2b41d3a",
    "transactionID": "c782e0ac833d4a899e739b60b2b41d3a",
    "value": 15000,
    "status": "COMPLETED",
    "paymentMethodSelected": "CREDIT_CARD",
    "installments": 3,
    "paidAt": "2026-12-01T12:00:00.000Z"
  },
  "chargeback": {
    "id": "6770a1b2c3d4e5f6a7b8c9d0",
    "status": "OPEN",
    "outcome": null,
    "value": 15000,
    "details": "Compra não reconhecida pelo portador",
    "openedAt": "2026-12-28T12:00:00.000Z",
    "deadlineAt": "2027-01-10T12:00:00.000Z",
    "concludedAt": null
  },
  "account": {
    "accountId": "6290ccfd42831958a405debc"
  }
}
```

### Chargeback encerrado

```json
{
  "event": "CARD_CHARGEBACK_CLOSED",
  "charge": {
    "correlationID": "c782e0ac-833d-4a89-9e73-9b60b2b41d3a",
    "identifier": "c782e0ac833d4a899e739b60b2b41d3a",
    "transactionID": "c782e0ac833d4a899e739b60b2b41d3a",
    "value": 15000,
    "status": "COMPLETED",
    "paymentMethodSelected": "CREDIT_CARD",
    "installments": 3,
    "paidAt": "2026-12-01T12:00:00.000Z"
  },
  "chargeback": {
    "id": "6770a1b2c3d4e5f6a7b8c9d0",
    "status": "CLOSED",
    "outcome": "LOST",
    "value": 15000,
    "details": "Compra não reconhecida pelo portador",
    "openedAt": "2026-12-28T12:00:00.000Z",
    "deadlineAt": "2027-01-10T12:00:00.000Z",
    "concludedAt": "2027-01-05T12:00:00.000Z"
  },
  "account": {
    "accountId": "6290ccfd42831958a405debc"
  }
}
```

### Cobrança original (`charge`)

| Campo | Descrição |
| --- | --- |
| `charge.correlationID` | O `correlationID` da cobrança contestada. Use para achar a venda no seu sistema |
| `charge.identifier` | Identificador da cobrança na Woovi. Pode vir `null` |
| `charge.transactionID` | `transactionID` da cobrança. Pode vir `null` |
| `charge.value` | Valor da cobrança, em centavos |
| `charge.status` | Status da cobrança. O chargeback não muda esse status, a cobrança continua `COMPLETED` |
| `charge.paymentMethodSelected` | Sempre `CREDIT_CARD` |
| `charge.installments` | Número de parcelas da venda |
| `charge.paidAt` | Data do pagamento |

### Chargeback (`chargeback`)

| Campo | Descrição |
| --- | --- |
| `chargeback.id` | Id do chargeback. É o mesmo nos dois eventos |
| `chargeback.status` | `OPEN`, `UNDER_REVIEW` ou `CLOSED` |
| `chargeback.outcome` | `WON` quando o chargeback termina a seu favor, `LOST` quando termina a favor do portador, `null` enquanto não há resultado |
| `chargeback.value` | Valor contestado, em centavos. Pode ser menor que o valor da cobrança |
| `chargeback.details` | Motivo da contestação em texto livre, quando informado. Não use para decidir o fluxo |
| `chargeback.openedAt` | Data de abertura |
| `chargeback.deadlineAt` | Prazo do chargeback, quando informado |
| `chargeback.concludedAt` | Data de encerramento, quando informada |

O campo `account.accountId` é o id da conta Woovi que recebeu a venda.

## Validando e respondendo

- **Assinatura**: valide o header `x-webhook-signature` com a chave pública da Woovi. Veja [Validação de assinatura](../webhook/seguranca/webhook-signature-validation.mdx).
- **Resposta**: responda com `2xx` para confirmar o recebimento. Se a entrega falhar, a Woovi tenta de novo. Veja [Retentativas](../webhook/webhook-retry.md) e [Timeout](../webhook/webhook-timeout.md).
- **Duplicidade**: o mesmo evento pode chegar mais de uma vez. Deduplique pelo par `event` + `chargeback.id`.
- **Ordem**: com as retentativas, o `CARD_CHARGEBACK_CREATED` pode chegar depois do `CARD_CHARGEBACK_CLOSED`. Se o chargeback já está encerrado no seu sistema, não reabra.
