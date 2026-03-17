import { detectPieceType, detectSize } from './pieceTypes.js';
import { parseToCmyk, cmykToString, checkColorWarnings } from './color.js';
import { createDesign, applyModification } from './designEngine.js';
import { nanoid } from 'nanoid';

// Chat states
const STATE_INITIAL = 'initial';
const STATE_NEED_INFO = 'need_info';
const STATE_DESIGNING = 'designing';

export function createChatState() {
  return {
    state: STATE_INITIAL,
    messages: [
      {
        id: nanoid(),
        role: 'system',
        content: "What are we making? Tell me the piece type, size, and what it's for — I'll generate a first draft immediately.",
        timestamp: Date.now(),
        suggestions: ['6×9 postcard', '8.5×11 flyer', '4×6 postcard', 'Tri-fold self-mailer'],
      },
    ],
    design: null,
    missingFields: [],
  };
}

export function processMessage(chatState, userMessage) {
  const newMessages = [
    ...chatState.messages,
    {
      id: nanoid(),
      role: 'user',
      content: userMessage,
      timestamp: Date.now(),
    },
  ];

  let newState = { ...chatState, messages: newMessages };

  if (chatState.state === STATE_INITIAL || chatState.state === STATE_NEED_INFO) {
    return handleInitialInput(newState, userMessage);
  }

  if (chatState.state === STATE_DESIGNING) {
    return handleDesignModification(newState, userMessage);
  }

  return newState;
}

function handleInitialInput(chatState, input) {
  // Combine all user messages to build up context
  const allUserText = chatState.messages
    .filter(m => m.role === 'user')
    .map(m => m.content)
    .join(' ');

  const pieceType = detectPieceType(allUserText);
  const size = pieceType ? detectSize(allUserText, pieceType) : null;
  const colors = extractColors(allUserText);
  const purpose = extractPurpose(allUserText);

  // Check what we're missing
  const missing = [];
  if (!pieceType) missing.push('piece type (postcard, flyer, self-mailer, etc.)');
  if (!size) missing.push('size (e.g., 6×9, 4×6, 8.5×11)');

  if (missing.length > 0 && chatState.messages.filter(m => m.role === 'system').length < 3) {
    // Ask for missing info (max 3 questions total)
    const response = {
      id: nanoid(),
      role: 'system',
      content: `Got it! I just need: ${missing.join(' and ')}. What would you like?`,
      timestamp: Date.now(),
    };

    return {
      ...chatState,
      state: STATE_NEED_INFO,
      messages: [...chatState.messages, response],
      missingFields: missing,
    };
  }

  // If we still don't have a piece type, default to postcard
  const finalPieceType = pieceType || 'postcard';
  const finalSize = size || detectSize('', finalPieceType);

  // Generate design
  const design = createDesign({
    pieceType: finalPieceType,
    size: finalSize,
    colors: {
      primary: colors.primary || null,
      secondary: colors.secondary || null,
    },
    purpose: purpose || '',
  });

  // Build response
  const colorWarnings = [];
  if (colors.primaryName) {
    const warnings = checkColorWarnings(colors.primaryName);
    colorWarnings.push(...warnings);
  }

  const primaryColorStr = design.palette.primary
    ? ` The ${colors.primaryName || 'primary'} converts to ${cmykToString(design.palette.primary)} in CMYK.`
    : '';

  const complianceStr = design.isMailable
    ? (design.compliance.valid
      ? ' USPS compliant.'
      : ` USPS issues: ${design.compliance.issues.join('; ')}.`)
    : '';

  const warningStr = colorWarnings.length > 0
    ? `\n\n⚠ ${colorWarnings.join(' ')}`
    : '';

  const response = {
    id: nanoid(),
    role: 'system',
    content: `Here's your first draft — ${finalSize.label} ${design.pieceTypeLabel.toLowerCase()}, CMYK, bleed and safe zones applied.${primaryColorStr}${complianceStr}${warningStr}\n\nWhat would you like to change?`,
    timestamp: Date.now(),
    suggestions: ['Make the headline bigger', 'Change the primary color', 'Show the back', 'Add a QR code'],
  };

  return {
    ...chatState,
    state: STATE_DESIGNING,
    messages: [...chatState.messages, response],
    design,
  };
}

function handleDesignModification(chatState, input) {
  const { design, changes } = applyModification(chatState.design, input);

  // Check for crop marks toggle request
  let toolbarHint = '';
  if (/crop\s*marks?\s*(on|show|add|enable)/i.test(input)) {
    toolbarHint = ' You can toggle crop marks in the toolbar.';
  }
  if (/bleed\s*(on|show|visible)/i.test(input)) {
    toolbarHint = ' Bleed visibility toggled — use the toolbar to adjust.';
  }
  if (/safe\s*zone/i.test(input)) {
    toolbarHint = ' Safe zone guides are visible — toggle in toolbar.';
  }

  const response = {
    id: nanoid(),
    role: 'system',
    content: `${changes.join(' ')}${toolbarHint}\n\nAnything else?`,
    timestamp: Date.now(),
    suggestions: ['Export Print-Ready PDF', 'Switch to back', 'Add phone number', 'Change headline'],
  };

  return {
    ...chatState,
    messages: [...chatState.messages, response],
    design,
  };
}

function extractColors(text) {
  const colors = { primary: null, secondary: null, primaryName: null };
  const t = text.toLowerCase();

  // Look for color mentions
  const colorWords = [
    'red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink', 'teal',
    'cyan', 'indigo', 'navy', 'maroon', 'gold', 'coral', 'burgundy',
    'forest', 'royal', 'sky', 'mint', 'lavender', 'peach', 'cream',
    'black', 'white', 'gray', 'grey', 'silver', 'beige', 'ivory',
  ];

  // Find hex codes
  const hexMatch = t.match(/#[0-9a-f]{3,6}/i);
  if (hexMatch) {
    colors.primary = hexMatch[0];
    colors.primaryName = hexMatch[0];
  }

  // Find named colors
  const foundColors = [];
  for (const color of colorWords) {
    if (t.includes(color)) foundColors.push(color);
  }

  if (foundColors.length >= 1 && !colors.primary) {
    colors.primary = foundColors[0];
    colors.primaryName = foundColors[0];
  }
  if (foundColors.length >= 2) {
    colors.secondary = foundColors[1];
  }

  // "and white" pattern → set secondary to white
  if (/and\s+white/i.test(t) && !colors.secondary) {
    colors.secondary = 'white';
  }

  return colors;
}

function extractPurpose(text) {
  const t = text.toLowerCase();

  const purposes = [
    /(?:for\s+(?:a\s+)?)([\w\s]+(?:grand\s*opening|sale|event|launch|announcement|open\s*house|ceremony|gala|promotion|discount|celebration|fundraiser|seminar|workshop|conference))/i,
    /(?:for\s+(?:a\s+)?)([\w\s]+(?:facility|restaurant|store|clinic|office|practice|studio|salon|gym|school|church|hotel|resort))/i,
    /(grand\s*opening|sale|event|launch|announcement|open\s*house)/i,
  ];

  for (const pattern of purposes) {
    const match = text.match(pattern);
    if (match) return match[1] || match[0];
  }

  // Return the full text minus the piece type and size info as purpose context
  return text
    .replace(/\b\d+\.?\d*\s*[x×]\s*\d+\.?\d*\b/gi, '')
    .replace(/\b(postcard|flyer|self[\s-]?mailer|brochure|door\s*hanger|rack\s*card|letter|envelope)\b/gi, '')
    .trim();
}
