import { useRef, useState, useEffect, useMemo, useCallback } from 'react';
import { useProject } from '../context/ProjectContext';
import { cmykToHex } from '../utils/color';
import { Move, ZoomIn, ZoomOut, Maximize2, Trash2, Copy } from 'lucide-react';

const CANVAS_PADDING = 60;
const PPI = 72;

function cmykBg(cmyk) {
  if (!cmyk) return 'transparent';
  return cmykToHex(cmyk.c, cmyk.m, cmyk.y, cmyk.k);
}

function CropMarks({ width, height, bleed, scale }) {
  const markLen = 18;
  const offset = bleed * scale;
  const totalW = (width + bleed * 2) * scale;
  const totalH = (height + bleed * 2) * scale;
  const marks = [];

  const corners = [
    { x: offset, y: offset },
    { x: totalW - offset, y: offset },
    { x: offset, y: totalH - offset },
    { x: totalW - offset, y: totalH - offset },
  ];

  corners.forEach((c, i) => {
    marks.push(
      <line
        key={`h1-${i}`}
        x1={i % 2 === 0 ? c.x - markLen - 4 : c.x + 4}
        y1={c.y}
        x2={i % 2 === 0 ? c.x - 4 : c.x + markLen + 4}
        y2={c.y}
        stroke="#000"
        strokeWidth="0.5"
      />
    );
    marks.push(
      <line
        key={`v1-${i}`}
        x1={c.x}
        y1={i < 2 ? c.y - markLen - 4 : c.y + 4}
        x2={c.x}
        y2={i < 2 ? c.y - 4 : c.y + markLen + 4}
        stroke="#000"
        strokeWidth="0.5"
      />
    );
  });

  return (
    <svg
      className="absolute inset-0 pointer-events-none overlay-fade"
      width={totalW}
      height={totalH}
    >
      {marks}
    </svg>
  );
}

function USPSZoneOverlay({ zone, scale, bleed }) {
  const offsetX = bleed * scale;
  const offsetY = bleed * scale;

  return (
    <div
      className="absolute usps-zone flex flex-col items-center justify-center overflow-hidden pointer-events-none overlay-fade"
      style={{
        left: offsetX + zone.x * scale,
        top: offsetY + zone.y * scale,
        width: zone.width * scale,
        height: zone.height * scale,
      }}
    >
      <span className="text-[8px] font-mono text-amber-400/70 leading-tight text-center px-1">
        {zone.label}
      </span>
    </div>
  );
}

const HANDLE_SIZE = 8;
const HANDLE_POSITIONS = [
  { key: 'nw', cursor: 'nwse-resize', style: { top: -HANDLE_SIZE / 2, left: -HANDLE_SIZE / 2 } },
  { key: 'n',  cursor: 'ns-resize',   style: { top: -HANDLE_SIZE / 2, left: '50%', marginLeft: -HANDLE_SIZE / 2 } },
  { key: 'ne', cursor: 'nesw-resize', style: { top: -HANDLE_SIZE / 2, right: -HANDLE_SIZE / 2 } },
  { key: 'e',  cursor: 'ew-resize',   style: { top: '50%', right: -HANDLE_SIZE / 2, marginTop: -HANDLE_SIZE / 2 } },
  { key: 'se', cursor: 'nwse-resize', style: { bottom: -HANDLE_SIZE / 2, right: -HANDLE_SIZE / 2 } },
  { key: 's',  cursor: 'ns-resize',   style: { bottom: -HANDLE_SIZE / 2, left: '50%', marginLeft: -HANDLE_SIZE / 2 } },
  { key: 'sw', cursor: 'nesw-resize', style: { bottom: -HANDLE_SIZE / 2, left: -HANDLE_SIZE / 2 } },
  { key: 'w',  cursor: 'ew-resize',   style: { top: '50%', left: -HANDLE_SIZE / 2, marginTop: -HANDLE_SIZE / 2 } },
];

function ResizeHandles({ onResizeStart }) {
  return HANDLE_POSITIONS.map(h => (
    <div
      key={h.key}
      data-handle={h.key}
      className="absolute bg-cyan-400 border border-cyan-600 rounded-sm"
      style={{ width: HANDLE_SIZE, height: HANDLE_SIZE, cursor: h.cursor, zIndex: 60, ...h.style }}
      onMouseDown={(e) => { e.stopPropagation(); onResizeStart(e, h.key); }}
    />
  ));
}

