---
name: psav-as-a-service
description: Integra o PSAV as a Service da Woovi (conta em reais + conta stable USDT/USDC por cliente). Use ao abrir contas BaaS (PF, PJ ou internacional), criar AppIDs por conta, reaproveitar um KYC aprovado para abrir a conta stable, coletar termos, ou implementar depósito e payout de stablecoin.
---

# PSAV as a Service (Woovi)

Documentação: https://developers.woovi.com/docs/category/psav-as-a-service
Referência: https://developers.woovi.com/api e https://developers.woovi.com/stable

Se algo não estiver aqui nem na documentação, pergunte ao usuário. Não invente campos, rotas ou status.

## Modelo

- **Conta em reais**: fica na Woovi. Identificador `accountId`. Pronta com o cadastro `APPROVED`.
- **Conta stable**: subconta na PSAV parceira, no CPF/CNPJ do cliente. Identificador `subAccountId`. Pronta só em `CONFIRMED`.
- São duas aprovações. A primeira não garante a segunda.
- `accountId` (BaaS) e `companyBankAccountId` (stablecoin) são **o mesmo valor**.

## Regras obrigatórias

1. Base `https://api.woovi.com`. Header `Authorization: <APP_ID>`, **sem** `Bearer`.
2. O AppID define a conta. MASTER: cadastro, AppIDs, termos e pedido da conta stable. AppID do cliente: consultar a subconta, saldo, depósito e payout.
3. Nunca use o MASTER em depósito ou payout de cliente.
4. Com MASTER, `POST /stablecoin/subaccount` sempre leva `companyBankAccountId`. Com o corpo vazio, ele ativa a conta da plataforma.
5. AppIDs só no back-end, cifrados, fora de logs e do repositório. Escolha o AppID pelo cliente autenticado, nunca por um dado do navegador.
6. Todo AppID de cliente é criado com `scopes`. Sem escopos, as rotas de stablecoin respondem 401.
7. Nunca aprove um payout sem conferir o `pixKeyOwner`. Não crie e aprove na mesma função sem confirmação.
8. Salve o `correlationId` antes de chamar a API. Em timeout, consulte; não crie outro.
9. `PROCESSING` não é pago. Dê baixa só no webhook de conclusão.
10. O aceite dos termos é do titular. Nunca gere um aceite automático.

## Fluxo A: cliente novo

1. `POST /api/v1/kyc/onboarding` (MASTER, escopo `KYC_ONBOARDING_POST`)
   - PF: `taxID`, `taxIDType: "BR:CPF"`, `officialName`, `correlationID`, `redirectUrl` e `address` (`zipcode`, `street`, `number`, `complement`, `neighborhood`, `city`, `state`, `country`). Sem endereço, a conta stable pode parar pedindo comprovante
   - PJ: `taxID` (CNPJ), `correlationID`, `redirectUrl`
   - Internacional: `type: "INTERNATIONAL_ACCOUNT"`, `taxID`, `taxIDType` (`EUA:EIN`, `AR:CUIT`, `PY:RUC`, `AE:TRN`, `HK:BRN`), `officialName`, `correlationID`, `representatives`
   - Envie o `linkOnboarding` da resposta ao cliente.
2. Webhook `ACCOUNT_REGISTER_APPROVED`: salve `account.accountId`.
3. `POST /api/v1/application` (MASTER, escopo `APPLICATION_POST`):
   ```json
   {
     "accountId": "<ACCOUNT_ID>",
     "application": {
       "name": "cliente-123",
       "type": "API",
       "scopes": ["ACCOUNT_GET", "STABLECOIN_SUBACCOUNT_CREATE", "STABLECOIN_SUBACCOUNT_LIST", "STABLECOIN_DEPOSIT_CREATE", "STABLECOIN_PAYOUT_CREATE"],
       "allowedIPs": ["<IP_DO_SERVIDOR>"]
     }
   }
   ```
   Salve `application.appID` e `clientSecret`: o segredo só aparece aqui. O endpoint não é idempotente; proteja contra webhook repetido.
4. Siga o fluxo B a partir do passo 2.

Na conta internacional, o pedido da conta stable é automático quando o cadastro vai para análise. Se não houver subconta após a aprovação, chame `POST /stablecoin/subaccount`.

## Fluxo B: cliente já aprovado (PF ou PJ) vira conta stable

1. `GET /api/v1/account-register/{correlationID ou CNPJ}`. O bloco `account.accountId` só vem com cadastro `APPROVED` e escopos `ACCOUNT_REGISTER_GET` + `ACCOUNT_GET`.
2. Opcional, para aceitar na sua tela: fluxo de termos abaixo.
3. `POST /api/v1/stablecoin/subaccount`
   - AppID do cliente: corpo `{}`
   - MASTER: `{ "companyBankAccountId": "<ACCOUNT_ID>" }`
   - 201 na criação, 200 se já existe (idempotente).
   - Na criação o `subAccountId` vem `null`. Salve o `accountRegisterId`; o `subAccountId` chega no webhook ou no `GET /subaccount`.
4. Trate o `status`:
   - `IN_REVIEW` ou `SUBMITTED`: aguardar
   - `AWAITING_DOCUMENTS`: enviar `rfi.url` ao cliente (veja `reasonCode`); depois continua sozinho
   - `CONFIRMED`: liberar operações
   - `REJECTED` ou `FAILED`: bloquear e encaminhar ao suporte; nunca mostrar `FAILED` como em análise
