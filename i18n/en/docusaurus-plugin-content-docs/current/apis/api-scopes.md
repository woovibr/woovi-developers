---
title: Adding scopes to your AppID
description: How to restrict a Woovi AppID to the endpoints it needs by assigning scopes, when creating an API/Plugin or editing an existing one.
tags:
  - api
  - security
  - scopes
---

import ScopeExplorer from '@site/src/components/ScopeExplorer';

To make your integrations safer, you can restrict an AppID to the API routes it really needs by assigning **scopes** to it.

An AppID with scopes can only call the endpoints those scopes allow. For example, an AppID that only has the `CHARGE_POST` scope can create charges and nothing else.

You can assign as many scopes to an AppID as your integration needs.

## Adding scopes when creating an API/Plugin

When you create an API or Plugin (see [Getting Started](./api-getting-started.md)), you can select the scopes during the creation flow, before you confirm and the AppID is generated.

## Adding scopes to an existing AppID

You can also edit the scopes of an API/Plugin you already have. Open the API details from the [API list](https://app.woovi.com.br/home/applications/tab/list) and add or remove scopes.

:::caution
If no scope is set, the AppID keeps full access to every route available to the chosen API/Plugin type.

Some endpoints require the scope even then: the stablecoin endpoints, the receipt endpoints (`/api/v1/receipt`) and `POST /api/v1/kyc/onboarding`. To use them, assign the scope to the AppID.
:::

## Scopes and endpoints

Search by scope to see what it allows, or by endpoint to see which scope it requires. You can also paste the URL of a call, such as `https://api.woovi.com/api/v1/charge/123`.

<ScopeExplorer />

## Scope errors

If the AppID has scopes and none of them allows the endpoint you called, the API responds with `403` and names the missing scope:

```text
Application does not have required scope: CHARGE_POST
```

Add the scope to the AppID and repeat the call.
