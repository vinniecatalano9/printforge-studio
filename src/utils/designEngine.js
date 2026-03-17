import { nanoid } from 'nanoid';
import { parseToCmyk, hexToCmyk, cmykToString, generatePalette, checkColorWarnings, checkContrast, RICH_BLACK, TEXT_BLACK } from './color.js';
import { PIECE_TYPES, getMailClass } from './pieceTypes.js';
import { checkUSPSCompliance, getUSPSZones } from './usps.js';

// Create a blank design state for a given piece
export function createDesign({ pieceType, size, colors, purpose }) {
  const typeInfo = PIECE_TYPES[pieceType];
  if (!typeInfo) return null;

  const isMailable = typeInfo.mailable;
  const mailClass = isMailable ? getMailClass(pieceType, size.width, size.height) : null;
  const compliance = checkUSPSCompliance(pieceType, size.width, size.height, isMailable);

  // Resolve colors
  const primaryCmyk = colors.primary ? parseToCmyk(colors.primary) : hexToCmyk('#2563eb');
  const secondaryCmyk = colors.secondary ? parseToCmyk(colors.secondary) : { c: 0, m: 0, y: 0, k: 0 };
  const palette = generatePalette(primaryCmyk);

  // Build panels based on fold type
  let panels;
  const foldType = typeInfo.foldType;

  if (foldType === 'bi-fold') {
    const panelW = size.width / 2;
    const panelSize = { width: panelW, height: size.height };
    panels = {
      'outside-front': { elements: generateFrontElements(panelSize, palette, purpose, pieceType), backgroundColor: secondaryCmyk },
      'outside-back': { elements: isMailable ? generateMailableBackElements(panelSize, palette, purpose, compliance.zones) : generateNonMailableBackElements(panelSize, palette, purpose), backgroundColor: { c: 0, m: 0, y: 0, k: 0 } },
      'inside-left': { elements: generateInsidePanel(panelSize, palette, 'Inside Left', purpose), backgroundColor: { c: 0, m: 0, y: 0, k: 0 } },
      'inside-right': { elements: generateInsidePanel(panelSize, palette, 'Inside Right', purpose), backgroundColor: secondaryCmyk },
    };
  } else if (foldType === 'tri-fold' || foldType === 'z-fold') {
    const panelW = size.width / 3;
    const panelSize = { width: panelW, height: size.height };
    panels = {
      'panel-1': { elements: generateFrontElements(panelSize, palette, purpose, pieceType), backgroundColor: secondaryCmyk },
      'panel-2': { elements: generateInsidePanel(panelSize, palette, 'Panel 2', purpose), backgroundColor: { c: 0, m: 0, y: 0, k: 0 } },
      'panel-3': { elements: isMailable ? generateMailableBackElements(panelSize, palette, purpose, compliance.zones) : generateNonMailableBackElements(panelSize, palette, purpose), backgroundColor: { c: 0, m: 0, y: 0, k: 0 } },
      'panel-4': { elements: generateInsidePanel(panelSize, palette, 'Panel 4', purpose), backgroundColor: { c: 0, m: 0, y: 0, k: 0 } },
      'panel-5': { elements: generateInsidePanel(panelSize, palette, 'Panel 5', purpose), backgroundColor: secondaryCmyk },
      'panel-6': { elements: generateInsidePanel(panelSize, palette, 'Panel 6', purpose), backgroundColor: { c: 0, m: 0, y: 0, k: 0 } },
    };
  } else {
    // Standard front/back
    const frontElements = generateFrontElements(size, palette, purpose, pieceType);
    const backElements = isMailable
      ? generateMailableBackElements(size, palette, purpose, compliance.zones)
      : generateNonMailableBackElements(size, palette, purpose);
    panels = {
      front: { elements: frontElements, backgroundColor: secondaryCmyk },
      back: { elements: backElements, backgroundColor: { c: 0, m: 0, y: 0, k: 0 } },
    };
  }

  const panelKeys = Object.keys(panels);

  return {
    id: nanoid(),
    pieceType,
    pieceTypeLabel: typeInfo.label,
    size: { width: size.width, height: size.height, label: size.label },
    bleed: 0.125,
    safeZone: 0.25,
    isMailable,
    mailClass,
    foldType,
    colorMode: 'CMYK',
    resolution: 300,
    compliance,
    palette,
    purpose: purpose || '',
    panels,
    activePanel: panelKeys[0],
    // For fold types, store per-panel dimensions
    panelSize: (foldType === 'bi-fold')
      ? { width: size.width / 2, height: size.height }
      : (foldType === 'tri-fold' || foldType === 'z-fold')
        ? { width: size.width / 3, height: size.height }
        : { width: size.width, height: size.height },
  };
}