function DraggableElement({ element, scale, selected, onSelect, onDragEnd, onResizeEnd, onUpdateElement }) {
  const x = element.x * scale;
  const y = element.y * scale;
  const w = element.width * scale;
  const h = element.height * scale;
  const style = element.style || {};
  const bg = style.backgroundColor ? cmykBg(style.backgroundColor) : 'transparent';
  const color = style.color ? cmykBg(style.color) : '#1a1a2e';
  const fontSize = (style.fontSize || 12) * (scale / PPI);
  const borderRadius = (style.borderRadius || 0) * (scale / PPI);

  const [dragging, setDragging] = useState(false);
  const [resizing, setResizing] = useState(false);
  const dragStart = useRef({ mx: 0, my: 0, ex: 0, ey: 0 });
  const resizeStart = useRef({ mx: 0, my: 0, ex: 0, ey: 0, ew: 0, eh: 0, handle: '' });
  const [offset, setOffset] = useState({ dx: 0, dy: 0 });
  const [sizeOffset, setSizeOffset] = useState({ dx: 0, dy: 0, dw: 0, dh: 0 });
  const elRef = useRef(null);
  const editRef = useRef(null);
  const [editing, setEditing] = useState(false);

  const handleDoubleClick = useCallback((e) => {
    if (element.locked) return;
    if (element.type !== 'text' && element.type !== 'button') return;
    e.stopPropagation();
    setEditing(true);
  }, [element.locked, element.type]);

  const commitEdit = useCallback(() => {
    if (!editRef.current) return;
    const newContent = editRef.current.innerText.trim();
    if (newContent && newContent !== element.content) {
      onUpdateElement(element.id, { content: newContent });
    }
    setEditing(false);
  }, [element.id, element.content, onUpdateElement]);

  useEffect(() => {
    if (editing && editRef.current) {
      editRef.current.focus();
      // Select all text
      const range = document.createRange();
      range.selectNodeContents(editRef.current);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }, [editing]);

  // Cancel editing when deselected
  useEffect(() => {
    if (selected !== element.id && editing) setEditing(false);
  }, [selected, element.id, editing]);

  useEffect(() => {
    if (!dragging) setOffset({ dx: 0, dy: 0 });
  }, [dragging]);

  useEffect(() => {
    if (!resizing) setSizeOffset({ dx: 0, dy: 0, dw: 0, dh: 0 });
  }, [resizing]);

  const handleMouseDown = useCallback((e) => {
    if (element.locked) return;
    e.stopPropagation();
    onSelect(element.id);
    dragStart.current = { mx: e.clientX, my: e.clientY, ex: element.x, ey: element.y };
    setDragging(true);
  }, [element.id, element.locked, element.x, element.y, onSelect]);

  const handleResizeMouseDown = useCallback((e, handle) => {
    if (element.locked) return;
    onSelect(element.id);
    resizeStart.current = {
      mx: e.clientX, my: e.clientY,
      ex: element.x, ey: element.y,
      ew: element.width, eh: element.height,
      handle,
    };
    setResizing(true);
  }, [element.id, element.locked, element.x, element.y, element.width, element.height, onSelect]);

  // Drag interaction
  useEffect(() => {
    if (!dragging) return;
    const handleMove = (e) => {
      const dx = e.clientX - dragStart.current.mx;
      const dy = e.clientY - dragStart.current.my;
      setOffset({ dx, dy });
    };
    const handleUp = (e) => {
      setDragging(false);
      const dx = e.clientX - dragStart.current.mx;
      const dy = e.clientY - dragStart.current.my;
      const newX = dragStart.current.ex + dx / scale;
      const newY = dragStart.current.ey + dy / scale;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        onDragEnd(element.id, newX, newY);
      }
    };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [dragging, scale, element.id, onDragEnd]);

  // Resize interaction
  useEffect(() => {
    if (!resizing) return;
    const handleMove = (e) => {
      const pxDx = e.clientX - resizeStart.current.mx;
      const pxDy = e.clientY - resizeStart.current.my;
      const dx = pxDx / scale;
      const dy = pxDy / scale;
      const h = resizeStart.current.handle;
      let offX = 0, offY = 0, offW = 0, offH = 0;
      if (h.includes('e')) offW = dx;
      if (h.includes('w')) { offX = dx; offW = -dx; }
      if (h.includes('s')) offH = dy;
      if (h.includes('n')) { offY = dy; offH = -dy; }
      // Enforce minimum size
      const newW = resizeStart.current.ew + offW;
      const newH = resizeStart.current.eh + offH;
      if (newW < 0.5) { offW = 0.5 - resizeStart.current.ew; if (h.includes('w')) offX = resizeStart.current.ew - 0.5; }
      if (newH < 0.25) { offH = 0.25 - resizeStart.current.eh; if (h.includes('n')) offY = resizeStart.current.eh - 0.25; }
      setSizeOffset({ dx: offX * scale, dy: offY * scale, dw: offW * scale, dh: offH * scale });
    };
    const handleUp = (e) => {
      setResizing(false);
      const pxDx = e.clientX - resizeStart.current.mx;
      const pxDy = e.clientY - resizeStart.current.my;
      const dx = pxDx / scale;
      const dy = pxDy / scale;
      const hl = resizeStart.current.handle;
      let offX = 0, offY = 0, offW = 0, offH = 0;
      if (hl.includes('e')) offW = dx;
      if (hl.includes('w')) { offX = dx; offW = -dx; }
      if (hl.includes('s')) offH = dy;
      if (hl.includes('n')) { offY = dy; offH = -dy; }
      const finalW = Math.max(0.5, resizeStart.current.ew + offW);
      const finalH = Math.max(0.25, resizeStart.current.eh + offH);
      const finalX = Math.max(0, resizeStart.current.ex + (hl.includes('w') ? resizeStart.current.ew - finalW : 0));
      const finalY = Math.max(0, resizeStart.current.ey + (hl.includes('n') ? resizeStart.current.eh - finalH : 0));
      if (Math.abs(pxDx) > 2 || Math.abs(pxDy) > 2) {
        onResizeEnd(element.id, finalX, finalY, finalW, finalH);
      }
    };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [resizing, scale, element.id, onResizeEnd]);

  const isInteractive = !element.locked && element.type !== 'shape';
  const isSelected = selected === element.id;

  const posLeft = x + offset.dx + sizeOffset.dx;
  const posTop = y + offset.dy + sizeOffset.dy;
  const renderW = w + sizeOffset.dw;
  const renderH = h + sizeOffset.dh;

  const baseStyle = {
    left: posLeft,
    top: posTop,
    width: renderW,
    height: renderH,
    cursor: element.locked ? 'default' : (dragging ? 'grabbing' : resizing ? 'default' : 'grab'),
    zIndex: dragging || resizing ? 50 : isSelected ? 10 : 1,
    userSelect: 'none',
  };

  const selectionRing = isSelected && !element.locked
    ? 'ring-1 ring-cyan-400/60 ring-offset-1 ring-offset-transparent'
    : '';

  const hoverClass = isInteractive ? 'hover:ring-1 hover:ring-white/20' : '';

  const showHandles = isSelected && !element.locked;

  const label = isSelected && !element.locked ? (
    <div className="absolute -top-5 left-0 flex items-center gap-1 bg-base-200/90 backdrop-blur-sm rounded px-1.5 py-0.5 whitespace-nowrap z-50">
      <Move size={10} className="text-cyan-400" />
      <span className="text-[9px] text-cyan-400 font-mono">{element.label}</span>
    </div>
  ) : null;

  if (element.type === 'shape') {
    return (
      <div
        ref={elRef}
        className={`absolute ${isSelected ? 'ring-1 ring-cyan-400/60' : ''}`}
        style={{ ...baseStyle, backgroundColor: bg, borderRadius, cursor: element.locked ? 'default' : 'grab', zIndex: 0 }}
        onMouseDown={(e) => { if (!element.locked) { e.stopPropagation(); onSelect(element.id); } }}
      >
        {showHandles && <ResizeHandles onResizeStart={handleResizeMouseDown} />}
      </div>
    );
  }

  if (element.type === 'image-placeholder') {
    return (
      <div
        ref={elRef}
        className={`absolute flex items-center justify-center border border-dashed transition-shadow ${selectionRing} ${hoverClass}`}
        style={{ ...baseStyle, backgroundColor: bg, borderColor: 'rgba(100,100,120,0.3)', borderRadius }}
        onMouseDown={handleMouseDown}
      >
        <span className="text-xs text-gray-400 font-mono select-none pointer-events-none">{element.content}</span>
        {label}
        {showHandles && <ResizeHandles onResizeStart={handleResizeMouseDown} />}
      </div>
    );
  }

  if (element.type === 'button') {
    return (
      <div
        ref={elRef}
        className={`absolute flex items-center justify-center transition-shadow ${selectionRing} ${hoverClass}`}
        style={{
          ...baseStyle, backgroundColor: bg, color,
          fontSize: Math.max(fontSize, 8), fontWeight: style.fontWeight || '400',
          fontFamily: style.fontFamily || 'inherit',
          borderRadius: borderRadius || 4, textAlign: style.textAlign || 'center',
        }}
        onMouseDown={handleMouseDown}
        onDoubleClick={handleDoubleClick}
      >
        {editing ? (
          <div
            ref={editRef}
            contentEditable
            suppressContentEditableWarning
            className="outline-none"
            style={{ cursor: 'text', userSelect: 'text' }}
            onBlur={commitEdit}
            onKeyDown={(e) => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); commitEdit(); } }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {element.content}
          </div>
        ) : (
          <span className="pointer-events-none">{element.content}</span>
        )}
        {!editing && label}
        {!editing && showHandles && <ResizeHandles onResizeStart={handleResizeMouseDown} />}
      </div>
    );
  }

  if (element.type === 'uploaded-image') {
    return (
      <div
        ref={elRef}
        className={`absolute overflow-hidden transition-shadow ${selectionRing} ${hoverClass}`}
        style={{ ...baseStyle, borderRadius }}
        onMouseDown={handleMouseDown}
      >
        <img
          src={element.content}
          alt={element.originalName || 'Uploaded'}
          className="w-full h-full object-cover pointer-events-none"
          draggable={false}
        />
        {label}
        {showHandles && <ResizeHandles onResizeStart={handleResizeMouseDown} />}
      </div>
    );
  }

  if (element.type === 'usps-zone') {
    return (
      <div
        ref={elRef}
        className="absolute flex items-start justify-start p-1 overflow-hidden"
        style={{
          ...baseStyle, color,
          fontSize: Math.max(fontSize, 6), fontWeight: style.fontWeight || '400',
          textAlign: style.textAlign || 'left', whiteSpace: 'pre-wrap', lineHeight: 1.3,
          fontFamily: style.fontFamily || 'inherit',
          borderTop: element.zoneType === 'imb-barcode' ? '1px dashed rgba(100,100,120,0.2)' : 'none',
          cursor: 'default',
        }}
      >
        {element.content}
      </div>
    );
  }

  // Text element
  return (
    <div
      ref={elRef}
      className={`absolute whitespace-pre-wrap transition-shadow ${selectionRing} ${hoverClass}`}
      style={{
        ...baseStyle, color,
        fontSize: Math.max(fontSize, 6), fontWeight: style.fontWeight || '400',
        fontFamily: style.fontFamily || 'inherit',
        fontStyle: style.fontStyle || 'normal',
        textAlign: style.textAlign || 'left', lineHeight: 1.35, overflow: 'hidden',
      }}
      onMouseDown={handleMouseDown}
      onDoubleClick={handleDoubleClick}
    >
      {editing ? (
        <div
          ref={editRef}
          contentEditable
          suppressContentEditableWarning
          className="outline-none w-full h-full"
          style={{ cursor: 'text', userSelect: 'text' }}
          onBlur={commitEdit}
          onKeyDown={(e) => { if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey)) { e.preventDefault(); commitEdit(); } }}
          onMouseDown={(e) => e.stopPropagation()}
        >
          {element.content}
        </div>
      ) : (
        <span className="pointer-events-none">{element.content}</span>
      )}
      {!editing && label}
      {!editing && showHandles && <ResizeHandles onResizeStart={handleResizeMouseDown} />}
    </div>
  );
}

