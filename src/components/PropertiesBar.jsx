import { useState, useRef, useEffect } from 'react';
import { Bold, Italic, AlignLeft, AlignCenter, AlignRight, Type, Palette } from 'lucide-react';
import { useProject } from '../context/ProjectContext';
import { cmykToHex } from '../utils/color';

const FONTS = [
  { value: "'Space Grotesk', sans-serif", label: 'Space Grotesk' },
  { value: "'DM Sans', sans-serif", label: 'DM Sans' },
  { value: 'Arial, sans-serif', label: 'Arial' },
  { value: 'Georgia, serif', label: 'Georgia' },
  { value: "'Times New Roman', serif", label: 'Times New Roman' },
  { value: "'Courier New', monospace", label: 'Courier New' },
  { value: 'Verdana, sans-serif', label: 'Verdana' },
  { value: "'Trebuchet MS', sans-serif", label: 'Trebuchet MS' },
  { value: 'Impact, sans-serif', label: 'Impact' },
  { value: "'Playfair Display', serif", label: 'Playfair Display' },
  { value: "'Roboto', sans-serif", label: 'Roboto' },
  { value: "'Montserrat', sans-serif", label: 'Montserrat' },
  { value: "'Lato', sans-serif", label: 'Lato' },
  { value: "'Open Sans', sans-serif", label: 'Open Sans' },
];

const SIZES = [8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 42, 48, 56, 64, 72, 96];

const PRESET_COLORS = [
  '#000000', '#ffffff', '#1a1a2e', '#16213e', '#0f3460', '#e94560',
  '#533483', '#2b2d42', '#8d99ae', '#ef233c', '#d90429', '#edf2f4',
  '#2ec4b6', '#e71d36', '#ff9f1c', '#011627', '#fdfffc', '#023047',
  '#219ebc', '#ffb703', '#fb8500', '#006d77', '#83c5be', '#ffddd2',
];

function SmallBtn({ active, onClick, children, title }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`p-1.5 rounded transition-colors ${
        active
          ? 'bg-accent/20 text-accent'
          : 'text-txt-muted hover:text-txt hover:bg-base-200'
      }`}
    >
      {children}
    </button>
  );
}

function cmykBg(cmyk) {
  if (!cmyk) return null;
  return cmykToHex(cmyk.c, cmyk.m, cmyk.y, cmyk.k);
}

function hexToCmyk(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const k = 1 - Math.max(r, g, b);
  if (k === 1) return { c: 0, m: 0, y: 0, k: 100 };
  const c = Math.round(((1 - r - k) / (1 - k)) * 100);
  const m = Math.round(((1 - g - k) / (1 - k)) * 100);
  const y = Math.round(((1 - b - k) / (1 - k)) * 100);
  return { c, m, y, k: Math.round(k * 100) };
}