5. Webhook `STABLECOIN_SUBACCOUNT_CONFIRMED` ou `STABLECOIN_SUBACCOUNT_REJECTED`.
6. Rotina periódica para PF e PJ ainda sem veredito: repetir o `POST` do passo 3 devolve o status atual, sem abrir outra análise.

Não refaça o onboarding de quem já está aprovado.

## Termos na sua interface

Escopo `STABLECOIN_SUBACCOUNT_CREATE`.

1. `GET /api/v1/stablecoin/terms` devolve `bundleKey`, `bundleVersion` e `documents[]`. Mostre todos os documentos.
2. Após a ação do titular, `POST /api/v1/stablecoin/terms`:
   ```json
   {
     "correlationID": "cliente-123",
     "bundleKey": "<do GET>",
     "bundleVersion": 3,
     "accepted": true,
     "acceptedAt": "2026-12-30T14:05:00-03:00",
     "ip": "<IP do cliente>",
     "userAgent": "<navegador do cliente>"
   }
   ```
   Envie `correlationID` **ou** `accountRegisterId`, nunca os dois.
3. `409 STABLE_TERMS_VERSION_OUTDATED`: busque os termos e peça um novo aceite. Não reenvie só trocando a versão.

## Depósito (BRL para stablecoin)

AppID do cliente, escopo `STABLECOIN_DEPOSIT_CREATE`.

1. `GET /api/v1/stablecoin/quote?value=10000&currency=USDT` (centavos de BRL)
2. `POST /api/v1/stablecoin/deposit` com `currency`, `correlationId` e exatamente um de `grossAmount` (total debitado, recomendado), `value` (tarifa por cima) ou `outputAmount` (stablecoin exata)
3. `POST /api/v1/stablecoin/deposit/approve` com `{ "correlationId": "..." }`

Sem `destinationWalletAddress`, a stablecoin fica no saldo da conta stable e pode ser usada em payout. Com carteira externa, é preciso qualificar o beneficiário: https://developers.woovi.com/docs/stablecoin/stablecoin-acam212

## Payout (stablecoin para Pix)

AppID do cliente, escopo `STABLECOIN_PAYOUT_CREATE`.

1. `GET /api/v1/stablecoin/payout/quote?value=10000&currency=USDT`: só preço. **Não valida o beneficiário.**
2. `POST /api/v1/stablecoin/payout` com `value` (centavos de BRL), `currency`, `correlationId` e `pixKey` **ou** `brCode`. Exige saldo stable. Devolve `PENDING` e `pixKeyOwner { name, taxId, bankName }` (ausente com `brCode`). Não move dinheiro.
3. Mostre o `pixKeyOwner` e obtenha a confirmação.
4. `POST /api/v1/stablecoin/payout/approve` com `{ "correlationId": "..." }`. Refaz a cotação, consome limite, debita e envia o Pix.
5. Webhooks: `STABLECOIN_PAYOUT_COMPLETED`, `STABLECOIN_PAYOUT_FAILED`, `STABLECOIN_PAYOUT_REFUND_CONFIRMED`, `STABLECOIN_PAYOUT_REFUND_FAILED`.

- Beneficiário errado: não aprove. Não há cancelamento; marque como descartado no seu sistema.
- Corrigir chave ou valor: `correlationId` novo, porque o antigo devolve o payout já criado.
- Timeout: `GET /api/v1/stablecoin/payout?correlationId=...`.
- A tarifa Woovi é em BRL e sai da conta do cliente ou, se configurado (sempre em PF), da conta padrão da empresa. Mantenha saldo na que paga; sem saldo na conta padrão, o erro é `FEE_PAYER_NOT_ENOUGH_BALANCE`.

## Webhooks

- Valide a assinatura `x-webhook-signature`, grave o evento, responda 200 rápido e processe de forma idempotente. Depois do 200 não há reenvio: a nova tentativa é sua.
- `ACCOUNT_REGISTER_*`: cadastre com o MASTER.
- `STABLECOIN_*`: entregues por empresa. Cadastre cada evento uma vez, não um por cliente. Ache o cliente por `stableSubAccount.accountRegisterId` ou pelo `correlationID` da operação.

## Erros

| Resposta | Ação |
| --- | --- |
| 401 | conferir AppID, `Bearer` indevido e escopos |
| 403 feature | pedir habilitação ao suporte |
| 403 `ACCOUNT_NOT_ACTIVE` (campo `errorCode`) | a conta em reais ligada ao AppID não está aberta |
| 400 `STABLE_SUBACCOUNT_NOT_ALLOWED` | AppID do cliente errado |
| 404 `STABLE_SUBACCOUNT_NOT_FOUND` | solicitar a conta stable |
| 429 | respeitar `Retry-After` |
| 502 | repetir com o mesmo identificador |

## Testes mínimos

- Webhook repetido não cria outro AppID nem outra baixa.
- Operação bloqueada enquanto a subconta não está `CONFIRMED`.
- Beneficiário divergente ou recusado não chega ao approve.
- Timeout no approve gera consulta, não um novo payout.
- Um cliente nunca usa o AppID de outro.

A sandbox confirma a conta stable na hora: simule `IN_REVIEW`, `AWAITING_DOCUMENTS` e `REJECTED` nos testes.
