import test from 'node:test';
import assert from 'node:assert/strict';
import { gstSellerConfig } from './gst-seller-config.mjs';

test('LOOPER TEX GST seller identity matches the uploaded amended GST REG-06 certificate', () => {
  assert.equal(gstSellerConfig.businessName, 'LOOPER TEX');
  assert.equal(gstSellerConfig.gstin, '33AUBPA4544Q1ZM');
  assert.equal(gstSellerConfig.legalName, 'MURUGESAN ANAND BABU');
  assert.equal(gstSellerConfig.registeredAddress, 'Building No.4/571, Veerapandi Road, Near Tirupur City Police Check Post, Veerapandi Privu, Tiruppur, District Tiruppur, Tamil Nadu - 641605, India');
  assert.equal(gstSellerConfig.stateCode, '33');
  assert.equal(gstSellerConfig.pincode, '641605');
  assert.equal(gstSellerConfig.priceIncludesTax, true);
  assert.equal(gstSellerConfig.verificationStatus, 'matched_to_uploaded_gst_reg_06_certificate');
});