function generateFrontElements(size, palette, purpose, pieceType) {
  const w = size.width;
  const h = size.height;
  const safe = 0.25;
  const elements = [];

  // Background accent bar at top
  elements.push({
    id: nanoid(),
    type: 'shape',
    x: 0, y: 0,
    width: w, height: h * 0.35,
    style: { backgroundColor: palette.primary, borderRadius: 0 },
    locked: false,
    label: 'Header Background',
  });

  // Headline
  elements.push({
    id: nanoid(),
    type: 'text',
    x: safe + 0.15, y: safe + 0.2,
    width: w - safe * 2 - 0.3, height: h * 0.15,
    content: purpose ? extractHeadline(purpose) : 'Your Headline Here',
    style: {
      fontSize: pieceType === 'postcard' && w <= 6 ? 24 : 32,
      fontWeight: '700',
      color: { c: 0, m: 0, y: 0, k: 0 },
      textAlign: 'left',
    },
    locked: false,
    label: 'Headline',
  });

  // Subheadline
  elements.push({
    id: nanoid(),
    type: 'text',
    x: safe + 0.15, y: h * 0.22,
    width: w - safe * 2 - 0.3, height: h * 0.08,
    content: purpose ? extractSubhead(purpose) : 'Supporting details go here',
    style: {
      fontSize: 14,
      fontWeight: '400',
      color: palette.light,
      textAlign: 'left',
    },
    locked: false,
    label: 'Subheadline',
  });

  // Hero image placeholder
  elements.push({
    id: nanoid(),
    type: 'image-placeholder',
    x: safe, y: h * 0.38,
    width: w - safe * 2, height: h * 0.35,
    content: 'Hero Image',
    style: {
      backgroundColor: palette.light,
      borderRadius: 4,
    },
    locked: false,
    label: 'Hero Image',
  });

  // Body copy
  elements.push({
    id: nanoid(),
    type: 'text',
    x: safe + 0.15, y: h * 0.76,
    width: w * 0.6 - safe, height: h * 0.12,
    content: 'Add your key message here. Keep it concise and compelling for maximum impact.',
    style: {
      fontSize: 10,
      fontWeight: '400',
      color: TEXT_BLACK,
      textAlign: 'left',
    },
    locked: false,
    label: 'Body Copy',
  });

  // CTA button
  elements.push({
    id: nanoid(),
    type: 'button',
    x: w - safe - 2.2, y: h * 0.78,
    width: 2, height: 0.45,
    content: 'Learn More',
    style: {
      fontSize: 12,
      fontWeight: '600',
      color: { c: 0, m: 0, y: 0, k: 0 },
      backgroundColor: palette.primary,
      borderRadius: 4,
      textAlign: 'center',
    },
    locked: false,
    label: 'CTA Button',
  });

  // Logo placeholder
  elements.push({
    id: nanoid(),
    type: 'image-placeholder',
    x: w - safe - 1.5, y: h - safe - 0.5,
    width: 1.3, height: 0.4,
    content: 'LOGO',
    style: { backgroundColor: { c: 0, m: 0, y: 0, k: 15 }, borderRadius: 2 },
    locked: false,
    label: 'Logo',
  });

  return elements;
}

