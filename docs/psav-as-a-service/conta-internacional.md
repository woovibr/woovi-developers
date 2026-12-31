---
id: psav-conta-internacional
title: Conta internacional
sidebar_position: 5
description: 'Como abrir uma conta internacional para uma empresa estrangeira e como a conta stable dela é criada no PSAV as a Service.'
tags:
  - psav
  - baas
  - kyc
  - conta-internacional
---

Uma **conta internacional** é para empresas constituídas **fora do Brasil**, identificadas pelo documento fiscal do país delas (EIN, CUIT, RUC). O endpoint é o mesmo do onboarding brasileiro.

Esta página mostra o caminho do PSAV as a Service. Todos os campos estão em [Como criar uma conta internacional](../baas/kyc/api-onboarding-conta-internacional.mdx).

## O que muda

| | Empresa brasileira | Empresa internacional |
| --- | --- | --- |
| `type` | omitido | `INTERNATIONAL_ACCOUNT` |
| Documento | CNPJ | documento fiscal do país (`taxIDType`) |
| Sócios | vêm da consulta do CNPJ | você envia ou o cliente preenche no link |
| Documentos | contrato social | constituição, certificado de registro e registro fiscal |
| Abertura da conta | depois do KYC da Woovi | depois do KYC da Woovi **e** do KYB na PSAV |
| Pedido da conta stable | você chama `POST /subaccount` | **automático** quando o cadastro vai para análise |

:::caution Precisa de liberação
Peça a habilitação ao [suporte](../baas/suporte-baas.md). Sem ela a API responde `403`. Países fora da tabela padrão, no formato `<país>:TIN`, dependem de uma liberação adicional.
:::

## Fluxo

```mermaid
sequenceDiagram
    participant C as Empresa estrangeira
    participant E as Sua empresa
    participant W as Woovi
    participant P as PSAV parceira
    E->>W: POST /kyc/onboarding (type INTERNATIONAL_ACCOUNT)
    W-->>E: linkOnboarding
    C->>W: Documentos, sócios e termos
    W->>E: ACCOUNT_REGISTER_IN_REVIEW
    par Duas análises
        W->>W: KYC da Woovi
    and
        W->>P: KYB da empresa
    end
    W->>E: ACCOUNT_REGISTER_APPROVED (accountId)
    W->>E: STABLECOIN_SUBACCOUNT_CONFIRMED
    E->>W: POST /application (AppID dessa conta)
```

Diferente da empresa brasileira, aqui **as duas** análises precisam terminar para a conta ser aberta. O prazo costuma ser maior. Trate os dois webhooks de forma independente, sem depender da ordem de chegada.

## 1. Criar o onboarding

```bash
curl --request POST \
  --url https://api.woovi.com/api/v1/kyc/onboarding \
  --header 'Authorization: <APP_ID_MASTER>' \
  --header 'Content-Type: application/json' \
  --data '{
    "type": "INTERNATIONAL_ACCOUNT",
    "taxID": "XX-XXXXXXX",
    "taxIDType": "EUA:EIN",
    "officialName": "RAZAO_SOCIAL_DA_EMPRESA",
    "correlationID": "cliente-intl-001",
    "website": "https://empresa.example.com",
    "businessDescription": "Software para pequenas empresas",
    "redirectUrl": "https://suaplataforma.example.com/kyc-concluido",
    "representatives": [
      {
        "taxID": "XXX.XXX.XXX-XX",
        "name": "NOME_DO_SOCIO",
        "email": "socio@empresa.example.com"
      }
    ]
  }'
```

| `taxIDType` | País |
| --- | --- |
| `EUA:EIN` | Estados Unidos |
| `AR:CUIT` | Argentina |
| `PY:RUC` | Paraguai |
| `AE:TRN` | Emirados Árabes |
| `HK:BRN` | Hong Kong |
| `<país>:TIN` | outros, com liberação adicional |

## 2. Enviar o link ao cliente

Use o `linkOnboarding` da resposta. Para conta internacional, **recomendamos o link em vez da integração 100% por API**: o certificado de registro, o registro fiscal, o volume mensal e a receita são coletados nele.

O cliente vai precisar de:

- documento de constituição (_articles of incorporation_ ou equivalente);
- certificado de registro (_certificate of incorporation_ ou equivalente);
- registro fiscal (comprovante do EIN, CUIT, RUC etc.);
- documento de identidade e selfie de cada sócio ou administrador;
- aceite dos termos.

## 3. Aguardar e criar o AppID

Cada cadastro aprovado abre **a própria conta**. Com o `account.accountId` do webhook `ACCOUNT_REGISTER_APPROVED`, [crie o AppID dessa conta](./appids-e-contas.md#criar-o-appid-de-uma-conta) e consulte `GET /api/v1/stablecoin/subaccount` com ele.

:::info A subconta não apareceu?
Se a conta foi aprovada e não há subconta, chame `POST /api/v1/stablecoin/subaccount` com o AppID da conta. A rota é idempotente: se já existir uma solicitação, ela é devolvida.
:::

:::info Operações disponíveis
Uma conta internacional não tem todos os recursos de uma conta brasileira. Confirme com o [suporte](../baas/suporte-baas.md) o que fica liberado antes de lançar.
:::

Ao enviar stablecoin para uma carteira cujo beneficiário está fora do Brasil, a finalidade da operação é obrigatória. Veja [ACAM 212](../stablecoin/stablecoin-acam212.md).
