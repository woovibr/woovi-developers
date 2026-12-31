---
id: psav-conta-reais-para-conta-stable
title: Da conta em reais à conta stable
sidebar_position: 3
description: 'Passo a passo por API: abra a conta em reais do cliente, reaproveite o KYC já aprovado de uma PF ou PJ e transforme-a em conta stable (USDT e USDC).'
tags:
  - psav
  - baas
  - kyc
  - stablecoin
---

O KYC é feito **uma vez**, na abertura da conta em reais. Para abrir a conta stable, a Woovi reaproveita esse cadastro e o envia para a PSAV. O cliente só volta a agir se faltar algum documento ou o aceite dos [termos](./termos.md).

Já tem o cliente aprovado? Vá direto para [Conta já aprovada](#conta-já-aprovada-só-abrir-a-conta-stable).

```mermaid
sequenceDiagram
    participant C as Seu cliente
    participant E as Sua empresa
    participant W as Woovi
    participant P as PSAV parceira
    Note over C,W: Conta em reais
    E->>W: POST /kyc/onboarding (MASTER)
    W-->>E: linkOnboarding
    C->>W: Dados, documentos e selfie
    W->>E: ACCOUNT_REGISTER_APPROVED + account.accountId
    Note over E,P: Conta stable
    E->>W: POST /stablecoin/subaccount (companyBankAccountId = accountId)
    W->>P: KYC (PF) ou KYB (PJ)
    W-->>E: IN_REVIEW
    P-->>W: Aprovado
    W->>E: STABLECOIN_SUBACCOUNT_CONFIRMED
```

## Parte 1: conta em reais

### 1. Criar o onboarding

Com o AppID **MASTER** (escopo `KYC_ONBOARDING_POST`):

```bash
curl --request POST \
  --url https://api.woovi.com/api/v1/kyc/onboarding \
  --header 'Authorization: <APP_ID_MASTER>' \
  --header 'Content-Type: application/json' \
  --data '{
    "taxID": "XXX.XXX.XXX-XX",
    "taxIDType": "BR:CPF",
    "officialName": "NOME_DO_CLIENTE",
    "correlationID": "cliente-123",
    "redirectUrl": "https://suaplataforma.example.com/kyc-concluido",
    "address": {
      "zipcode": "01310100",
      "street": "Avenida Paulista",
      "number": "1000",
      "neighborhood": "Bela Vista",
      "city": "São Paulo",
      "state": "SP",
      "country": "BR"
    }
  }'
```

:::tip Na conta PF, envie o `address`
O campo é opcional para abrir a conta em reais, mas a PSAV exige o endereço completo. Se o cadastro for aprovado sem ele, a conta stable para em `AWAITING_DOCUMENTS` com `PERSON_DOCUMENTS_REQUESTED`, pedindo comprovante de endereço.
:::

Para empresa, envie o CNPJ em `taxID` e omita o `taxIDType`. A resposta traz o `linkOnboarding`: envie-o ao cliente.

Os detalhes de cada tipo estão em [Conta PF](../baas/kyc/api-onboarding-conta-pf.mdx), [Conta PJ](../baas/kyc/api-onboarding-create.mdx) e [Conta internacional](./conta-internacional.md).

:::tip Use sempre um `correlationID` seu
Ele liga o cadastro ao cliente no seu sistema, identifica o cadastro na consulta e serve para registrar os termos depois.
:::

### 2. Aguardar a aprovação

O webhook `ACCOUNT_REGISTER_APPROVED` traz o identificador da conta:

```json
{
  "event": "ACCOUNT_REGISTER_APPROVED",
  "accountRegister": {
    "correlationID": "cliente-123",
    "officialName": "NOME_DO_CLIENTE",
    "taxID": { "taxID": "XXXXXXXXXXX", "type": "BR:CPF" },
    "status": "APPROVED"
  },
  "account": {
    "status": "OPEN",
    "accountId": "6286b467a7910113577e00ce",
    "account": "00000000000000000000",
    "branch": "0001"
  }
}
```

**Guarde o `account.accountId`.** É ele que liga a conta em reais à conta stable.

### 3. Criar o AppID da conta

Com o MASTER, chame `POST /api/v1/application` para esse `accountId`, incluindo os escopos `STABLECOIN_*`. Veja [Criar o AppID de uma conta](./appids-e-contas.md#criar-o-appid-de-uma-conta).

## Parte 2: conta stable

### 4. Solicitar a conta stable

Há duas formas. O resultado é o mesmo.

**Com o AppID da conta do cliente**, o corpo pode ser vazio, porque o AppID já diz qual é a conta:

```bash
curl --request POST \
  --url https://api.woovi.com/api/v1/stablecoin/subaccount \
  --header 'Authorization: <APP_ID_DO_CLIENTE>' \
  --header 'Content-Type: application/json' \
  --data '{}'
```

**Com o AppID MASTER**, informe a conta. O `companyBankAccountId` é o mesmo valor que as rotas de BaaS chamam de `accountId`:

```bash
curl --request POST \
  --url https://api.woovi.com/api/v1/stablecoin/subaccount \
  --header 'Authorization: <APP_ID_MASTER>' \
  --header 'Content-Type: application/json' \
  --data '{ "companyBankAccountId": "6286b467a7910113577e00ce" }'
```

:::caution MASTER com corpo vazio
Sem `companyBankAccountId`, o MASTER solicita a conta stable da **sua plataforma**, não a do cliente.
:::

Resposta `201` na primeira chamada e `200` nas repetidas. A rota é idempotente, então repetir não abre outra conta:

```json
{
  "subAccountId": null,
  "status": "IN_REVIEW",
  "accountRegisterId": "6650def1234abc567890bbbb",
  "account": "6286b467a7910113577e00ce",
  "correlationId": "0f2c8d6a-1b3e-4f5a-9c7d-8e2a1b4c6d8f"
}
```

:::caution O `subAccountId` vem `null` na primeira resposta
A subconta é criada na PSAV depois da resposta. Guarde o `accountRegisterId` agora: é ele que liga o webhook da subconta ao seu cliente. Salve o `subAccountId` quando ele chegar no `STABLECOIN_SUBACCOUNT_CONFIRMED` ou na consulta.
:::

### 5. Tratar o status

| `status` | Significado | O que fazer |
| --- | --- | --- |
| `IN_REVIEW` | o cadastro está em análise | aguardar o webhook |
| `AWAITING_DOCUMENTS` | falta algo do cliente | enviar `rfi.url` ao cliente |
| `CONFIRMED` | conta stable pronta | liberar depósito e payout |
| `REJECTED` | análise recusada | ler `reason` e falar com o suporte |
| `FAILED` | há uma lacuna no cadastro que só a Woovi corrige; repetir não resolve | falar com o suporte com o `correlationId` |

O `status` também pode ser `SUBMITTED`, na consulta ou ao repetir o `POST`: trate como em análise. Não trate `FAILED` como em análise, porque ele não se resolve sozinho.

Quando falta algo, a resposta traz o link:

```json
{
  "status": "AWAITING_DOCUMENTS",
  "accountRegisterId": "6650def1234abc567890bbbb",
  "account": "6286b467a7910113577e00ce",
  "correlationId": "0f2c8d6a-1b3e-4f5a-9c7d-8e2a1b4c6d8f",
  "reasonCode": "STABLECOIN_TERMS_REQUESTED",
  "rfi": { "url": "https://kyc.woovi.com/..." }
}
```

| `reasonCode` | `status` | Significado |
| --- | --- | --- |
| `STABLECOIN_TERMS_REQUESTED` | `AWAITING_DOCUMENTS` | só falta o aceite dos termos. Também dá para coletar [na sua interface](./termos.md#aceite-na-sua-interface) |
| `PERSON_DOCUMENTS_REQUESTED` | `AWAITING_DOCUMENTS` | falta documento, selfie ou comprovante de endereço da pessoa física, e talvez os termos |
| `SOCIAL_CONTRACT_DOCUMENTS_REQUESTED` | `AWAITING_DOCUMENTS` | falta o contrato social da empresa, e talvez os termos |
| `ACCOUNT_REGISTER_CNPJ_NOT_ACTIVE` | `REJECTED` | o CNPJ não está ativo |
| `ACCOUNT_REGISTER_UBO_OWNERSHIP_MISSING` | `FAILED` | falta a participação dos sócios; só a Woovi corrige |

Quando o cliente resolve o que foi pedido pelo link, o processo continua sozinho.

### 6. Aguardar a confirmação

A conta só opera depois do webhook `STABLECOIN_SUBACCOUNT_CONFIRMED`. Para conferir a qualquer momento, use o AppID **da conta do cliente**:

```bash
curl https://api.woovi.com/api/v1/stablecoin/subaccount \
  --header 'Authorization: <APP_ID_DO_CLIENTE>'
```

```json
{
  "status": "ok",
  "subAccounts": [
    {
      "id": "6650abc1234def567890aaaa",
      "subAccountId": "b3e144dd-7d10-457c-9b85-033085722ed1",
      "account": "6286b467a7910113577e00ce",
      "status": "CONFIRMED",
      "createdAt": "2026-12-30T12:00:00.000Z"
    }
  ]
}
```

:::tip Não dependa só do webhook
Se o webhook se perder, o cliente fica em análise para sempre no seu sistema. Rode uma rotina periódica, por exemplo de hora em hora, para as contas que ainda não chegaram a `CONFIRMED` ou `REJECTED`, tanto PF quanto PJ. Repetir o `POST /subaccount` com o AppID do cliente devolve o `status` atual com `reasonCode`, `reason` e `rfi.url`, sem abrir outra análise.
:::

## Conta já aprovada: só abrir a conta stable

Se o cliente (PF ou PJ) já tem a conta em reais aprovada, **não refaça o onboarding**. Pule para a parte 2:

1. **Encontre a conta.** Consulte o cadastro pelo `correlationID` (ou pelo CNPJ, no caso de empresa) com um AppID que tenha os escopos `ACCOUNT_REGISTER_GET` **e** `ACCOUNT_GET`:

   ```bash
   curl https://api.woovi.com/api/v1/account-register/cliente-123 \
     --header 'Authorization: <APP_ID_MASTER>'
   ```

   Com o cadastro `APPROVED`, a resposta inclui o bloco `account`. Trecho:

   ```json
   {
     "status": "APPROVED",
     "correlationID": "cliente-123",
     "officialName": "NOME_DO_CLIENTE",
     "account": {
       "accountId": "6286b467a7910113577e00ce",
       "branch": "0001",
       "account": "00000000000000000000"
     }
   }
   ```

2. **Colete os termos** na sua interface, se quiser evitar o link do RFI. Veja [Termos](./termos.md).
3. **Solicite a conta stable** com `companyBankAccountId` = `account.accountId`.
4. **Aguarde** `STABLECOIN_SUBACCOUNT_CONFIRMED`.

:::info O bloco `account` não veio?
Ele só aparece quando o cadastro está `APPROVED` **e** o AppID também tem o escopo `ACCOUNT_GET`. Como alternativa, liste as contas com `GET /api/v1/account`.
:::

:::info PF que não informou o `correlationID`
Quando o `correlationID` é omitido no onboarding de pessoa física, o CPF, só com dígitos, passa a ser o `correlationID`.
:::

### O que o cadastro PF precisa ter

A PSAV exige nome completo, CPF, data de nascimento, e-mail, documento com foto (CNH ou RG), selfie e endereço completo. O que faltar entre documento, selfie e endereço é pedido ao cliente num **único** link, junto com os termos.

Ter a conta em reais aprovada **não garante** a conta stable: há verificações adicionais, e a PSAV faz a análise dela.

## Erros

| Status | `error` | Causa |
| --- | --- | --- |
| `400` | `COMPANY_BANK_ACCOUNT_NOT_FOUND` | a conta não existe ou não é da sua empresa |
| `400` | `COMPANY_BANK_ACCOUNT_REQUIRED` | não foi possível definir a conta; envie `companyBankAccountId` |
| `400` | `ACCOUNT_REGISTER_REQUIRED` | a conta não tem um cadastro ligado; envie `accountRegisterId` |
| `400` | `ACCOUNT_REGISTER_NOT_OWNED` | o cadastro não é da sua empresa |
| `400` | `ACCOUNT_REGISTER_NOT_FOUND` | cadastro inexistente |
| `400` | `ACCOUNT_REGISTER_MISSING_OFFICIAL_NAME` | o cadastro está sem o nome oficial |
| `403` | `ACCOUNT_NOT_ACTIVE`, no campo `errorCode` | a conta em reais ligada ao AppID da chamada não está aberta |
| `502` | `STABLE_TERMS_UNAVAILABLE`, `ACCOUNT_REGISTER_NETWORK_ERROR` | falha temporária; repita a chamada |

Próximo passo: [Depósito e payout](./deposito-e-payout.md).