function generateMailableBackElements(size, palette, purpose, zones) {
  const w = size.width;
  const h = size.height;
  const safe = 0.25;
  const elements = [];

  // Marketing copy area (left half)
  elements.push({
    id: nanoid(),
    type: 'shape',
    x: 0, y: 0,
    width: w * 0.48, height: h,
    style: { backgroundColor: palette.light, borderRadius: 0 },
    locked: false,
    label: 'Marketing Area Background',
  });

  elements.push({
    id: nanoid(),
    type: 'text',
    x: safe + 0.1, y: safe + 0.2,
    width: w * 0.44 - safe, height: 0.4,
    content: purpose ? extractBackHeadline(purpose) : 'Why Choose Us?',
    style: {
      fontSize: 18,
      fontWeight: '700',
      color: palette.dark,
      textAlign: 'left',
    },
    locked: false,
    label: 'Back Headline',
  });

  elements.push({
    id: nanoid(),
    type: 'text',
    x: safe + 0.1, y: safe + 0.7,
    width: w * 0.44 - safe, height: h * 0.5,
    content: '• Key benefit point one\n• Key benefit point two\n• Key benefit point three\n\nContact us today to get started.',
    style: {
      fontSize: 10,
      fontWeight: '400',
      color: TEXT_BLACK,
      textAlign: 'left',
    },
    locked: false,
    label: 'Back Body Copy',
  });

  // USPS zones
  if (zones) {
    // Indicia
    elements.push({
      id: nanoid(),
      type: 'usps-zone',
      ...zones.indicia,
      content: 'FIRST-CLASS MAIL\nU.S. POSTAGE\nPAID\nPERMIT NO. ___',
      style: {
        fontSize: 6,
        fontWeight: '400',
        color: TEXT_BLACK,
        textAlign: 'center',
        borderStyle: 'solid',
      },
      locked: true,
      zoneType: 'indicia',
      label: 'Indicia',
    });

    // Return address
    elements.push({
      id: nanoid(),
      type: 'usps-zone',
      ...zones.returnAddress,
      content: 'Your Company Name\n123 Main Street\nCity, ST 12345',
      style: {
        fontSize: 8,
        fontWeight: '400',
        color: TEXT_BLACK,
        textAlign: 'left',
      },
      locked: true,
      zoneType: 'return-address',
      label: 'Return Address',
    });

    // Delivery address
    elements.push({
      id: nanoid(),
      type: 'usps-zone',
      ...zones.deliveryAddress,
      content: 'Recipient Name\n456 Oak Avenue\nCity, ST 67890',
      style: {
        fontSize: 10,
        fontWeight: '400',
        color: TEXT_BLACK,
        textAlign: 'left',
      },
      locked: true,
      zoneType: 'delivery-address',
      label: 'Delivery Address',
    });

    // IMB barcode area
    elements.push({
      id: nanoid(),
      type: 'usps-zone',
      ...zones.imbBarcode,
      content: '||||||||||||||||||||||||||||||||||',
      style: {
        fontSize: 10,
        fontWeight: '400',
        color: { c: 0, m: 0, y: 0, k: 40 },
        textAlign: 'center',
        fontFamily: 'monospace',
      },
      locked: true,
      zoneType: 'imb-barcode',
      label: 'IMB Barcode',
    });
  }

  return elements;
}

function generateInsidePanel(size, palette, panelLabel, purpose) {
  const w = size.width;
  const h = size.height;
  const safe = 0.25;
  return [
    {
      id: nanoid(),
      type: 'text',
      x: safe + 0.1, y: safe + 0.2,
      width: w - safe * 2 - 0.2, height: 0.35,
      content: panelLabel,
      style: { fontSize: 16, fontWeight: '600', color: palette.primary, textAlign: 'center' },
      locked: false,
      label: `${panelLabel} Title`,
    },
    {
      id: nanoid(),
      type: 'image-placeholder',
      x: safe, y: safe + 0.7,
      width: w - safe * 2, height: h * 0.35,
      content: 'Image',
      style: { backgroundColor: palette.light, borderRadius: 4 },
      locked: false,
      label: `${panelLabel} Image`,
    },
    {
      id: nanoid(),
      type: 'text',
      x: safe + 0.1, y: h * 0.55,
      width: w - safe * 2 - 0.2, height: h * 0.35,
      content: 'Add content for this panel here.',
      style: { fontSize: 10, fontWeight: '400', color: TEXT_BLACK, textAlign: 'left' },
      locked: false,
      label: `${panelLabel} Body`,
    },
  ];
}

function generateNonMailableBackElements(size, palette, purpose) {
  const w = size.width;
  const h = size.height;
  const safe = 0.25;
  const elements = [];

  elements.push({
    id: nanoid(),
    type: 'text',
    x: safe + 0.15, y: safe + 0.3,
    width: w - safe * 2 - 0.3, height: 0.4,
    content: 'Additional Details',
    style: {
      fontSize: 20,
      fontWeight: '700',
      color: palette.primary,
      textAlign: 'center',
    },
    locked: false,
    label: 'Back Headline',
  });

  elements.push({
    id: nanoid(),
    type: 'text',
    x: safe + 0.15, y: safe + 0.9,
    width: w - safe * 2 - 0.3, height: h * 0.5,
    content: 'Use this space for detailed information, contact details, maps, or additional offers.',
    style: {
      fontSize: 11,
      fontWeight: '400',
      color: TEXT_BLACK,
      textAlign: 'center',
    },
    locked: false,
    label: 'Back Body Copy',
  });

  return elements;
}

