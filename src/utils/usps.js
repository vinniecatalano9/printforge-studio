// USPS mailing compliance validation

export const USPS_LIMITS = {
  postcard: { minW: 5, minH: 3.5, maxW: 11.5, maxH: 6 },
  letter: { minW: 5, minH: 3.5, maxW: 11.5, maxH: 6.125 },
  flat: { minW: 11.5, minH: 6.125, maxW: 15, maxH: 12 },
};

export function validateUSPSSize(width, height) {
  const w = Math.max(width, height);
  const h = Math.min(width, height);
  const issues = [];

  // Check minimum size
  if (w < 5 || h < 3.5) {
    issues.push(`Too small for USPS mail. Minimum size is 3.5"×5". Current: ${h}"×${w}".`);
  }

  // Check aspect ratio (must be between 1.3 and 2.5 for postcards/letters)
  const ratio = w / h;
  if (ratio < 1.3 || ratio > 2.5) {
    issues.push(`Aspect ratio ${ratio.toFixed(2)} is outside USPS range (1.3–2.5).`);
  }

  // Check max flat size
  if (w > 15 || h > 12) {
    issues.push(`Exceeds maximum USPS flat dimensions (12"×15"). Current: ${h}"×${w}".`);
  }

  return issues;
}

// Calculate USPS zone positions (in inches from top-left of the address side)
export function getUSPSZones(width, height) {
  // Width is the longer dimension for landscape pieces
  const w = Math.max(width, height);
  const h = Math.min(width, height);

  return {
    indicia: {
      label: 'Indicia',
      x: w - 2.5,
      y: 0.25,
      width: 2,
      height: 0.75,
      description: 'Postage indicia / permit imprint',
    },
    returnAddress: {
      label: 'Return Address',
      x: 0.25,
      y: 0.25,
      width: 3,
      height: 0.875,
      description: 'Sender return address',
    },
    deliveryAddress: {
      label: 'Delivery Address',
      x: w / 2,
      y: h - 2.25,
      width: w / 2 - 0.5,
      height: 1.5,
      description: 'Recipient address (OCR read area)',
    },
    imbBarcode: {
      label: 'IMB Barcode',
      x: w - 4.75,
      y: h - 0.875,
      width: 4.5,
      height: 0.625,
      description: 'Intelligent Mail Barcode clear zone — no printing',
    },
  };
}

// Full compliance check
export function checkUSPSCompliance(pieceType, width, height, isMailable) {
  if (!isMailable) return { valid: true, issues: [], zones: null };

  const issues = validateUSPSSize(width, height);
  const zones = getUSPSZones(width, height);

  return {
    valid: issues.length === 0,
    issues,
    zones,
  };
}
