---
id: psav-referencia
title: Referência e checklist
sidebar_position: 7
description: 'Escopos, endpoints, webhooks, status, erros e checklist de produção do PSAV as a Service.'
tags:
  - psav
  - api
  - webhook
---

## Escopos

| Escopo | Libera | AppID |
| --- | --- | --- |
| `KYC_ONBOARDING_POST` | criar onboarding | MASTER |
| `ACCOUNT_REGISTER_GET` | consultar o cadastro | MASTER |
| `ACCOUNT_GET_LIST` | listar contas | MASTER |
| `ACCOUNT_GET` | consultar conta; inclui `account` no cadastro aprovado | MASTER e cliente |
| `APPLICATION_POST`, `APPLICATION_DELETE` | criar e remover AppIDs | MASTER |
| `STABLECOIN_SUBACCOUNT_CREATE` | solicitar conta stable, termos, cadastrar carteiras | MASTER e cliente |
| `STABLECOIN_SUBACCOUNT_LIST` | subcontas, carteiras, saldos e limites | cliente |
| `STABLECOIN_DEPOSIT_CREATE` | cotar, criar e aprovar depósito | cliente |
| `STABLECOIN_PAYOUT_CREATE` | cotar, criar, aprovar e consultar payout | cliente |
| `STABLECOIN_SWAP_CREATE` | trocar entre stablecoins | cliente |

## Endpoints

| Etapa | Método e rota | AppID |
| --- | --- | --- |
| Criar cadastro | `POST /api/v1/kyc/onboarding` | MASTER |
| Consultar cadastro | `GET /api/v1/account-register/{correlationID ou CNPJ}` | MASTER |
| Listar contas | `GET /api/v1/account` | MASTER |
| Criar AppID | `POST /api/v1/application` | MASTER |
| Termos vigentes | `GET /api/v1/stablecoin/terms` | MASTER ou cliente |
| Registrar aceite | `POST /api/v1/stablecoin/terms` | MASTER ou cliente |
| Solicitar conta stable | `POST /api/v1/stablecoin/subaccount` | MASTER ou cliente |
| Consultar conta stable | `GET /api/v1/stablecoin/subaccount` | cliente |
| Saldo stable | `GET /api/v1/stablecoin/subaccount/{subAccountId}/balances` | cliente |
| Endereços para receber | `GET /api/v1/stablecoin/wallets` | cliente |
| Depósito | `GET /quote`, `POST /deposit`, `POST /deposit/approve` | cliente |
| Payout | `GET /payout/quote`, `POST /payout`, `POST /payout/approve` | cliente |

Na referência: [API BaaS](/api) e [API Stablecoin](/stable).

## Webhooks

| Evento | Quando | O que fazer |
| --- | --- | --- |
| `ACCOUNT_REGISTER_APPROVED` | conta em reais aberta | guardar `accountId`, criar o AppID, solicitar a conta stable |
| `ACCOUNT_REGISTER_DOCUMENTS_REQUESTED` | faltam documentos | avisar o cliente |
| `ACCOUNT_REGISTER_REJECTED` | cadastro recusado | encerrar o fluxo |
| `STABLECOIN_SUBACCOUNT_CONFIRMED` | conta stable pronta | liberar as operações |
| `STABLECOIN_SUBACCOUNT_REJECTED` | conta stable recusada | manter só a conta em reais |
| `STABLECOIN_PAYOUT_COMPLETED` | Pix pago | dar baixa |
| `STABLECOIN_PAYOUT_FAILED` | Pix não saiu | avisar e, se for o caso, criar outro |
| `STABLECOIN_PAYOUT_REFUND_CONFIRMED` | Pix devolvido e saldo disponível | reembolsar o cliente |
| `STABLECOIN_PAYOUT_REFUND_FAILED` | Pix devolvido, saldo indisponível | não creditar; falar com o suporte |

:::caution Eventos de stablecoin são por empresa
Diferente dos [eventos de cada conta](../baas/webhooks-por-conta.md), os eventos `STABLECOIN_*` são entregues a **todos** os webhooks da sua empresa cadastrados naquele evento, seja qual for o cliente. Cadastre cada evento **uma vez só**: um cadastro por cliente multiplica as entregas.

