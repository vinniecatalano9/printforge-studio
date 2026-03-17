import { useRef } from 'react';
import {
  Scissors, Eye, Shield, Mail, Undo2, Redo2, ImagePlus, Layers, Wand2,
} from 'lucide-react';
import { useProject } from '../context/ProjectContext';
import ExportDropdown from './ExportDropdown';

function ToggleBtn({ active, onClick, icon: Icon, label, shortLabel }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150
        ${active
          ? 'bg-accent/15 text-accent border border-accent/30'
          : 'bg-base-200 text-txt-secondary border border-transparent hover:bg-base-300 hover:text-txt'
        }`}
      title={label}
    >
      <Icon size={14} />
      <span className="hidden lg:inline">{shortLabel || label}</span>
    </button>
  );
}

function ViewBtn({ active, onClick, label }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150
        ${active
          ? 'bg-base-300 text-txt'
          : 'text-txt-muted hover:text-txt hover:bg-base-200'
        }`}
      title={label}
    >
      {label}
    </button>
  );
}

function IconBtn({ onClick, icon: Icon, label, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="p-1.5 rounded-lg text-txt-muted hover:text-txt hover:bg-base-200 disabled:opacity-25 disabled:hover:bg-transparent transition-all"
      title={label}
    >
      <Icon size={15} />
    </button>
  );
}

export default function Toolbar() {
  const { state, dispatch } = useProject();
  const design = state.chatState.design;
  const fileRef = useRef(null);

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      dispatch({ type: 'UPLOAD_IMAGE', dataUrl: reader.result, fileName: file.name, targetId: null });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="flex items-center justify-between px-4 py-2 border-b border-base-300/50 bg-base-50 gap-2 flex-wrap">
      {/* Left: toggle buttons */}
      <div className="flex items-center gap-2 flex-wrap">
        <ToggleBtn
          active={state.showCropMarks}
          onClick={() => dispatch({ type: 'TOGGLE_CROP_MARKS' })}
          icon={Scissors}
          label="Crop Marks"
          shortLabel="Crops"
        />
        <ToggleBtn
          active={state.showBleed}
          onClick={() => dispatch({ type: 'TOGGLE_BLEED' })}
          icon={Eye}
          label="Bleed Visible"
          shortLabel="Bleed"
        />
        <ToggleBtn
          active={state.showSafeZone}
          onClick={() => dispatch({ type: 'TOGGLE_SAFE_ZONE' })}
          icon={Shield}
          label="Safe Zone"
          shortLabel="Safe"
        />
        {design?.isMailable && (
          <ToggleBtn
            active={state.showUSPSZones}
            onClick={() => dispatch({ type: 'TOGGLE_USPS_ZONES' })}
            icon={Mail}
            label="USPS Zones"
            shortLabel="USPS"
          />
        )}

        {/* Separator */}
        <div className="w-px h-5 bg-base-300 mx-1 hidden lg:block" />

        {/* Undo / Redo */}
        <IconBtn
          onClick={() => dispatch({ type: 'UNDO' })}
          icon={Undo2}
          label="Undo (Cmd+Z)"
          disabled={state.undoStack.length === 0}
        />
        <IconBtn
          onClick={() => dispatch({ type: 'REDO' })}
          icon={Redo2}
          label="Redo (Cmd+Shift+Z)"
          disabled={state.redoStack.length === 0}
        />

        {/* Separator */}
        <div className="w-px h-5 bg-base-300 mx-1 hidden lg:block" />

        {/* Image upload */}
        <button
          onClick={() => fileRef.current?.click()}
          disabled={!design}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                     bg-base-200 text-txt-secondary border border-transparent hover:bg-base-300 hover:text-txt
                     disabled:opacity-30 transition-all duration-150"
          title="Upload image"
        >
          <ImagePlus size={14} />
          <span className="hidden lg:inline">Image</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handleImageUpload}
          className="hidden"
        />

        {/* Separator */}
        <div className="w-px h-5 bg-base-300 mx-1 hidden lg:block" />

        {/* Auto-layout cleanup */}
        <button
          onClick={() => dispatch({ type: 'AUTO_LAYOUT' })}
          disabled={!design}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                     bg-base-200 text-txt-secondary border border-transparent hover:bg-base-300 hover:text-txt
                     disabled:opacity-30 transition-all duration-150"
          title="Auto-layout: clean up positioning"
        >
          <Wand2 size={14} />
          <span className="hidden lg:inline">Cleanup</span>
        </button>

        {/* Separator */}
        <div className="w-px h-5 bg-base-300 mx-1 hidden lg:block" />

        {/* Layers toggle */}
        <ToggleBtn
          active={state.showLayers}
          onClick={() => dispatch({ type: 'TOGGLE_LAYERS' })}
          icon={Layers}
          label="Layers"
          shortLabel="Layers"
        />
      </div>

      {/* Center: View switcher */}
      <div className="flex items-center gap-1 bg-base-100 rounded-lg p-0.5 overflow-x-auto">
        <ViewBtn
          active={state.activeView === 'front'}
          onClick={() => dispatch({ type: 'SET_ACTIVE_VIEW', view: 'front' })}
          label={design?.foldType && design.foldType !== 'none' ? 'Panel 1' : 'Front'}
        />
        <ViewBtn
          active={state.activeView === 'back'}
          onClick={() => dispatch({ type: 'SET_ACTIVE_VIEW', view: 'back' })}
          label={design?.foldType && design.foldType !== 'none' ? 'Panel 2' : 'Back'}
        />
        <ViewBtn
          active={state.activeView === 'all'}
          onClick={() => dispatch({ type: 'SET_ACTIVE_VIEW', view: 'all' })}
          label="All"
        />
      </div>

      {/* Right: Export */}
      <ExportDropdown />
    </div>
  );
}
