/**
 * Scopes the server enforces that the served OpenAPI spec does not declare, or
 * declares under another name. The spec is the source for everything else: once
 * it declares one of these correctly, the entry here can go.
 *
 * `null` means the endpoint authenticates the AppID but asks for no scope.
 */
export const scopeOverrides: Record<string, string | null> = {
  // the spec still carries names that no AppID can be given
  'GET /api/v1/anticipation': 'ANTICIPATION_READ',
  'POST /api/v1/anticipation/{id}/approve': 'ANTICIPATION_WRITE',
  'POST /api/v1/anticipation/{id}/reject': 'ANTICIPATION_WRITE',
  'POST /api/v1/anticipation/balance/batch': 'ANTICIPATION_BALANCE_WRITE',
  'POST /api/v1/anticipation/beneficiary': 'ANTICIPATION_BENEFICIARY_WRITE',
  'POST /api/v1/anticipation/beneficiary/{taxID}/activate':
    'ANTICIPATION_BENEFICIARY_WRITE',
  'POST /api/v1/anticipation/beneficiary/{taxID}/deactivate':
    'ANTICIPATION_BENEFICIARY_WRITE',

  // not declared in the spec
  'GET /api/v1/application/scopes': null,
  'GET /api/v1/installments/{id}': 'SUBSCRIPTION_INSTALLMENT_GET',
  'POST /api/v1/installments/{id}/cobr': 'SUBSCRIPTION_INSTALLMENT_COBR_POST',
  'POST /api/v1/installments/{id}/cobr/retry':
    'SUBSCRIPTION_INSTALLMENT_COBR_RETRY_POST',
  'GET /api/v1/invoice': 'INVOICE_GET_LIST',
  'POST /api/v1/invoice': 'INVOICE_POST',
  'GET /api/v1/invoice/integration': 'INVOICE_GET',
  'PATCH /api/v1/invoice/integration': 'INVOICE_POST',
  'POST /api/v1/invoice/integration': 'INVOICE_POST',
  'PUT /api/v1/invoice/integration': 'INVOICE_POST',
  'POST /api/v1/invoice/integration/certificate': 'INVOICE_POST',
  'POST /api/v1/invoice/integration/test': 'INVOICE_POST',
  'POST /api/v1/invoice/{correlationID}/cancel': 'INVOICE_CANCEL_POST',
  'GET /api/v1/invoice/{correlationID}/pdf': 'INVOICE_PDF_GET',
  'GET /api/v1/invoice/{correlationID}/xml': 'INVOICE_XML_GET',
  'POST /api/v1/kyc-validation/taxid': 'KYC_VALIDATION_POST',
  'GET /api/v1/kyc-validation/{correlationID}': 'KYC_VALIDATION_GET',
  'POST /api/v1/kyc/onboarding': 'KYC_ONBOARDING_POST',
  'POST /api/v1/pix-auth': 'PIX_AUTH_POST',
  'GET /api/v1/pix-auth/{id}': 'PIX_AUTH_GET',
  'GET /api/v1/pix-keys': 'PIX_KEY_GET_LIST',
  'POST /api/v1/pix-keys': 'PIX_KEY_POST',
  'POST /api/v1/pix-keys/check': 'PIX_KEY_CHECK_POST',
  'GET /api/v1/pix-keys/tokens': 'PIX_KEY_TOKENS_GET',
  'GET /api/v1/pix-keys/tokens/logs': 'PIX_KEY_TOKENS_LOGS_GET',
  'POST /api/v1/pix-keys/withdraw': 'PIX_KEY_WITHDRAW_POST',
  'PUT /api/v1/pix-keys/withdraw': 'PIX_KEY_WITHDRAW_PUT',
  'DELETE /api/v1/pix-keys/{pixKey}': 'PIX_KEY_DELETE',
  'GET /api/v1/pix-keys/{pixKey}/check': 'PIX_KEY_CHECK_GET',
  'PUT /api/v1/pix-keys/{pixKey}/default': 'PIX_KEY_DEFAULT_PUT',
  'GET /api/v1/qrcode-static': 'PIX_QRCODE_GET_LIST',
  'POST /api/v1/qrcode-static': 'PIX_QRCODE_POST',
  'DELETE /api/v1/qrcode-static/{id}': 'PIX_QRCODE_DELETE',
  'GET /api/v1/qrcode-static/{id}': 'PIX_QRCODE_GET',
  'GET /api/v1/receipt/{ReceiptType}/{ID}': 'RECEIPT_GET_BY_TYPE',
  'GET /api/v1/stablecoin/beneficiary-wallets': 'STABLECOIN_SUBACCOUNT_LIST',
  'POST /api/v1/stablecoin/beneficiary-wallets': 'STABLECOIN_SUBACCOUNT_CREATE',
  'PUT /api/v1/stablecoin/beneficiary-wallets/enforcement':
    'STABLECOIN_SUBACCOUNT_CREATE',
  'DELETE /api/v1/stablecoin/beneficiary-wallets/{id}':
    'STABLECOIN_SUBACCOUNT_CREATE',
  'PATCH /api/v1/stablecoin/beneficiary-wallets/{id}':
    'STABLECOIN_SUBACCOUNT_CREATE',
  'POST /api/v1/stablecoin/deposit': 'STABLECOIN_DEPOSIT_CREATE',
  'GET /api/v1/stablecoin/deposit-sender-wallets': 'STABLECOIN_SUBACCOUNT_LIST',
  'PATCH /api/v1/stablecoin/deposit-sender-wallets/{id}':
    'STABLECOIN_SUBACCOUNT_CREATE',
  'POST /api/v1/stablecoin/deposit/approve': 'STABLECOIN_DEPOSIT_CREATE',
  'GET /api/v1/stablecoin/limit': 'STABLECOIN_SUBACCOUNT_LIST',
  'POST /api/v1/stablecoin/limit/document': 'STABLECOIN_SUBACCOUNT_CREATE',
  'GET /api/v1/stablecoin/limit/request': 'STABLECOIN_SUBACCOUNT_LIST',
  'POST /api/v1/stablecoin/limit/request': 'STABLECOIN_SUBACCOUNT_CREATE',
  'GET /api/v1/stablecoin/limit/request/{limitRequestId}':
    'STABLECOIN_SUBACCOUNT_LIST',
  'POST /api/v1/stablecoin/limit/request/{limitRequestId}/document':
    'STABLECOIN_SUBACCOUNT_CREATE',
  'GET /api/v1/stablecoin/payout': 'STABLECOIN_PAYOUT_CREATE',
  'POST /api/v1/stablecoin/payout': 'STABLECOIN_PAYOUT_CREATE',
  'POST /api/v1/stablecoin/payout/approve': 'STABLECOIN_PAYOUT_CREATE',
  'GET /api/v1/stablecoin/payout/quote': 'STABLECOIN_PAYOUT_CREATE',
  'GET /api/v1/stablecoin/payout/{payoutId}': 'STABLECOIN_PAYOUT_CREATE',
  'GET /api/v1/stablecoin/purpose-code-requests': 'STABLECOIN_SUBACCOUNT_LIST',
  'PATCH /api/v1/stablecoin/purpose-code-requests/{id}':
    'STABLECOIN_SUBACCOUNT_CREATE',
  'GET /api/v1/stablecoin/qualification-options': 'STABLECOIN_DEPOSIT_CREATE',
  'GET /api/v1/stablecoin/quote': 'STABLECOIN_DEPOSIT_CREATE',
  'GET /api/v1/stablecoin/subaccount': 'STABLECOIN_SUBACCOUNT_LIST',
  'POST /api/v1/stablecoin/subaccount': 'STABLECOIN_SUBACCOUNT_CREATE',
  'GET /api/v1/stablecoin/subaccount/kyb/usd': 'STABLECOIN_SUBACCOUNT_LIST',
  'POST /api/v1/stablecoin/subaccount/kyb/usd': 'STABLECOIN_SUBACCOUNT_CREATE',
  'POST /api/v1/stablecoin/subaccount/kyb/usd/document':
    'STABLECOIN_SUBACCOUNT_CREATE',
  'GET /api/v1/stablecoin/subaccount/{subAccountId}':
    'STABLECOIN_SUBACCOUNT_LIST',
  'GET /api/v1/stablecoin/subaccount/{subAccountId}/balances':
    'STABLECOIN_SUBACCOUNT_LIST',
  'GET /api/v1/stablecoin/subaccount/{subAccountId}/wallets':
    'STABLECOIN_SUBACCOUNT_LIST',
  'GET /api/v1/stablecoin/swap': 'STABLECOIN_SWAP_CREATE',
  'POST /api/v1/stablecoin/swap': 'STABLECOIN_SWAP_CREATE',
  'GET /api/v1/stablecoin/swap/quote': 'STABLECOIN_SWAP_CREATE',
  'GET /api/v1/stablecoin/swap/{swapId}': 'STABLECOIN_SWAP_CREATE',
  'GET /api/v1/stablecoin/wallets': 'STABLECOIN_SUBACCOUNT_LIST',
  'GET /api/v1/subscriptions/{id}/installments':
    'SUBSCRIPTION_INSTALLMENT_GET_LIST',
  'POST /api/v1/transfer': 'TRANSFER_POST',
};
