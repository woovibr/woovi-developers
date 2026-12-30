---
id: pix-automatic-in-sandbox
title: Pix Automatico em sandbox
tags:
  - pix-automatic
  - sandbox
---

## Pix Automátio Em sandbox

Para criar um pix automatico em sandbox você tera que seguir os seguintes passos:
* Cria um pix automatico (api ou plataforma)
* Simular assinatura e gerar parcelas
* Simular pagamento de parcelas

### Criar uma novo pix automático

Acesse a pagina: https://app.woovi-sandbox.com/home/subscription/tab/pixAutomatic/list e clique em "Novo Pix automático"

![Onde criar um novo Pix Automático](/img/pix-automatic/sandbox-new-button.png)

Um formulário será aberto para você definir o cliente, o valor das cobranças e as configurações da assinatura.

![Formulário de novo Pix Automático](/img/pix-automatic/sandbox-form-empty.png)

prencha os dados nescessarios e clique em salvar

![Formulário de Pix Automático preenchido](/img/pix-automatic/sandbox-form-filled.png)

### Simular assinatura e gerar parcelas

Logo após salvar o pix automatico você será redirecionado para os detalhe do pix automatico, clique em simular assinatura

![Botão simular assinatura de Pix Automático](/img/pix-automatic/sandbox-simulate-subscription.png)

Ele cria a assinatura e já gera as parecelas

OBS: se tiver webhook do evento `PIX_AUTOMATIC_APPROVED` configurado, a plataforma irá emiti-lo neste momento


### Simular pagamento de parcelas

Acesse a pagina: https://app.woovi-sandbox.com/home/subscription/tab/pixAutomatic/installments/list, aqui aparecerão as parecelas que foram geradas
para pagar basta clicar no botão simular pagamento

![Botão simular pagamento de parcela](/img/pix-automatic/sandbox-simulate-payment.png)

OBS: se tiver webhook do evento `PIX_AUTOMATIC_COBR_COMPLETED` configurado, a plataforma irá emiti-lo neste momento


## Testar pela API

Você também pode percorrer o mesmo fluxo só pela API, sem abrir a plataforma. As rotas em `/api/v1/testing` existem apenas em sandbox: elas simulam o que, em produção, é feito pelo banco do pagador.

Envie o seu AppID de sandbox no header `Authorization` em todas as requisições.

### 1. Aprovar a autorização

Depois de [criar o Pix Automático](/docs/pix-automatic/pix-automatic-how-to-create), aprove a autorização. O `id` pode ser o `globalID` ou o `correlationID` da assinatura.

```bash
curl -X PUT 'https://api.woovi-sandbox.com/api/v1/testing/subscriptions/{id}/approve' \
  -H 'Authorization: <APP_ID>'
```

O webhook `PIX_AUTOMATIC_APPROVED` é emitido neste momento, se estiver configurado.

### 2. Consultar o status da autorização

```bash
curl 'https://api.woovi-sandbox.com/api/v1/subscriptions/{id}' \
  -H 'Authorization: <APP_ID>'
```

O campo `subscription.pixRecurring.status` informa se a autorização está em vigor: `CREATED` (aguardando aprovação), `APPROVED` (aprovada) ou `CANCELED` (cancelada). O campo `subscription.status` é o status da assinatura e não confirma a aprovação. Veja a [máquina de estados do Pix Automático](/docs/pix-automatic/pix-automatic-state-machine).

### 3. Gerar a cobrança da próxima parcela

```bash
curl -X POST 'https://api.woovi-sandbox.com/api/v1/testing/subscriptions/{id}/cobr' \
  -H 'Authorization: <APP_ID>'
```

A autorização precisa estar aprovada. A resposta é a parcela cobrada; guarde o `globalID` dela para o próximo passo. O webhook `PIX_AUTOMATIC_COBR_CREATED` é emitido neste momento, se estiver configurado.

Para gerar a parcela seguinte, pague a atual e chame esta rota de novo. Enquanto a última parcela estiver em aberto, a rota responde `400`.

### 4. Pagar a parcela

Aqui o `id` é o `globalID` da parcela, e não o da assinatura.

```bash
curl -X POST 'https://api.woovi-sandbox.com/api/v1/testing/installments/{id}/pay' \
  -H 'Authorization: <APP_ID>'
```

O webhook `PIX_AUTOMATIC_COBR_COMPLETED` é emitido neste momento, se estiver configurado.
