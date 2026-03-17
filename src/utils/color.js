// Named colors → hex
const NAMED_COLORS = {
  red: '#dc2626', blue: '#2563eb', green: '#16a34a', yellow: '#eab308',
  orange: '#ea580c', purple: '#9333ea', pink: '#ec4899', teal: '#14b8a6',
  cyan: '#06b6d4', indigo: '#4f46e5', lime: '#84cc16', amber: '#f59e0b',
  white: '#ffffff', black: '#000000', gray: '#6b7280', grey: '#6b7280',
  navy: '#1e3a5f', maroon: '#800000', gold: '#d4a017', silver: '#c0c0c0',
  coral: '#ff6f61', salmon: '#fa8072', burgundy: '#800020',
  lavender: '#e6e6fa', mint: '#98ff98', peach: '#ffcba4',
  cream: '#fffdd0', ivory: '#fffff0', beige: '#f5f5dc',
  forest: '#228b22', royal: '#4169e1', sky: '#87ceeb',
};

// Colors that reproduce poorly in CMYK
const PROBLEM_COLORS_CMYK = [
  { pattern: /neon/i, reason: 'Neon colors cannot be reproduced in CMYK — they will appear duller in print.' },
];

export function hexToRgb(hex) {
  hex = hex.replace('#', '');
  if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
  return {
    r: parseInt(hex.substring(0, 2), 16),
    g: parseInt(hex.substring(2, 4), 16),
    b: parseInt(hex.substring(4, 6), 16),
  };
}

export function rgbToCmyk(r, g, b) {
  if (r === 0 && g === 0 && b === 0) return { c: 0, m: 0, y: 0, k: 100 };
  const rr = r / 255, gg = g / 255, bb = b / 255;
  const k = 1 - Math.max(rr, gg, bb);
  const c = Math.round(((1 - rr - k) / (1 - k)) * 100);
  const m = Math.round(((1 - gg - k) / (1 - k)) * 100);
  const y = Math.round(((1 - bb - k) / (1 - k)) * 100);
  return { c, m, y, k: Math.round(k * 100) };
}

export function hexToCmyk(hex) {
  const { r, g, b } = hexToRgb(hex);
  return rgbToCmyk(r, g, b);
}

export function cmykToRgb(c, m, y, k) {
  const r = Math.round(255 * (1 - c / 100) * (1 - k / 100));
  const g = Math.round(255 * (1 - m / 100) * (1 - k / 100));
  const b = Math.round(255 * (1 - y / 100) * (1 - k / 100));
  return { r, g, b };
}

export function cmykToHex(c, m, y, k) {
  const { r, g, b } = cmykToRgb(c, m, y, k);
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}

export function cmykToString(cmyk) {
  return `C:${cmyk.c} M:${cmyk.m} Y:${cmyk.y} K:${cmyk.k}`;
}

export function resolveColorName(name) {
  const lower = name.toLowerCase().trim();
  return NAMED_COLORS[lower] || null;
}

// Returns CMYK from any input: hex, rgb, or color name
export function parseToCmyk(input) {
  if (!input) return null;
  const str = input.trim().toLowerCase();

  // Hex
  if (str.startsWith('#')) return hexToCmyk(str);

  // rgb(r, g, b)
  const rgbMatch = str.match(/rgb\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/);
  if (rgbMatch) return rgbToCmyk(+rgbMatch[1], +rgbMatch[2], +rgbMatch[3]);

  // Named color
  const hex = resolveColorName(str);
  if (hex) return hexToCmyk(hex);

  return null;
}

// Rich black for large areas
export const RICH_BLACK = { c: 60, m: 40, y: 40, k: 100 };

// Pure black for body text
export const TEXT_BLACK = { c: 0, m: 0, y: 0, k: 100 };

// Check if a color description has CMYK reproduction issues
export function checkColorWarnings(colorName) {
  const warnings = [];
  const lower = (colorName || '').toLowerCase();

  for (const pc of PROBLEM_COLORS_CMYK) {
    if (pc.pattern.test(lower)) warnings.push(pc.reason);
  }

  // Bright purples
  if (/bright\s*purple|electric\s*purple|violet/i.test(lower)) {
    warnings.push('Bright purples shift significantly in CMYK — expect a duller result.');
  }

  // Fluorescent
  if (/fluorescent|fluo/i.test(lower)) {
    warnings.push('Fluorescent colors require spot inks (Pantone) and cannot be reproduced in standard CMYK.');
  }

  return warnings;
}

// Relative luminance from CMYK
export function cmykLuminance(cmyk) {
  const { r, g, b } = cmykToRgb(cmyk.c, cmyk.m, cmyk.y, cmyk.k);
  const toLinear = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

// WCAG contrast ratio between two CMYK colors
export function contrastRatio(cmyk1, cmyk2) {
  const l1 = cmykLuminance(cmyk1);
  const l2 = cmykLuminance(cmyk2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

// Check contrast and return warnings
export function checkContrast(textColor, bgColor, fontSize, label) {
  if (!textColor || !bgColor) return [];
  const ratio = contrastRatio(textColor, bgColor);
  const isLargeText = fontSize >= 18 || (fontSize >= 14 && true); // bold threshold
  const minRatio = isLargeText ? 3 : 4.5;
  if (ratio < minRatio) {
    return [`Low contrast on "${label}": ratio ${ratio.toFixed(1)}:1 (need ${minRatio}:1). Consider a darker text or lighter background.`];
  }
  return [];
}

// Generate a palette from a primary color
export function generatePalette(primaryCmyk) {
  const primaryHex = cmykToHex(primaryCmyk.c, primaryCmyk.m, primaryCmyk.y, primaryCmyk.k);
  const { r, g, b } = hexToRgb(primaryHex);

  // Lighter version
  const lightR = Math.min(255, r + Math.round((255 - r) * 0.7));
  const lightG = Math.min(255, g + Math.round((255 - g) * 0.7));
  const lightB = Math.min(255, b + Math.round((255 - b) * 0.7));

  // Darker version
  const darkR = Math.round(r * 0.4);
  const darkG = Math.round(g * 0.4);
  const darkB = Math.round(b * 0.4);

  return {
    primary: primaryCmyk,
    light: rgbToCmyk(lightR, lightG, lightB),
    dark: rgbToCmyk(darkR, darkG, darkB),
    white: { c: 0, m: 0, y: 0, k: 0 },
    richBlack: RICH_BLACK,
  };
}