function ColorPicker({ label, color, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const hex = color ? cmykBg(color) : null;

  useEffect(() => {
    if (!open) return;
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-1.5 py-1 rounded hover:bg-base-200 transition-colors"
        title={label}
      >
        <div
          className="w-4 h-4 rounded border border-base-300"
          style={{ backgroundColor: hex || 'transparent', backgroundImage: !hex ? 'linear-gradient(45deg, #ccc 25%, transparent 25%, transparent 75%, #ccc 75%), linear-gradient(45deg, #ccc 25%, transparent 25%, transparent 75%, #ccc 75%)' : 'none', backgroundSize: '6px 6px', backgroundPosition: '0 0, 3px 3px' }}
        />
        <span className="text-[10px] text-txt-muted">{label}</span>
      </button>
      {open && (
        <div className="absolute top-full mt-1 left-0 bg-base-100 border border-base-300 rounded-lg shadow-2xl p-2 z-50 w-[196px]">
          <div className="grid grid-cols-6 gap-1 mb-2">
            {PRESET_COLORS.map(c => (
              <button
                key={c}
                onClick={() => { onChange(hexToCmyk(c)); setOpen(false); }}
                className="w-6 h-6 rounded border border-base-300 hover:scale-110 transition-transform"
                style={{ backgroundColor: c }}
                title={c}
              />
            ))}
          </div>
          <input
            type="color"
            value={hex || '#000000'}
            onChange={(e) => onChange(hexToCmyk(e.target.value))}
            className="w-full h-7 rounded cursor-pointer border-0"
          />
          {color && (
            <button
              onClick={() => { onChange(null); setOpen(false); }}
              className="w-full mt-1 text-[10px] text-txt-muted hover:text-txt py-0.5 rounded hover:bg-base-200"
            >
              Remove color
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function PropertiesBar() {
  const { state, dispatch } = useProject();
  const design = state.chatState.design;
  if (!design || !state.selectedElement) return null;

  let element = null;
  let panelKey = null;
  for (const [pk, panel] of Object.entries(design.panels)) {
    const found = panel.elements.find(e => e.id === state.selectedElement);
    if (found) { element = found; panelKey = pk; break; }
  }

  if (!element) return null;
  if (element.type === 'usps-zone') return null;

  const style = element.style || {};
  const isText = element.type === 'text' || element.type === 'button';
  const isShape = element.type === 'shape';
  const isImage = element.type === 'uploaded-image' || element.type === 'image-placeholder';

  const update = (styleUpdates) => {
    dispatch({ type: 'UPDATE_ELEMENT', elementId: element.id, panelKey, style: styleUpdates });
  };

  return (
    <div className="flex items-center gap-2 px-4 py-1.5 border-b border-base-300/50 bg-base-50 flex-wrap">
      {/* Font controls — text/button only */}
      {isText && (
        <>
          <select
            value={style.fontFamily || "'Space Grotesk', sans-serif"}
            onChange={(e) => update({ fontFamily: e.target.value })}
            className="bg-base-100 border border-base-300 rounded-lg px-2 py-1 text-xs text-txt min-w-[130px] cursor-pointer"
          >
            {FONTS.map(f => (
              <option key={f.value} value={f.value} style={{ fontFamily: f.value }}>
                {f.label}
              </option>
            ))}
          </select>

          <select
            value={style.fontSize || 14}
            onChange={(e) => update({ fontSize: Number(e.target.value) })}
            className="bg-base-100 border border-base-300 rounded-lg px-2 py-1 text-xs text-txt w-16 cursor-pointer"
          >
            {SIZES.map(s => (
              <option key={s} value={s}>{s}pt</option>
            ))}
          </select>

          <div className="w-px h-5 bg-base-300 mx-0.5" />

          <SmallBtn
            active={style.fontWeight === '700' || style.fontWeight === 'bold'}
            onClick={() => update({ fontWeight: style.fontWeight === '700' ? '400' : '700' })}
            title="Bold"
          >
            <Bold size={14} />
          </SmallBtn>

          <SmallBtn
            active={style.fontStyle === 'italic'}
            onClick={() => update({ fontStyle: style.fontStyle === 'italic' ? 'normal' : 'italic' })}
            title="Italic"
          >
            <Italic size={14} />
          </SmallBtn>

          <div className="w-px h-5 bg-base-300 mx-0.5" />

          <SmallBtn
            active={!style.textAlign || style.textAlign === 'left'}
            onClick={() => update({ textAlign: 'left' })}
            title="Align Left"
          >
            <AlignLeft size={14} />
          </SmallBtn>
          <SmallBtn
            active={style.textAlign === 'center'}
            onClick={() => update({ textAlign: 'center' })}
            title="Align Center"
          >
            <AlignCenter size={14} />
          </SmallBtn>
          <SmallBtn
            active={style.textAlign === 'right'}
            onClick={() => update({ textAlign: 'right' })}
            title="Align Right"
          >
            <AlignRight size={14} />
          </SmallBtn>

          <div className="w-px h-5 bg-base-300 mx-0.5" />
        </>
      )}

      {/* Text color — text/button only */}
      {isText && (
        <ColorPicker
          label="Text"
          color={style.color}
          onChange={(c) => update({ color: c })}
        />
      )}

      {/* Background color — text, button, shape */}
      {(isText || isShape) && (
        <ColorPicker
          label="Fill"
          color={style.backgroundColor}
          onChange={(c) => update({ backgroundColor: c })}
        />
      )}

      {/* Border radius — shape, button, image */}
      {(isShape || element.type === 'button' || isImage) && (
        <>
          <div className="w-px h-5 bg-base-300 mx-0.5" />
          <div className="flex items-center gap-1">
            <span className="text-[10px] text-txt-muted">Radius</span>
            <input
              type="range"
              min="0"
              max="50"
              value={style.borderRadius || 0}
              onChange={(e) => update({ borderRadius: Number(e.target.value) })}
              className="w-16 h-1 accent-accent"
            />
            <span className="text-[10px] text-txt-muted font-mono w-6">{style.borderRadius || 0}</span>
          </div>
        </>
      )}

      {/* Element label */}
      <span className="ml-auto text-[10px] text-txt-muted font-mono truncate max-w-[120px]">
        {element.label || element.type}
      </span>
    </div>
  );
}