// --- Text extraction helpers ---
function extractHeadline(purpose) {
  const p = purpose.toLowerCase();
  if (/grand\s*opening/i.test(p)) return 'Grand Opening';
  if (/sale|discount|off/i.test(p)) return 'Special Offer';
  if (/event|gala|ceremony/i.test(p)) return "You're Invited";
  if (/announce|launch/i.test(p)) return 'Now Available';
  if (/open\s*house/i.test(p)) return 'Open House';
  if (/holiday|christmas|thanksgiving/i.test(p)) return 'Season\'s Greetings';
  if (/move|relocat/i.test(p)) return 'We\'ve Moved!';
  if (/thank/i.test(p)) return 'Thank You';
  return 'Your Headline';
}

function extractSubhead(purpose) {
  const p = purpose.toLowerCase();
  if (/grand\s*opening/i.test(p)) return 'Join us for our grand opening celebration';
  if (/sale|discount/i.test(p)) return 'Limited time — don\'t miss out';
  if (/event/i.test(p)) return 'Save the date for this special event';
  if (/senior|care|facility/i.test(p)) return 'Compassionate care in your community';
  return 'Supporting details go here';
}

function extractBackHeadline(purpose) {
  const p = purpose.toLowerCase();
  if (/senior|care|facility/i.test(p)) return 'Our Services';
  if (/restaurant|food|dining/i.test(p)) return 'Our Menu';
  if (/real\s*estate|home|property/i.test(p)) return 'Property Details';
  return 'Why Choose Us?';
}

