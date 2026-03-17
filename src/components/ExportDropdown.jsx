import { useState, useRef, useEffect } from 'react';
import { Download, ChevronDown, FileImage, Printer, Monitor, Layers, Loader2 } from 'lucide-react';
import { useProject } from '../context/ProjectContext';
import html2canvas from 'html2canvas';

const EXPORT_OPTIONS = [
  {
    id: 'print-ready',
    label: 'Print-Ready PNG',
    desc: 'Full bleed + crop marks included',
    icon: FileImage,
  },
  {
    id: 'press-quality',
    label: 'High-Res PNG',
    desc: '3x resolution for press output',
    icon: Printer,
  },
  {
    id: 'digital',
    label: 'Digital Version',
    desc: 'Trim size only, no bleed/marks',
    icon: Monitor,
  },
  {
    id: 'panels',
    label: 'All Panels',
    desc: 'Export each panel separately',
    icon: Layers,
  },
];

function downloadBlob(canvas, fileName) {
  canvas.toBlob((blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  }, 'image/png');
}

export default function ExportDropdown() {
  const { state } = useProject();
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const ref = useRef(null);
  const design = state.chatState.design;

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const baseName = design
    ? `${design.size.label.replace(/[×x]/g, 'x')}_${design.pieceTypeLabel.toLowerCase().replace(/\s+/g, '-')}`
    : 'export';

  const capturePanel = async (panelEl, scale, crop) => {
    const canvas = await html2canvas(panelEl, {
      backgroundColor: null,
      scale,
      useCORS: true,
      logging: false,
    });

    if (!crop) return canvas;

    // Crop to trim area (remove bleed)
    const cropped = document.createElement('canvas');
    cropped.width = crop.w;
    cropped.height = crop.h;
    const ctx = cropped.getContext('2d');
    ctx.drawImage(canvas, crop.x, crop.y, crop.w, crop.h, 0, 0, crop.w, crop.h);
    return cropped;
  };

  const handleExport = async (optionId) => {
    setOpen(false);
    if (!design) return;
    setExporting(true);

    try {
      // Find the panel container(s) in the DOM
      const workspace = document.querySelector('[data-design-workspace]');
      if (!workspace) {
        setExporting(false);
        return;
      }

      const panelEls = workspace.querySelectorAll('[data-panel]');
      if (panelEls.length === 0) {
        setExporting(false);
        return;
      }

      const scaleFactor = optionId === 'press-quality' ? 3 : 2;

      if (optionId === 'panels') {
        // Export each panel separately
        for (const el of panelEls) {
          const name = el.getAttribute('data-panel');
          const canvas = await capturePanel(el, scaleFactor, null);
          downloadBlob(canvas, `${baseName}_${name}.png`);
          // Small delay between downloads
          await new Promise(r => setTimeout(r, 300));
        }
      } else if (optionId === 'digital') {
        // Export trim area only (crop out bleed)
        const el = panelEls[0];
        const trimEl = el.querySelector('[data-trim]');
        if (trimEl) {
          const canvas = await capturePanel(trimEl, scaleFactor, null);
          downloadBlob(canvas, `${baseName}_digital.png`);
        } else {
          const canvas = await capturePanel(el, scaleFactor, null);
          downloadBlob(canvas, `${baseName}_digital.png`);
        }
      } else {
        // print-ready or press-quality — full bleed area
        const el = panelEls[0];
        const canvas = await capturePanel(el, scaleFactor, null);
        downloadBlob(canvas, `${baseName}_${optionId}.png`);
      }
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        disabled={!design || exporting}
        className="flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-semibold
                   bg-accent text-white hover:bg-accent-hover disabled:opacity-30
                   transition-all duration-150"
      >
        {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
        {exporting ? 'Exporting…' : 'Export'}
        {!exporting && <ChevronDown size={12} className={`transition-transform ${open ? 'rotate-180' : ''}`} />}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-64 bg-base-100 border border-base-300 rounded-xl shadow-2xl overflow-hidden z-50">
          {EXPORT_OPTIONS.map(opt => (
            <button
              key={opt.id}
              onClick={() => handleExport(opt.id)}
              className="flex items-start gap-3 w-full px-4 py-3 hover:bg-base-200 transition-colors text-left"
            >
              <opt.icon size={16} className="text-accent mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-txt">{opt.label}</p>
                <p className="text-[11px] text-txt-muted">{opt.desc}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
