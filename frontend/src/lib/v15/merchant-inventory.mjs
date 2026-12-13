/** Pure validation for merchant-owned v15 checkout inventory edits. No side effects. */
const ID = /^[a-f0-9]{32}$/;

export function validVerifiedInventoryId(id) {
  return ID.test(String(id || ''));
}

export function parseVerifiedInventoryEdit(input, current) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Invalid inventory update.');
  }
  if (typeof input.expectedVersion !== 'string' || input.expectedVersion.length < 10 || input.expectedVersion.length > 80) {
    throw new Error('Reload the product before saving.');
  }
  if (typeof input.priceBdt !== 'number' || !Number.isSafeInteger(input.priceBdt) || input.priceBdt < 0 || input.priceBdt > 10_000_000) {
    throw new Error('Price must be a whole amount between 0 and 10,000,000 BDT.');
  }
  if (typeof input.availableStock !== 'number' || !Number.isSafeInteger(input.availableStock) || input.availableStock < 0 || input.availableStock > 100_000) {
    throw new Error('Available stock must be a whole quantity between 0 and 100,000.');
  }
  for (const field of ['supplierVerified', 'warrantyVerified', 'imageRightsVerified', 'active']) {
    if (typeof input[field] !== 'boolean') {
      throw new Error(`Missing valid ${field} flag.`);
    }
  }
  if (input.active) {
    if (input.priceBdt <= 0 || input.availableStock <= 0) {
      throw new Error('Publishing requires a positive selling price and real available stock.');
    }
    if (!input.supplierVerified || !input.warrantyVerified || !input.imageRightsVerified) {
      throw new Error('Verify supplier, warranty and image rights before publishing.');
    }
    if (input.acknowledged !== true) {
      throw new Error('Confirm that the price, stock and verification evidence are genuine.');
    }
    if (!current || !String(current.model || '').trim() || String(current.model).trim().toLowerCase() === 'not stated') {
      throw new Error('Cannot publish a product without an identifiable model.');
    }
    if (/^(singer|rangs)(?:\s|$)/i.test(String(current.brand || '').trim())) {
      throw new Error('This excluded brand cannot be published.');
    }
  }
  return {
    expectedVersion: input.expectedVersion,
    priceBdt: input.priceBdt,
    availableStock: input.availableStock,
    supplierVerified: input.supplierVerified,
    warrantyVerified: input.warrantyVerified,
    imageRightsVerified: input.imageRightsVerified,
    active: input.active,
  };
}
