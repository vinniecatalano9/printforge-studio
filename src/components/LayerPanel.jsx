import {
  Type, Image, Square, MousePointer2, Mail, Lock,
  ChevronUp, ChevronDown, ChevronsUp, ChevronsDown,
} from 'lucide-react';
import { useProject } from '../context/ProjectContext';

const TYPE_ICONS = {
  shape: Square,
  text: Type,
  button: MousePointer2,
  'image-placeholder': Image,
  'uploaded-image': Image,
  'usps-zone': Mail,
};

function LayerRow({ el, index, total, isSelected, panelKey, dispatch }) {
  const Icon = TYPE_ICONS[el.type] || Type;

  const moveToIndex = (targetIndex) => {
    dispatch({ type: 'REORDER_ELEMENT', panelKey, elementId: el.id, targetIndex });
  };

  return (
    <div
      className={`flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer text-xs transition-colors
        ${isSelected
          ? 'bg-accent/15 text-accent'
          : 'text-txt-secondary hover:bg-base-200 hover:text-txt'
        }`}
      onClick={() => dispatch({ type: 'SELECT_ELEMENT', id: el.id })}
    >
      <Icon size={12} className="flex-shrink-0 opacity-60" />
      <span className="flex-1 truncate font-mono text-[10px]">{el.label || el.type}</span>
      {el.locked && <Lock size={10} className="opacity-40 flex-shrink-0" />}
      <div className="flex items-center gap-0.5 flex-shrink-0">
        <button
          onClick={(e) => { e.stopPropagation(); moveToIndex(total - 1); }}
          disabled={index === total - 1}
          className="p-0.5 rounded hover:bg-base-300 disabled:opacity-20"
          title="Bring to front"
        >
          <ChevronsUp size={10} />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); moveToIndex(Math.min(total - 1, index + 1)); }}
          disabled={index === total - 1}
          className="p-0.5 rounded hover:bg-base-300 disabled:opacity-20"
          title="Move up"
        >
          <ChevronUp size={10} />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); moveToIndex(Math.max(0, index - 1)); }}
          disabled={index === 0}
          className="p-0.5 rounded hover:bg-base-300 disabled:opacity-20"
          title="Move down"
        >
          <ChevronDown size={10} />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); moveToIndex(0); }}
          disabled={index === 0}
          className="p-0.5 rounded hover:bg-base-300 disabled:opacity-20"
          title="Send to back"
        >
          <ChevronsDown size={10} />
        </button>
      </div>
    </div>
  );
}

export default function LayerPanel() {
  const { state, dispatch } = useProject();
  const design = state.chatState.design;
  if (!design) return null;

  const panelKeys = Object.keys(design.panels);
  let activePanelKey;
  if (state.activeView === 'back') {
    activePanelKey = panelKeys.length > 1 ? panelKeys[1] : panelKeys[0];
  } else {
    activePanelKey = panelKeys[0];
  }
  if (state.activeView === 'all') activePanelKey = panelKeys[0];

  const panel = design.panels[activePanelKey];
  if (!panel) return null;

  const elements = panel.elements;

  return (
    <div className="w-52 bg-base-50 border-l border-base-300/50 flex flex-col overflow-hidden">
      <div className="px-3 py-2 border-b border-base-300/50">
        <h3 className="text-xs font-heading font-semibold text-txt uppercase tracking-wider">Layers</h3>
        <span className="text-[10px] text-txt-muted font-mono">{activePanelKey}</span>
      </div>
      <div className="flex-1 overflow-y-auto custom-scroll p-1.5 flex flex-col gap-0.5">
        {[...elements].reverse().map((el, revIdx) => {
          const realIdx = elements.length - 1 - revIdx;
          return (
            <LayerRow
              key={el.id}
              el={el}
              index={realIdx}
              total={elements.length}
              isSelected={state.selectedElement === el.id}
              panelKey={activePanelKey}
              dispatch={dispatch}
            />
          );
        })}
      </div>
    </div>
  );
}
