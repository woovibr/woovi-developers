---
id: psav-skill-de-integracao
title: Skill de integração para IA
sidebar_label: Skill para IA
sidebar_position: 8
description: 'Baixe a skill em Markdown do PSAV as a Service e use com Claude Code, Cursor, Codex ou outro assistente para integrar contas em reais e contas stable.'
tags:
  - psav
  - ia
  - skill
---

A skill é um arquivo Markdown com as regras, os endpoints e a ordem correta das chamadas do PSAV as a Service. Com ela, o seu assistente de IA escreve a integração sem adivinhar o contrato.

**Arquivo:** [SKILL.md](pathname:///skills/psav-as-a-service/SKILL.md)

## Instalar

**Claude Code**, dentro do seu projeto:

```bash
mkdir -p .claude/skills/psav-as-a-service
curl -fsSL https://developers.woovi.com/skills/psav-as-a-service/SKILL.md \
  -o .claude/skills/psav-as-a-service/SKILL.md
```

**Outros assistentes** (Cursor, Codex, Copilot): salve o arquivo no repositório, por exemplo em `docs/psav-as-a-service.md`, e cite-o no arquivo de instruções do projeto ou no próprio pedido.

:::tip Leia antes de instalar
Uma skill é uma instrução para a sua IA. Leia o arquivo e revise o código gerado, principalmente o que aprova pagamentos.
:::

## Prompts prontos

**Cliente já aprovado virando conta stable**

```text
Use a skill psav-as-a-service. No meu back-end, implemente a ativação da conta
stable de um cliente que já tem a conta em reais aprovada na Woovi: busque o
accountId pelo correlationID, colete o aceite dos termos na minha interface,
solicite a subconta e trate IN_REVIEW, AWAITING_DOCUMENTS, CONFIRMED e REJECTED.
Escreva testes para cada status.
```

**Payout com conferência do beneficiário**

```text
Use a skill psav-as-a-service. Implemente o payout em duas etapas: criar em
PENDING, mostrar o pixKeyOwner para confirmação e aprovar só depois do "sim".
Garanta idempotência, trate timeout por consulta e dê baixa só no webhook.
```

**Um AppID por cliente**

```text
Use a skill psav-as-a-service. Ao receber ACCOUNT_REGISTER_APPROVED, crie o
AppID da conta com o MASTER, com o mínimo de escopos, e guarde-o cifrado.
O processamento precisa ser idempotente: webhook repetido não cria outro AppID.
```

## Revise o que a IA gerou

- O MASTER não aparece em nenhuma chamada de depósito ou payout.
- Nenhum AppID chega ao navegador, aos logs ou ao repositório.
- Não existe caminho que aprove um payout sem conferência do beneficiário.
- Passou pelo [checklist de produção](./referencia.md#checklist-de-produção).