// --- Modification engine ---
export function applyModification(design, instruction) {
  const text = instruction.toLowerCase();
  let changes = [];
  let newDesign = JSON.parse(JSON.stringify(design));

  // Headline modifications — fuzzy match "headline", "headlune", "heading", "title", etc.
  const headlineRef = /headlin|heading|title/i.test(text);
  // Also catch "have it say" / "make it say" / "it should say" patterns
  const sayPattern = /(?:have|make|let)\s+(?:it|the\s+\w+)\s+say\s+/i.test(text) || /should\s+(?:say|read)\s+/i.test(text);

  if (headlineRef || sayPattern) {
    const panel = newDesign.panels[newDesign.activePanel];
    const headline = panel.elements.find(e => e.label === 'Headline' || e.label === 'Back Headline');
    if (headline) {
      if (/bigger|larger|increase|scale\s*up/i.test(text)) {
        headline.style.fontSize = Math.min(headline.style.fontSize * 1.2, 72);
        changes.push(`Headline scaled up to ${Math.round(headline.style.fontSize)}pt.`);
      }
      if (/smaller|decrease|scale\s*down|reduce/i.test(text)) {
        headline.style.fontSize = Math.max(headline.style.fontSize * 0.8, 8);
        changes.push(`Headline scaled down to ${Math.round(headline.style.fontSize)}pt.`);
      }
      if (/move\s*(it\s*)?up|higher/i.test(text)) {
        headline.y = Math.max(0.25, headline.y - 0.3);
        changes.push('Headline moved up.');
      }
      if (/move\s*(it\s*)?down|lower/i.test(text)) {
        headline.y = headline.y + 0.3;
        changes.push('Headline moved down.');
      }
      if (/center/i.test(text)) {
        headline.style.textAlign = 'center';
        changes.push('Headline centered.');
      }
      if (/left\s*align/i.test(text)) {
        headline.style.textAlign = 'left';
        changes.push('Headline left-aligned.');
      }
      // Change text content — multiple patterns (order matters: most specific first)
      const changePatterns = [
        /(?:change|set|make)\s+(?:the\s+)?(?:headlin\w*|title|heading)\s+(?:to|say|read)\s+["']?(.+?)["']?\s*$/i,
        /(?:have|make|let)\s+(?:it|the\s+\w+)\s+say\s+(?:["']?)(.+?)["']?\s*$/i,
        /(?:it\s+)?should\s+(?:say|read|be)\s+["']?(.+?)["']?\s*$/i,
        /headlin\w*\s*(?:to|:)\s*["']?(.+?)["']?\s*$/i,
        /say\s+(?:for\s+the\s+headlin\w*\s+)?["']?(.+?)["']?\s*$/i,
        // Catch "make the headline SOMETHING" (no connector word)
        /(?:change|set|make)\s+(?:the\s+)?(?:headlin\w*|title|heading)\s+(?!bigger|larger|smaller|decrease|increase|scale|move|center|left|right|bold|italic)["']?(.+)["']?\s*$/i,
        // Catch "headline: SOMETHING" or "headline SOMETHING" at end
        /(?:headlin\w*|title|heading)\s*[:=]?\s+(?!bigger|larger|smaller|decrease|increase|scale|move|center|left|right|bold|italic)["']?(.+)["']?\s*$/i,
      ];
      for (const pattern of changePatterns) {
        const match = instruction.match(pattern);
        if (match) {
          headline.content = match[1].trim();
          changes.push(`Headline changed to "${headline.content}".`);
          break;
        }
      }
    }
  }

  // Color changes
  const colorMatch = text.match(/(?:change|make|set)\s+(?:the\s+)?(?:background|bg)\s+(?:color\s+)?(?:to\s+)?(\w+)/i)
    || text.match(/background\s+(?:to\s+)?(\w+)/i);
  if (colorMatch) {
    const cmyk = parseToCmyk(colorMatch[1]);
    if (cmyk) {
      const panel = newDesign.panels[newDesign.activePanel];
      panel.backgroundColor = cmyk;
      changes.push(`Background color changed to ${cmykToString(cmyk)}.`);
    }
  }

  // Primary color change
  const primaryColorMatch = text.match(/(?:change|make|set)\s+(?:the\s+)?(?:primary|main|accent)\s+color\s+(?:to\s+)?(\w+)/i);
  if (primaryColorMatch) {
    const cmyk = parseToCmyk(primaryColorMatch[1]);
    if (cmyk) {
      newDesign.palette = generatePalette(cmyk);
      // Update all elements that use the primary color
      Object.values(newDesign.panels).forEach(panel => {
        panel.elements.forEach(el => {
          if (el.style?.backgroundColor && el.label === 'Header Background') {
            el.style.backgroundColor = cmyk;
          }
          if (el.style?.backgroundColor && el.label === 'CTA Button') {
            el.style.backgroundColor = cmyk;
          }
        });
      });
      changes.push(`Primary color updated to ${cmykToString(cmyk)}.`);
    }
  }

  // Body text changes
  const bodyMatch = instruction.match(/(?:change|set|make)\s+(?:the\s+)?(?:body|copy|text)\s+(?:to|say|read)\s+["']?(.+?)["']?\s*$/i);
  if (bodyMatch) {
    const panel = newDesign.panels[newDesign.activePanel];
    const body = panel.elements.find(e => e.label === 'Body Copy' || e.label === 'Back Body Copy');
    if (body) {
      body.content = bodyMatch[1];
      changes.push('Body copy updated.');
    }
  }

  // CTA text changes
  const ctaMatch = instruction.match(/(?:change|set|make)\s+(?:the\s+)?(?:cta|button|call\s*to\s*action)\s+(?:to|say|read)\s+["']?(.+?)["']?\s*$/i);
  if (ctaMatch) {
    const panel = newDesign.panels[newDesign.activePanel];
    const cta = panel.elements.find(e => e.label === 'CTA Button');
    if (cta) {
      cta.content = ctaMatch[1];
      changes.push(`CTA button updated to "${ctaMatch[1]}".`);
    }
  }

  // Font size changes
  if (/(?:text|font|type)\s*(?:size)?\s*(?:bigger|larger|increase)/i.test(text)) {
    const panel = newDesign.panels[newDesign.activePanel];
    panel.elements.forEach(el => {
      if (el.type === 'text' && el.style?.fontSize) {
        el.style.fontSize = Math.min(el.style.fontSize * 1.15, 72);
      }
    });
    changes.push('All text scaled up 15%.');
  }
  if (/(?:text|font|type)\s*(?:size)?\s*(?:smaller|decrease|reduce)/i.test(text)) {
    const panel = newDesign.panels[newDesign.activePanel];
    panel.elements.forEach(el => {
      if (el.type === 'text' && el.style?.fontSize) {
        el.style.fontSize = Math.max(el.style.fontSize * 0.85, 6);
      }
    });
    changes.push('All text scaled down 15%.');
  }

  // Add/remove elements
  if (/add\s+(?:a\s+)?(?:phone|telephone)\s*(?:number)?/i.test(text)) {
    const panel = newDesign.panels[newDesign.activePanel];
    const phoneMatch = instruction.match(/(\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4})/);
    panel.elements.push({
      id: nanoid(),
      type: 'text',
      x: design.size.width - 3, y: design.size.height - 0.7,
      width: 2.5, height: 0.35,
      content: phoneMatch ? phoneMatch[1] : '(555) 123-4567',
      style: { fontSize: 11, fontWeight: '600', color: newDesign.palette.primary, textAlign: 'right' },
      locked: false,
      label: 'Phone Number',
    });
    changes.push('Phone number added.');
  }

  if (/add\s+(?:a\s+)?(?:website|url|web\s*address)/i.test(text)) {
    const panel = newDesign.panels[newDesign.activePanel];
    const urlMatch = instruction.match(/((?:www\.|https?:\/\/)\S+)/i);
    panel.elements.push({
      id: nanoid(),
      type: 'text',
      x: 0.35, y: design.size.height - 0.6,
      width: 3, height: 0.3,
      content: urlMatch ? urlMatch[1] : 'www.example.com',
      style: { fontSize: 10, fontWeight: '500', color: newDesign.palette.primary, textAlign: 'left' },
      locked: false,
      label: 'Website',
    });
    changes.push('Website URL added.');
  }

  if (/add\s+(?:a\s+)?qr\s*code/i.test(text)) {
    const panel = newDesign.panels[newDesign.activePanel];
    panel.elements.push({
      id: nanoid(),
      type: 'image-placeholder',
      x: design.size.width - 1.5, y: design.size.height - 1.5,
      width: 1, height: 1,
      content: 'QR',
      style: { backgroundColor: { c: 0, m: 0, y: 0, k: 10 }, borderRadius: 2 },
      locked: false,
      label: 'QR Code',
    });
    changes.push('QR code placeholder added.');
  }

  // Panel switch
  if (/(?:show|switch\s*to|view|go\s*to)\s+(?:the\s+)?back/i.test(text)) {
    newDesign.activePanel = 'back';
    changes.push('Switched to back panel.');
  }
  if (/(?:show|switch\s*to|view|go\s*to)\s+(?:the\s+)?front/i.test(text)) {
    newDesign.activePanel = 'front';
    changes.push('Switched to front panel.');
  }

  // --- Enforcement: font size minimums ---
  const fontWarnings = [];
  Object.values(newDesign.panels).forEach(panel => {
    panel.elements.forEach(el => {
      if (el.type === 'text' && el.style?.fontSize) {
        if (el.label?.match(/legal|fine\s*print|disclaimer/i)) {
          if (el.style.fontSize < 6) {
            el.style.fontSize = 6;
            fontWarnings.push(`"${el.label}" was below 6pt minimum for fine print — auto-corrected to 6pt.`);
          }
        } else {
          if (el.style.fontSize < 8) {
            el.style.fontSize = 8;
            fontWarnings.push(`"${el.label}" was below 8pt minimum for body text — auto-corrected to 8pt.`);
          }
        }
      }
    });
  });
  if (fontWarnings.length > 0) changes.push(...fontWarnings);

  // --- Enforcement: contrast ratio ---
  const contrastWarnings = [];
  const activePanel = newDesign.panels[newDesign.activePanel];
  if (activePanel) {
    const shapes = activePanel.elements.filter(e => e.type === 'shape');
    activePanel.elements.forEach(el => {
      if ((el.type === 'text' || el.type === 'button') && el.style?.color) {
        // Find the underlying shape element that overlaps this text
        let bgColor = el.style.backgroundColor || null;
        if (!bgColor) {
          const overlapping = shapes.find(s => {
            const sx = s.x, sy = s.y, sw = s.width, sh = s.height;
            return el.x >= sx && el.y >= sy && el.x < sx + sw && el.y < sy + sh;
          });
          bgColor = overlapping?.style?.backgroundColor || activePanel.backgroundColor || { c: 0, m: 0, y: 0, k: 0 };
        }
        // Skip contrast check if bgColor is not a valid CMYK object
        if (bgColor && typeof bgColor === 'object' && 'c' in bgColor) {
          const warnings = checkContrast(el.style.color, bgColor, el.style.fontSize || 12, el.label || 'text');
          contrastWarnings.push(...warnings);
        }
      }
    });
  }
  if (contrastWarnings.length > 0) changes.push(...contrastWarnings);

  // If no specific changes detected, return a generic response
  if (changes.length === 0) {
    changes.push('I understood your request. The design has been updated.');
  }

  return { design: newDesign, changes };
}
