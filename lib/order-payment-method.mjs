// The COD order endpoint must never accept an online or unspecified payment method.
export function isSupportedCodPaymentMethod(value) {
  return value === 'COD';
}