function EmptyCanvas() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center px-8">
      <div className="w-16 h-16 rounded-2xl bg-base-200 flex items-center justify-center mb-4">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-txt-muted">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <line x1="9" y1="3" x2="9" y2="21" />
          <line x1="15" y1="3" x2="15" y2="21" />
          <line x1="3" y1="9" x2="21" y2="9" />
          <line x1="3" y1="15" x2="21" y2="15" />
        </svg>
      </div>
      <h3 className="font-heading font-semibold text-txt text-lg mb-2">No Design Yet</h3>
      <p className="text-sm text-txt-secondary max-w-xs">
        Describe your mail piece in the chat — piece type, size, and purpose — and a first draft will appear here.
      </p>
    </div>
  );
}

export default function DesignCanvas() {
  const { state, dispatch } = useProject();
  const containerRef = useRef(null);
  const [containerSize, setContainerSize] = useState({ w: 800, h: 600 });
  const selectedElement = state.selectedElement;
  const setSelectedElement = useCallback((id) => dispatch({ type: 'SELECT_ELEMENT', id }), [dispatch]);
  const design = state.chatState.design;

  // Resolve active panel name — for fold types the keys aren't just front/back
  const panelKeys = design ? Object.keys(design.panels) : [];
  const activePanel = useMemo(() => {
    if (!design) return 'front';
    if (state.activeView === 'all') return panelKeys[0];
    if (state.activeView === 'back') {
      // Return second panel key, or last
      return panelKeys.length > 1 ? panelKeys[1] : panelKeys[0];
    }
    return panelKeys[0]; // front
  }, [design, state.activeView, panelKeys]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      setContainerSize({ w: width, h: height });
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const handleCanvasClick = useCallback(() => dispatch({ type: 'DESELECT_ELEMENT' }), [dispatch]);

  const handleDragEnd = useCallback((elementId, newX, newY) => {
    dispatch({ type: 'MOVE_ELEMENT', elementId, x: newX, y: newY, panelKey: activePanel });
  }, [dispatch, activePanel]);

  const handleResizeEnd = useCallback((elementId, newX, newY, newW, newH) => {
    dispatch({ type: 'RESIZE_ELEMENT', elementId, x: newX, y: newY, width: newW, height: newH, panelKey: activePanel });
  }, [dispatch, activePanel]);

  const handleUpdateElement = useCallback((elementId, updates) => {
    dispatch({ type: 'UPDATE_ELEMENT', elementId, panelKey: activePanel, ...updates });
  }, [dispatch, activePanel]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e) => {
      // Don't capture when typing in inputs/textareas/contenteditable
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;

      const meta = e.metaKey || e.ctrlKey;

      // Undo: Cmd+Z
      if (meta && !e.shiftKey && e.key === 'z') {
        e.preventDefault();
        dispatch({ type: 'UNDO' });
        return;
      }
      // Redo: Cmd+Shift+Z
      if (meta && e.shiftKey && e.key === 'z') {
        e.preventDefault();
        dispatch({ type: 'REDO' });
        return;
      }

      if (!selectedElement) return;

      // Delete: Backspace or Delete
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        dispatch({ type: 'DELETE_ELEMENT', elementId: selectedElement });
        return;
      }
      // Duplicate: Cmd+D
      if (meta && e.key === 'd') {
        e.preventDefault();
        dispatch({ type: 'DUPLICATE_ELEMENT', elementId: selectedElement });
        return;
      }
      // Arrow nudge (0.05" per press, 0.25" with shift)
      const step = e.shiftKey ? 0.25 : 0.05;
      if (e.key === 'ArrowLeft') { e.preventDefault(); dispatch({ type: 'NUDGE_ELEMENT', elementId: selectedElement, dx: -step, dy: 0 }); }
      if (e.key === 'ArrowRight') { e.preventDefault(); dispatch({ type: 'NUDGE_ELEMENT', elementId: selectedElement, dx: step, dy: 0 }); }
      if (e.key === 'ArrowUp') { e.preventDefault(); dispatch({ type: 'NUDGE_ELEMENT', elementId: selectedElement, dx: 0, dy: -step }); }
      if (e.key === 'ArrowDown') { e.preventDefault(); dispatch({ type: 'NUDGE_ELEMENT', elementId: selectedElement, dx: 0, dy: step }); }

      // Escape: deselect
      if (e.key === 'Escape') { dispatch({ type: 'DESELECT_ELEMENT' }); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [dispatch, selectedElement]);

  const renderData = useMemo(() => {
    if (!design) return null;
    // Use panelSize for fold types, full size otherwise
    const ps = design.panelSize || design.size;
    const width = ps.width;
    const height = ps.height;
    const bleed = design.bleed;
    const totalW = width + bleed * 2;
    const totalH = height + bleed * 2;

    const zoom = state.zoom || 1;
    const scaleX = (containerSize.w - CANVAS_PADDING * 2) / totalW;
    const scaleY = (containerSize.h - CANVAS_PADDING * 2) / totalH;
    const scale = Math.min(scaleX, scaleY, PPI * 1.8) * zoom;

    const renderedW = totalW * scale;
    const renderedH = totalH * scale;
    const bleedPx = bleed * scale;
    const safeZonePx = design.safeZone * scale;

    return { totalW, totalH, scale, renderedW, renderedH, bleedPx, safeZonePx, width, height, bleed };
  }, [design, containerSize, state.zoom]);

  // Compute a smaller renderData for "All" view so panels fit side-by-side
  const allRenderData = useMemo(() => {
    if (!design || !renderData) return null;
    const panelCount = Object.keys(design.panels).length;
    const ps = design.panelSize || design.size;
    const width = ps.width;
    const height = ps.height;
    const bleed = design.bleed;
    const totalW = width + bleed * 2;
    const totalH = height + bleed * 2;

    // Fit all panels side-by-side with gaps
    const gap = 24;
    const availW = containerSize.w - CANVAS_PADDING * 2;
    const availH = containerSize.h - CANVAS_PADDING * 2 - 20; // room for labels
    const maxPanelW = (availW - gap * (panelCount - 1)) / panelCount;
    const scaleX = maxPanelW / totalW;
    const scaleY = availH / totalH;
    const scale = Math.min(scaleX, scaleY, PPI * 1.2);

    const renderedW = totalW * scale;
    const renderedH = totalH * scale;
    const bleedPx = bleed * scale;
    const safeZonePx = design.safeZone * scale;

    return { totalW, totalH, scale, renderedW, renderedH, bleedPx, safeZonePx, width, height, bleed };
  }, [design, containerSize, renderData]);

  if (!design) {
    return (
      <div ref={containerRef} className="flex-1 workspace-grid">
        <EmptyCanvas />
      </div>
    );
  }

  const panel = design.panels[activePanel];
  const showAllPanels = state.activeView === 'all';

  return (
    <div
      ref={containerRef}
      data-design-workspace
      className="flex-1 workspace-grid overflow-auto custom-scroll flex items-center justify-center relative"
      onClick={handleCanvasClick}
    >
      {showAllPanels ? (
        <div className="flex gap-6 p-8 items-start justify-center">
          {Object.entries(design.panels).map(([panelKey, panelData]) => (
            <PanelView
              key={panelKey}
              panelKey={panelKey}
              panelData={panelData}
              design={design}
              renderData={allRenderData}
              state={state}
              selectedElement={selectedElement}
              onSelect={setSelectedElement}
              onDragEnd={handleDragEnd}
              onResizeEnd={handleResizeEnd}
              onUpdateElement={handleUpdateElement}
              small
            />
          ))}
        </div>
      ) : (
        <PanelView
          panelKey={activePanel}
          panelData={panel}
          design={design}
          renderData={renderData}
          state={state}
          selectedElement={selectedElement}
          onSelect={setSelectedElement}
          onDragEnd={handleDragEnd}
          onResizeEnd={handleResizeEnd}
          onUpdateElement={handleUpdateElement}
        />
      )}

      {/* Zoom controls */}
      <div className="absolute bottom-3 right-3 flex items-center gap-1 bg-base-100/90 backdrop-blur-sm border border-base-300/50 rounded-lg px-1.5 py-1 z-40">
        <button
          onClick={(e) => { e.stopPropagation(); dispatch({ type: 'SET_ZOOM', zoom: Math.max(0.25, (state.zoom || 1) - 0.25) }); }}
          className="p-1 rounded hover:bg-base-200 text-txt-muted hover:text-txt transition-colors"
          title="Zoom out"
        >
          <ZoomOut size={14} />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); dispatch({ type: 'SET_ZOOM', zoom: 1 }); }}
          className="px-1.5 py-0.5 text-[10px] font-mono text-txt-muted hover:text-txt rounded hover:bg-base-200 transition-colors min-w-[40px] text-center"
          title="Reset zoom"
        >
          {Math.round((state.zoom || 1) * 100)}%
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); dispatch({ type: 'SET_ZOOM', zoom: Math.min(3, (state.zoom || 1) + 0.25) }); }}
          className="p-1 rounded hover:bg-base-200 text-txt-muted hover:text-txt transition-colors"
          title="Zoom in"
        >
          <ZoomIn size={14} />
        </button>
      </div>

      {/* Selection actions */}
      {selectedElement && (
        <div className="absolute bottom-3 left-3 flex items-center gap-1 bg-base-100/90 backdrop-blur-sm border border-base-300/50 rounded-lg px-1.5 py-1 z-40">
          <button
            onClick={(e) => { e.stopPropagation(); dispatch({ type: 'DUPLICATE_ELEMENT', elementId: selectedElement }); }}
            className="p-1 rounded hover:bg-base-200 text-txt-muted hover:text-txt transition-colors"
            title="Duplicate (Cmd+D)"
          >
            <Copy size={14} />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); dispatch({ type: 'DELETE_ELEMENT', elementId: selectedElement }); }}
            className="p-1 rounded hover:bg-red-500/10 text-txt-muted hover:text-red-400 transition-colors"
            title="Delete (Backspace)"
          >
            <Trash2 size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

