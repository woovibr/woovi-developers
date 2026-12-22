---
title: Adicionando escopos ao seu AppID
description: Como restringir um AppID da Woovi aos endpoints necessários atribuindo escopos, ao criar uma API/Plugin ou editando uma existente.
tags:
  - api
  - security
  - scopes
---

import ScopeExplorer from '@site/src/components/ScopeExplorer';

Para aumentar a segurança das suas integrações, você pode restringir um AppID para que ele tenha acesso apenas às rotas da API que ele realmente precisa, atribuindo **escopos** (scopes) a ele.

Um AppID com escopos definidos só consegue acessar os endpoints liberados para o(s) escopo(s) atribuído(s). Por exemplo, ao atribuir apenas o escopo `CHARGE_POST` a um AppID, ele poderá exclusivamente criar cobranças, e nada mais.

É possível atribuir múltiplos escopos a um mesmo AppID conforme a necessidade da sua integração.

## Adicionando escopos ao criar uma nova API/Plugin

Ao criar uma nova API ou Plugin (veja o passo a passo em [Primeiros Passos](./api-getting-started.md)), você pode selecionar os escopos desejados durante o fluxo de criação, antes de confirmar a geração do AppID.

## Adicionando escopos a um AppID já existente

Você também pode editar os escopos de uma API/Plugin já criada. Para isso, acesse os detalhes da API na [lista de APIs](https://app.woovi.com.br/home/applications/tab/list) e adicione ou remova os escopos desejados.

:::caution
Caso nenhum escopo seja definido, o AppID mantém acesso completo a todas as rotas liberadas para o tipo de API/Plugin escolhido.

Alguns endpoints exigem o escopo mesmo nesse caso: os de stablecoin, os de comprovantes (`/api/v1/receipt`) e `POST /api/v1/kyc/onboarding`. Para usá-los, atribua o escopo ao AppID.
:::

## Escopos e endpoints

Busque pelo escopo para ver o que ele libera, ou pelo endpoint para ver qual escopo ele exige. Você também pode colar a URL de uma chamada, como `https://api.woovi.com/api/v1/charge/123`.

<ScopeExplorer />

## Erros de escopo

Se o AppID tem escopos definidos e nenhum deles libera o endpoint chamado, a API responde `403` e informa o escopo que falta:

```text
Application does not have required scope: CHARGE_POST
```

Adicione o escopo ao AppID e repita a chamada.

:::info
Artigo Original [https://ajuda.woovi.com/hc/duvidas-frequentes/articles/1769459329-adicionado-escopos-no-app_id](https://ajuda.woovi.com/hc/duvidas-frequentes/articles/1769459329-adicionado-escopos-no-app_id)
:::
