---
id: psav-visao-geral
title: O que é PSAV as a Service?
sidebar_label: Visão geral
sidebar_position: 1
description: 'Entenda o PSAV as a Service da Woovi: quem é a PSAV, quem custodia os ativos virtuais e a diferença entre a conta em reais e a conta stable do seu cliente.'
tags:
  - psav
  - baas
  - stablecoin
---

Com o **PSAV as a Service** você oferece aos seus clientes, dentro do seu produto, uma conta em reais com Pix **e** uma conta stable para comprar, guardar, receber e vender USDT e USDC. A integração é uma só: a API da Woovi, com o mesmo header `Authorization`.

## O que é uma PSAV

**PSAV** é a Prestadora de Serviços de Ativos Virtuais: a empresa que custodia, converte e transfere ativos virtuais, como as stablecoins.

A Woovi **não** custodia nem liquida ativos virtuais. Quem faz isso é a **PSAV parceira**. A subconta de ativos virtuais é aberta **diretamente na PSAV, no CPF ou CNPJ do seu cliente**, e a PSAV faz a própria análise cadastral antes de liberar essa subconta.

| Quem | O que faz |
| --- | --- |
| **Sua empresa** | Tem o relacionamento e a interface com o cliente. Chama a API da Woovi |
| **Woovi** | Conta em reais, Pix, KYC, AppIDs, limites, webhooks e a integração com a PSAV |
| **PSAV parceira** | Subconta de ativos virtuais no nome do cliente, análise própria (KYC/KYB), custódia, conversão e transferência em blockchain |
| **Seu cliente** | Titular das duas contas. É ele quem envia os documentos e aceita os termos |

## Conta em reais × conta stable

São **duas contas**, com duas aprovações. Ter a primeira aprovada não significa que a segunda está pronta.

| | Conta em reais (BaaS) | Conta stable (subconta na PSAV) |
| --- | --- | --- |
| Guarda | BRL | USDT, USDC e BRLA |
| Onde fica | Woovi | PSAV parceira |
| Como nasce | `POST /api/v1/kyc/onboarding` | `POST /api/v1/stablecoin/subaccount` |
| Quem aprova | Woovi | PSAV |
| Identificador | `accountId` | `subAccountId` |
| Pronta quando | cadastro `APPROVED` | subconta `CONFIRMED` |
| Webhook de aprovação | `ACCOUNT_REGISTER_APPROVED` | `STABLECOIN_SUBACCOUNT_CONFIRMED` |
| Entrada | Pix, cobranças | compra com BRL ou envio pela blockchain |
| Saída | Pix | payout (stable → Pix) ou envio para carteira externa |

A conta stable **sempre** fica ligada a uma conta em reais: é o saldo em BRL dela que paga a compra de stablecoin. A tarifa Woovi sai dela ou da conta padrão da sua empresa: veja [Quem paga a tarifa Woovi](./deposito-e-payout.md#quem-paga-a-tarifa-woovi).

```mermaid
flowchart LR
  subgraph W["Woovi"]
    R["Conta em reais<br/>accountId"]
  end
  subgraph P["PSAV parceira"]
    S["Conta stable<br/>subAccountId"]
  end
  Pix["Pix recebido"] --> R
  R -- "depósito: BRL vira USDT" --> S
  Chain["Blockchain"] -- "envio de USDT ou USDC" --> S
  S -- "payout: USDT vira Pix" --> Dest["Chave Pix do beneficiário"]
```

## A jornada completa

```mermaid
sequenceDiagram
    participant C as Seu cliente
    participant E as Sua empresa
    participant W as Woovi
    participant P as PSAV parceira
    E->>W: 1. Onboarding do cliente (AppID MASTER)
    W-->>E: linkOnboarding
    C->>W: Envia dados, documentos e selfie
    W->>E: ACCOUNT_REGISTER_APPROVED (accountId)
    E->>W: 2. POST /application (AppID MASTER)
    W-->>E: AppID da conta do cliente
    E->>W: 3. POST /stablecoin/subaccount
    W->>P: Envia o KYC já aprovado
    opt Termos ainda não aceitos
        W-->>E: AWAITING_DOCUMENTS + rfi.url
        C->>W: Aceita os termos
    end
    P-->>W: Análise da PSAV
    W->>E: STABLECOIN_SUBACCOUNT_CONFIRMED
    E->>W: 4. Depósito e payout (AppID da conta do cliente)
```

## Pré-requisitos

1. **Implementação do BaaS** contratada e ativa na sua empresa. Veja [Ativação do BaaS](../baas/ativacao-baas.md).
2. Feature **Stablecoin** habilitada. Sem ela a API responde `403` com `This feature is not enabled for your company`.
3. Para contas de **pessoa física** ou **internacionais**, as liberações descritas em [Conta PF](../baas/kyc/api-onboarding-conta-pf.mdx) e [Conta internacional](./conta-internacional.md).
4. Um **AppID MASTER**. Veja [AppIDs e contas](./appids-e-contas.md).

## Por onde seguir

| Quero | Página |
| --- | --- |
| Entender qual AppID usar em cada chamada | [AppIDs e contas](./appids-e-contas.md) |
| Transformar uma conta aprovada em conta stable | [Da conta em reais à conta stable](./conta-reais-para-conta-stable.md) |
| Coletar o aceite dos termos | [Termos](./termos.md) |
| Abrir conta para empresa estrangeira | [Conta internacional](./conta-internacional.md) |
| Comprar stablecoin e pagar via Pix | [Depósito e payout](./deposito-e-payout.md) |
| Consultar escopos, status e erros | [Referência e checklist](./referencia.md) |
| Integrar com uma IA | [Skill de integração](./skill-de-integracao.md) |