Para achar o cliente, use `stableSubAccount.accountRegisterId` nos eventos da subconta (o `subAccountId` pode ainda não estar salvo no seu sistema) e o seu `correlationID` nos eventos de depósito e payout.
:::

Valide a [assinatura](../webhook/seguranca/webhook-signature-validation.mdx), grave o evento, responda `200` rápido e só então processe. Depois do `200` não há reenvio: se o processamento falhar, a nova tentativa é sua. Trate entregas repetidas. Os payloads estão em [Webhooks de Stablecoin](../stablecoin/stablecoin-webhooks.md).

## Erros comuns

| Resposta | Causa provável | Solução |
| --- | --- | --- |
| `401` `Unauthorized` | AppID inválido, prefixo `Bearer`, **escopo ausente** ou AppID sem escopos | conferir o header e os escopos |
| `403` `This feature is not enabled for your company` | Stablecoin não habilitada | falar com o suporte |
| `403` `ACCOUNT_NOT_ACTIVE` (campo `errorCode`) | a conta em reais ligada ao AppID não está aberta | conferir a situação da conta |
| `400` `APPLICATION_COMPANY_BANK_ACCOUNT_MISSING` | AppID sem conta ligada | usar o AppID da conta do cliente |
| `400` `STABLE_SUBACCOUNT_NOT_ALLOWED` | `subAccountId` de outro titular | usar o AppID do cliente certo |
| `404` `STABLE_SUBACCOUNT_NOT_FOUND` | conta stable não solicitada | `POST /subaccount` |
| `400` `Insufficient ...` | saldo stable insuficiente | fazer um depósito |
| `FEE_PAYER_NOT_ENOUGH_BALANCE` | a conta padrão da sua empresa não cobre a tarifa | adicionar saldo em reais a ela |
| `429` | limite de chamadas (padrão: 120 por minuto) | esperar o `Retry-After` |
| `502` | falha temporária | repetir com o mesmo identificador |

## Limites da sandbox

Na sandbox a conta stable é confirmada na hora, **sem análise real**. Ela serve para testar chamadas e webhooks, mas não reproduz prazos, pedidos de documento nem recusas. Trate `IN_REVIEW`, `AWAITING_DOCUMENTS` e `REJECTED` no código mesmo que não apareçam no teste.

## Checklist de produção

**Contas e credenciais**

- [ ] BaaS e Stablecoin habilitados; PF e internacional, se for usar
- [ ] MASTER usado só para cadastro, AppIDs e solicitação da conta stable
- [ ] Um AppID por cliente, com o mínimo de escopos e `allowedIPs`
- [ ] Webhook repetido não cria um segundo AppID
- [ ] AppIDs cifrados e só no back-end
- [ ] AppID escolhido pelo cliente autenticado, nunca por um dado do navegador

**Conta stable**

- [ ] `accountId` salvo a partir do `ACCOUNT_REGISTER_APPROVED`
- [ ] `companyBankAccountId` sempre enviado quando a chamada usa o MASTER
- [ ] `AWAITING_DOCUMENTS` leva o cliente ao `rfi.url` ou à sua tela de termos
- [ ] Termos lidos da API e aceite feito pelo titular
- [ ] `accountRegisterId` salvo na solicitação e `subAccountId` salvo na confirmação
- [ ] `FAILED` encaminhado ao suporte, sem aparecer como em análise
- [ ] Rotina periódica relê as contas PF e PJ ainda em análise
- [ ] Operações bloqueadas até `CONFIRMED`

**Dinheiro**

- [ ] `correlationId` único e salvo **antes** da chamada
- [ ] `pixKeyOwner` conferido antes de aprovar
- [ ] Baixa só no webhook de conclusão
- [ ] _Timeout_ resolvido por consulta, não por um novo payout
- [ ] Devoluções de payout tratadas
- [ ] Saldo em reais reservado na conta que paga a tarifa Woovi