function PanelView({ panelKey, panelData, design, renderData, state, selectedElement, onSelect, onDragEnd, onResizeEnd, onUpdateElement, small }) {
  const { scale, renderedW, renderedH, bleedPx, safeZonePx, width, height, bleed } = renderData;
  const bg = cmykBg(panelData.backgroundColor);

  return (
    <div className="flex flex-col items-center gap-2 flex-shrink-0">
      {small && (
        <span className="text-[10px] font-mono text-txt-muted uppercase tracking-wider">
          {panelKey}
        </span>
      )}
      <div
        data-panel={panelKey}
        className="relative shadow-2xl"
        style={{
          width: renderedW,
          height: renderedH,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Bleed area */}
        <div
          className="absolute inset-0 overlay-fade"
          style={{ backgroundColor: bg || '#ffffff', opacity: state.showBleed ? 0.5 : 0 }}
        />

        {/* Trim area */}
        <div
          data-trim
          className="absolute overflow-hidden"
          style={{
            left: bleedPx, top: bleedPx,
            width: width * scale, height: height * scale,
            backgroundColor: bg || '#ffffff',
          }}
        >
          {panelData.elements.map(el => (
            <DraggableElement
              key={el.id}
              element={el}
              scale={scale}
              selected={selectedElement}
              onSelect={onSelect}
              onDragEnd={onDragEnd}
              onResizeEnd={onResizeEnd}
              onUpdateElement={onUpdateElement}
            />
          ))}
        </div>

        {/* Trim edge */}
        <div
          className="absolute trim-line pointer-events-none"
          style={{ left: bleedPx - 0.5, top: bleedPx - 0.5, width: width * scale + 1, height: height * scale + 1 }}
        />

        {/* Safe zone */}
        <div
          className={`absolute safe-zone-line pointer-events-none overlay-fade ${state.showSafeZone ? 'opacity-100' : 'opacity-0'}`}
          style={{
            left: bleedPx + safeZonePx, top: bleedPx + safeZonePx,
            width: width * scale - safeZonePx * 2, height: height * scale - safeZonePx * 2,
          }}
        />

        {/* Bleed outline */}
        {state.showBleed && (
          <div className="absolute border border-red-500/30 pointer-events-none overlay-fade" style={{ inset: 0 }} />
        )}

        {/* USPS zones */}
        {state.showUSPSZones && design.isMailable && design.compliance.zones && panelKey === 'back' && (
          <>
            {Object.values(design.compliance.zones).map(zone => (
              <USPSZoneOverlay key={zone.label} zone={zone} scale={scale} bleed={bleed} />
            ))}
          </>
        )}

        {/* Crop marks */}
        {state.showCropMarks && (
          <CropMarks width={width} height={height} bleed={bleed} scale={scale} />
        )}
      </div>
    </div>
  );
}
