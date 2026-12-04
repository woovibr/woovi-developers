---
id: invoice-webhooks
title: Webhooks de nota fiscal
sidebar_label: Webhooks de nota fiscal
tags:
  - invoice
  - webhook
---

# Webhooks de nota fiscal

A emissão de uma nota fiscal de serviço (NFS-e) é assíncrona: a resposta de
[`POST /api/v1/invoice`](./how-to-issue-invoice-by-api.md) traz a nota como
`PENDING`, e a prefeitura ou o Emissor Nacional respondem depois. Os webhooks
de nota fiscal avisam quando a nota foi emitida, quando a emissão falhou e
quando uma nota emitida foi cancelada.

Eles valem para toda nota da conta, emitida pela API, pela plataforma ou
automaticamente a partir de uma cobrança paga.

## Eventos

| Evento | Quando dispara | `invoice.status` |
| --- | --- | --- |
| `INVOICE_CONFIRMED` | A nota foi emitida. O PDF e o XML já podem ser baixados | `CONFIRMED` |
| `INVOICE_FAILED` | A emissão foi recusada, por exemplo por dados do cliente (tomador) inválidos. Nenhuma nota foi emitida | `FAILED` |
| `INVOICE_CANCELED` | Uma nota emitida foi cancelada. É a resposta a [`POST /api/v1/invoice/{invoiceId}/cancel`](./how-to-cancel-issued-invoice-by-api.md) ou ao cancelamento pela plataforma | `CANCELED` |

Não existe webhook para `PENDING` ou `PROCESSING`: a resposta de
`POST /api/v1/invoice` já traz esse estado.

:::info Liberação por conta
Os eventos de nota fiscal são liberados conta a conta. Se o webhook está
cadastrado e ativo mas não recebe os eventos, fale com o suporte.
:::

## Como cadastrar o webhook

Cadastre um webhook por evento ou um só webhook com os três eventos (veja
[Vários eventos no mesmo webhook](../webhook/webhook-multiple-events.md)).

### Pelo aplicativo

1. Acesse a lista de **[API/Plugins → Webhooks](https://app.woovi.com/home/api/list)**.
2. Clique em **[Adicionar webhook](https://app.woovi.com/home/openpix/webhook-create)**.
3. Informe a **URL** do seu endpoint.
4. Selecione os eventos de nota fiscal.
5. Salve e mantenha o webhook **ativo**.

### Pela API

```bash
curl --request POST \
  --url https://api.woovi.com/api/v1/webhook \
  --header 'Authorization: {APP_ID}' \
  --header 'Content-Type: application/json' \
  --data '{
    "webhook": {
      "name": "Notas fiscais",
      "event": "INVOICE_CONFIRMED",
      "events": ["INVOICE_FAILED", "INVOICE_CANCELED"],
      "url": "https://seu-dominio.com/webhooks/woovi",
      "authorization": "opcional-token-que-voce-recebe-de-volta",
      "isActive": true
    }
  }'
```

Veja [Webhook API](../webhook/webhook-api.mdx) para o restante da API de
webhooks. A lista de eventos disponíveis também sai em
[`GET /api/v1/webhook/events`](/api#tag/webhook/GET/api/v1/webhook/events).

## Payload

O corpo tem o nome do evento e o objeto `invoice`, no mesmo formato da
resposta de [`POST /api/v1/invoice`](./how-to-issue-invoice-by-api.md):

```json
{
  "event": "INVOICE_CONFIRMED",
  "invoice": {
    "id": "6823414a524ed520d3518dd6",
    "correlationID": "c0938e0c-a613-48a9-982a-672c062d0001",
    "value": 12990,
    "description": "Assinatura Pro - Agosto/2025",
    "date": "2025-08-31T14:30:00.000Z",
    "billingDate": "2025-08-31T14:30:00.000Z",
    "status": "CONFIRMED",
    "statusRaw": "EMITTED",
    "customer": {
      "correlationID": "9134e286-6f71-427a-bf00-100000000005",
      "name": "Fulano de Tal"
    },
    "charge": {
      "correlationID": "3f2a2690-8224-4aae-a1ba-ed26d4d61f81",
      "value": 12990,
      "status": "COMPLETED",
      "paidAt": "2025-08-31T14:29:10.000Z",
      "date": "2025-08-31T14:20:00.000Z"
    }
  }
}
```

| Campo | Descrição |
| --- | --- |
| `event` | `INVOICE_CONFIRMED`, `INVOICE_FAILED` ou `INVOICE_CANCELED` |
| `invoice.id` | Id da nota. É o `invoiceId` usado para baixar o [PDF e o XML](./how-to-get-invoice-files-by-api.md) e para cancelar |
| `invoice.correlationID` | O `correlationID` que você enviou na emissão |
| `invoice.value` | Valor da nota, em centavos |
| `invoice.status` | `CONFIRMED`, `FAILED` ou `CANCELED` |
| `invoice.statusRaw` | Detalhe do status, só informativo. Não use para decidir o fluxo |
| `invoice.customer` | O cliente (tomador) da nota |
| `invoice.charge` | A cobrança da nota. Vem vazio (`{}`) quando a nota foi emitida por valor, sem cobrança |

Use o `correlationID` para achar a nota no seu sistema.

:::note Nota que falhou
Depois de um `INVOICE_FAILED`, confira os dados do cliente (CPF/CNPJ, e-mail,
endereço com CEP, cidade e estado) e emita de novo, com um `correlationID`
novo. Os erros mais comuns são o CEP que não existe ou não é da cidade do
cliente, a cidade escrita errado e o e-mail inválido.
:::

## Validando e respondendo

- **Assinatura**: valide o header `x-webhook-signature` (RSA-SHA256) com a chave
  pública da Woovi. Veja [Validação de assinatura](../webhook/seguranca/webhook-signature-validation.mdx).
  Se o webhook tiver uma HMAC secret key, o header `x-openpix-signature` também
  é enviado, por compatibilidade ([HMAC](../webhook/seguranca/webhook-hmac.mdx)).
- **Resposta**: qualquer `2xx` confirma o recebimento. Qualquer outra resposta,
  ou um _timeout_, gera nova tentativa. Veja
  [Retentativas](../webhook/webhook-retry.md) e [Timeout](../webhook/webhook-timeout.md).
- **Duplicidade**: a entrega é _at least once_, então o mesmo evento pode chegar
  mais de uma vez. Deduplique pelo par `event` + `invoice.correlationID`.

:::tip Não perdeu nada?
Se o seu endpoint ficou fora do ar, liste as notas com
[`GET /api/v1/invoice`](/api#tag/invoice/GET/api/v1/invoice): o `status` de
cada uma é sempre o estado atual.
:::
