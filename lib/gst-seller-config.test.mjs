import test from 'node:test';
import assert from 'node:assert/strict';
import { gstSellerConfig } from './gst-seller-config.mjs';

test('LOOPER TEX GST configuration uses only owner-provided identity fields', () => {
  assert.equal(gstSellerConfig.businessName, 'LOOPER TEX');
  assert.equal(gstSellerConfig.gstin, '33AUBPA4544Q1ZM');
  assert.equal(gstSellerConfig.legalName, '');
  assert.equal(gstSellerConfig.registeredAddress, '');
  assert.equal(gstSellerConfig.stateCode, '');
  assert.equal(gstSellerConfig.pincode, '');
  assert.equal(gstSellerConfig.priceIncludesTax, false);
  assert.equal(gstSellerConfig.verificationStatus, 'pending_owner_verification');
});
