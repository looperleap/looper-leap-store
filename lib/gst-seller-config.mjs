// Development source configuration for LOOPER TEX seller identity.
// Only owner-supplied business display name and GSTIN are populated.
// Never infer legal name, registered address, GST state code or PIN code.
export const gstSellerConfig = Object.freeze({
  businessName: 'LOOPER TEX',
  gstin: '33AUBPA4544Q1ZM',
  legalName: '',
  registeredAddress: '',
  stateCode: '',
  pincode: '',
  priceIncludesTax: false,
  verificationStatus: 'pending_owner_verification'
});
