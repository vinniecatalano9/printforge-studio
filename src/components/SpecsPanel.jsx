import { Check, AlertTriangle, X } from 'lucide-react';
import { useProject } from '../context/ProjectContext';
import { cmykToString } from '../utils/color';

export default function SpecsPanel() {
  const { state, dispatch } = useProject();
  const design = state.chatState.design;

  if (!design || !state.specsExpanded) return null;

  const compliance = design.compliance;

  return (
    <div className="border-t border-base-300/50 bg-base-100 px-5 py-4 animate-in">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-heading font-semibold text-sm text-txt">Specifications</h3>
        <button
          onClick={() => dispatch({ type: 'TOGGLE_SPECS' })}
          className="p-1 rounded hover:bg-base-200 text-txt-muted"
        >
          <X size={14} />
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 font-mono text-[11px]">
        <SpecItem label="Flat Size" value={`${design.size.width}" × ${design.size.height}"`} />
        <SpecItem label="Finished Size" value={design.size.label} />
        <SpecItem label="Bleed" value={`${design.bleed}" all sides`} />
        <SpecItem label="Safe Zone" value={`${design.safeZone}" from trim`} />
        <SpecItem label="Color Mode" value={design.colorMode} />
        <SpecItem label="Resolution" value={`${design.resolution} DPI`} />
        <SpecItem label="Piece Type" value={design.pieceTypeLabel} />
        {design.foldType !== 'none' && (
          <SpecItem label="Fold" value={design.foldType} />
        )}
        {design.mailClass && (
          <SpecItem label="Mail Class" value={design.mailClass} />
        )}
        <SpecItem
          label="Primary Color"
          value={cmykToString(design.palette.primary)}
          swatch={design.palette.primary}
        />
      </div>

      {/* USPS Compliance */}
      {design.isMailable && (
        <div className="mt-4 pt-3 border-t border-base-300/30">
          <div className="flex items-center gap-2 mb-2">
            {compliance.valid ? (
              <>
                <Check size={14} className="text-green-400" />
                <span className="text-xs font-medium text-green-400">USPS Compliant</span>
              </>
            ) : (
              <>
                <AlertTriangle size={14} className="text-amber-400" />
                <span className="text-xs font-medium text-amber-400">USPS Issues Found</span>
              </>
            )}
          </div>
          {!compliance.valid && compliance.issues.length > 0 && (
            <ul className="space-y-1">
              {compliance.issues.map((issue, i) => (
                <li key={i} className="text-[11px] text-amber-300/80 pl-5 relative">
                  <span className="absolute left-1 top-0.5">•</span>
                  {issue}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function SpecItem({ label, value, swatch }) {
  return (
    <div>
      <p className="text-txt-muted text-[10px] uppercase tracking-wider mb-0.5">{label}</p>
      <div className="flex items-center gap-1.5">
        {swatch && (
          <span
            className="w-3 h-3 rounded-sm border border-base-300"
            style={{
              backgroundColor: `rgb(${255 * (1 - swatch.c / 100) * (1 - swatch.k / 100)}, ${255 * (1 - swatch.m / 100) * (1 - swatch.k / 100)}, ${255 * (1 - swatch.y / 100) * (1 - swatch.k / 100)})`,
            }}
          />
        )}
        <p className="text-txt">{value}</p>
      </div>
    </div>
  );
}
