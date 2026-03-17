import { ChevronUp, Check, AlertTriangle } from 'lucide-react';
import { useProject } from '../context/ProjectContext';

export default function SpecsBar() {
  const { state, dispatch } = useProject();
  const design = state.chatState.design;

  if (!design) return null;

  const compliance = design.compliance;
  const isValid = !design.isMailable || compliance.valid;

  return (
    <button
      onClick={() => dispatch({ type: 'TOGGLE_SPECS' })}
      className="flex items-center gap-4 px-4 py-2 bg-base-100 border-t border-base-300/50
                 hover:bg-base-200 transition-colors w-full text-left"
    >
      <div className="flex items-center gap-4 flex-1 overflow-x-auto font-mono text-[11px] text-txt-secondary whitespace-nowrap">
        <span>
          <span className="text-txt-muted">Flat</span>{' '}
          <span className="text-txt">{design.size.width}"×{design.size.height}"</span>
        </span>
        <span className="text-base-300">|</span>
        <span>
          <span className="text-txt-muted">Finished</span>{' '}
          <span className="text-txt">{design.size.label}</span>
        </span>
        <span className="text-base-300">|</span>
        <span>
          <span className="text-txt-muted">Bleed</span>{' '}
          <span className="text-txt">{design.bleed}"</span>
        </span>
        <span className="text-base-300">|</span>
        <span className="text-txt">{design.colorMode}</span>
        {design.mailClass && (
          <>
            <span className="text-base-300">|</span>
            <span className="text-txt">{design.mailClass}</span>
          </>
        )}
        <span className="text-base-300">|</span>
        {design.isMailable && (
          <span className="flex items-center gap-1">
            <span className="text-txt-muted">USPS:</span>
            {isValid ? (
              <Check size={12} className="text-green-400" />
            ) : (
              <AlertTriangle size={12} className="text-amber-400" />
            )}
          </span>
        )}
      </div>

      <ChevronUp
        size={14}
        className={`text-txt-muted transition-transform flex-shrink-0 ${state.specsExpanded ? '' : 'rotate-180'}`}
      />
    </button>
  );
}
