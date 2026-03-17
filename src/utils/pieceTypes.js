export const PIECE_TYPES = {
  postcard: {
    label: 'Postcard',
    sizes: [
      { label: '4×6', width: 6, height: 4 },
      { label: '4.25×6.25', width: 6.25, height: 4.25 },
      { label: '5×7', width: 7, height: 5 },
      { label: '6×9', width: 9, height: 6 },
      { label: '6×11', width: 11, height: 6 },
    ],
    panels: ['front', 'back'],
    mailable: true,
    foldType: 'none',
  },
  'self-mailer-bifold': {
    label: 'Self-Mailer (Bi-fold)',
    sizes: [
      { label: '8.5×11 bi-fold', width: 11, height: 8.5 },
      { label: '11×17 bi-fold', width: 17, height: 11 },
    ],
    panels: ['outside-front', 'outside-back', 'inside-left', 'inside-right'],
    mailable: true,
    foldType: 'bi-fold',
  },
  'self-mailer-trifold': {
    label: 'Self-Mailer (Tri-fold)',
    sizes: [
      { label: '8.5×11 tri-fold', width: 11, height: 8.5 },
      { label: '8.5×14 tri-fold', width: 14, height: 8.5 },
    ],
    panels: ['outside-1', 'outside-2', 'outside-3', 'inside-1', 'inside-2', 'inside-3'],
    mailable: true,
    foldType: 'tri-fold',
  },
  'self-mailer-zfold': {
    label: 'Self-Mailer (Z-fold)',
    sizes: [
      { label: '8.5×11 z-fold', width: 11, height: 8.5 },
    ],
    panels: ['panel-1', 'panel-2', 'panel-3', 'panel-4', 'panel-5', 'panel-6'],
    mailable: true,
    foldType: 'z-fold',
  },
  'letter-package': {
    label: 'Letter Package',
    sizes: [
      { label: '#10 Envelope + Letter', width: 9.5, height: 4.125, letterWidth: 8.5, letterHeight: 11 },
      { label: '6×9 Envelope + Letter', width: 9, height: 6, letterWidth: 8.5, letterHeight: 11 },
    ],
    panels: ['envelope-front', 'envelope-back', 'letter-front', 'letter-back'],
    mailable: true,
    foldType: 'none',
  },
  flyer: {
    label: 'Flyer',
    sizes: [
      { label: '8.5×11', width: 8.5, height: 11 },
      { label: '5.5×8.5', width: 5.5, height: 8.5 },
    ],
    panels: ['front', 'back'],
    mailable: false,
    foldType: 'none',
  },
  'door-hanger': {
    label: 'Door Hanger',
    sizes: [
      { label: '4.25×11', width: 4.25, height: 11 },
      { label: '3.5×8.5', width: 3.5, height: 8.5 },
    ],
    panels: ['front', 'back'],
    mailable: false,
    foldType: 'none',
  },
  'rack-card': {
    label: 'Rack Card',
    sizes: [
      { label: '4×9', width: 4, height: 9 },
    ],
    panels: ['front', 'back'],
    mailable: false,
    foldType: 'none',
  },
  brochure: {
    label: 'Brochure',
    sizes: [
      { label: '8.5×11 tri-fold', width: 11, height: 8.5 },
      { label: '8.5×11 bi-fold', width: 11, height: 8.5 },
      { label: '8.5×14 tri-fold', width: 14, height: 8.5 },
    ],
    panels: ['outside', 'inside'],
    mailable: false,
    foldType: 'tri-fold',
  },
};

// Parse user text for piece type
export function detectPieceType(text) {
  const t = text.toLowerCase();

  if (/z[\s-]?fold/i.test(t)) return 'self-mailer-zfold';
  if (/tri[\s-]?fold\s*(self[\s-]?mailer|mailer)/i.test(t)) return 'self-mailer-trifold';
  if (/bi[\s-]?fold\s*(self[\s-]?mailer|mailer)/i.test(t)) return 'self-mailer-bifold';
  if (/self[\s-]?mailer/i.test(t)) {
    if (/tri/i.test(t)) return 'self-mailer-trifold';
    if (/z/i.test(t)) return 'self-mailer-zfold';
    return 'self-mailer-bifold';
  }
  if (/letter\s*(package|pkg)|envelope\s*(and|&|\+)\s*letter/i.test(t)) return 'letter-package';
  if (/door\s*hanger/i.test(t)) return 'door-hanger';
  if (/rack\s*card/i.test(t)) return 'rack-card';
  if (/brochure/i.test(t)) return 'brochure';
  if (/flyer|flier/i.test(t)) return 'flyer';
  if (/postcard|post\s*card/i.test(t)) return 'postcard';

  // If size matches common postcard sizes
  if (/\b(4\s*x\s*6|6\s*x\s*4|4\.25\s*x\s*6\.25|5\s*x\s*7|6\s*x\s*9|6\s*x\s*11)\b/i.test(t)) return 'postcard';
  if (/\b8\.5\s*x\s*11\b/i.test(t) && !/fold/i.test(t)) return 'flyer';

  return null;
}

// Parse user text for dimensions
export function detectSize(text, pieceTypeKey) {
  const t = text.toLowerCase().replace(/["″"]/g, '"').replace(/['′']/g, "'");

  // Look for WxH patterns
  const sizeMatch = t.match(/(\d+\.?\d*)\s*[x×by]\s*(\d+\.?\d*)/i);
  if (sizeMatch) {
    let w = parseFloat(sizeMatch[1]);
    let h = parseFloat(sizeMatch[2]);
    // Normalize: width >= height for landscape orientation postcards
    if (pieceTypeKey === 'postcard' && w < h) [w, h] = [h, w];
    return { width: w, height: h, label: `${sizeMatch[1]}×${sizeMatch[2]}` };
  }

  // Default sizes by piece type
  const defaults = {
    postcard: { width: 6, height: 4, label: '4×6' },
    'self-mailer-bifold': { width: 11, height: 8.5, label: '8.5×11 bi-fold' },
    'self-mailer-trifold': { width: 11, height: 8.5, label: '8.5×11 tri-fold' },
    'self-mailer-zfold': { width: 11, height: 8.5, label: '8.5×11 z-fold' },
    'letter-package': { width: 9.5, height: 4.125, label: '#10 Envelope + Letter' },
    flyer: { width: 8.5, height: 11, label: '8.5×11' },
    'door-hanger': { width: 4.25, height: 11, label: '4.25×11' },
    'rack-card': { width: 4, height: 9, label: '4×9' },
    brochure: { width: 11, height: 8.5, label: '8.5×11 tri-fold' },
  };

  return pieceTypeKey ? (defaults[pieceTypeKey] || null) : null;
}

// Get mail class based on piece type and size
export function getMailClass(pieceType, width, height) {
  if (!PIECE_TYPES[pieceType]?.mailable) return null;

  const minDim = Math.min(width, height);
  const maxDim = Math.max(width, height);

  // Postcards: min 3.5"×5", max 6"×11.5"
  if (pieceType === 'postcard') {
    if (minDim >= 3.5 && minDim <= 6 && maxDim >= 5 && maxDim <= 11.5) {
      if (maxDim <= 6 && minDim <= 4.25) return 'Postcard Rate';
      return 'Letter Rate';
    }
  }

  // Letters
  if (minDim >= 3.5 && minDim <= 6.125 && maxDim >= 5 && maxDim <= 11.5) return 'Letter Rate';

  // Flats
  if (minDim >= 6.125 && minDim <= 12 && maxDim >= 11.5 && maxDim <= 15) return 'Flat Rate';

  return 'Non-standard';
}
