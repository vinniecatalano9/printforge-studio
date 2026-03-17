import { createContext, useContext, useReducer, useCallback, useEffect } from 'react';
import { nanoid } from 'nanoid';
import { createChatState, processMessage } from '../utils/chatEngine';

const ProjectContext = createContext(null);

const STORAGE_KEY = 'printforge_projects';
const MAX_UNDO = 30;

function loadProjects() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveProjects(projects) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(projects)); } catch {}
}

function createInitialState() {
  const projects = loadProjects();
  return {
    projects,
    activeProjectId: null,
    chatState: createChatState(),
    showCropMarks: false,
    showBleed: true,
    showSafeZone: true,
    showUSPSZones: true,
    activeView: 'front',
    specsExpanded: false,
    sidebarCollapsed: true,
    showLayers: false,
    selectedElement: null,
    zoom: 1,
    isTyping: false,
    undoStack: [],
    redoStack: [],
  };
}

function pushUndo(state, design) {
  if (!design) return { undoStack: state.undoStack, redoStack: state.redoStack };
  const snapshot = JSON.stringify(design);
  const undoStack = [...state.undoStack, snapshot].slice(-MAX_UNDO);
  return { undoStack, redoStack: [] };
}

function reducer(state, action) {
  switch (action.type) {
    case 'NEW_PROJECT': {
      const project = {
        id: nanoid(),
        name: action.name || 'Untitled Project',
        pieceType: null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        chatState: null,
      };
      const chatState = createChatState();
      return {
        ...state,
        projects: [project, ...state.projects],
        activeProjectId: project.id,
        chatState,
        activeView: 'front',
        undoStack: [],
        redoStack: [],
      };
    }

    case 'SELECT_PROJECT': {
      const project = state.projects.find(p => p.id === action.id);
      if (!project) return state;
      // Save current project's chatState before switching
      const projects = state.projects.map(p =>
        p.id === state.activeProjectId
          ? { ...p, chatState: state.chatState, updatedAt: Date.now() }
          : p
      );
      const targetProject = projects.find(p => p.id === action.id);
      return {
        ...state,
        projects,
        activeProjectId: action.id,
        chatState: targetProject.chatState || createChatState(),
        activeView: 'front',
        undoStack: [],
        redoStack: [],
      };
    }

    case 'DELETE_PROJECT': {
      const projects = state.projects.filter(p => p.id !== action.id);
      const wasActive = state.activeProjectId === action.id;
      return {
        ...state,
        projects,
        activeProjectId: wasActive ? null : state.activeProjectId,
        chatState: wasActive ? createChatState() : state.chatState,
        undoStack: wasActive ? [] : state.undoStack,
        redoStack: wasActive ? [] : state.redoStack,
      };
    }

    case 'SEND_MESSAGE':
      return { ...state, isTyping: true };

    case 'PROCESS_MESSAGE': {
      const stacks = pushUndo(state, state.chatState.design);
      const newChatState = processMessage(state.chatState, action.message);
      const projects = state.projects.map(p =>
        p.id === state.activeProjectId
          ? {
            ...p,
            chatState: newChatState,
            pieceType: newChatState.design?.pieceTypeLabel || p.pieceType,
            name: newChatState.design
              ? `${newChatState.design.size.label} ${newChatState.design.pieceTypeLabel}`
              : p.name,
            updatedAt: Date.now(),
          }
          : p
      );
      const activeView = newChatState.design?.activePanel === 'back' ? 'back' : state.activeView;
      return { ...state, chatState: newChatState, projects, isTyping: false, activeView, ...stacks };
    }

    case 'MOVE_ELEMENT': {
      if (!state.chatState.design) return state;
      const stacks = pushUndo(state, state.chatState.design);
      const newDesign = JSON.parse(JSON.stringify(state.chatState.design));
      const panelKey = action.panelKey || (state.activeView === 'back' ? 'back' : 'front');
      const panel = newDesign.panels[panelKey];
      const el = panel?.elements.find(e => e.id === action.elementId);
      if (el && !el.locked) {
        el.x = Math.max(0, action.x);
        el.y = Math.max(0, action.y);
      }
      const newChatState = { ...state.chatState, design: newDesign };
      const projects = state.projects.map(p =>
        p.id === state.activeProjectId ? { ...p, chatState: newChatState, updatedAt: Date.now() } : p
      );
      return { ...state, chatState: newChatState, projects, ...stacks };
    }

    case 'RESIZE_ELEMENT': {
      if (!state.chatState.design) return state;
      const stacks = pushUndo(state, state.chatState.design);
      const newDesign = JSON.parse(JSON.stringify(state.chatState.design));
      const panelKey = action.panelKey || (state.activeView === 'back' ? 'back' : 'front');
      const panel = newDesign.panels[panelKey];
      const el = panel?.elements.find(e => e.id === action.elementId);
      if (el && !el.locked) {
        el.x = Math.max(0, action.x);
        el.y = Math.max(0, action.y);
        el.width = Math.max(0.5, action.width);
        el.height = Math.max(0.25, action.height);
      }
      const newChatState = { ...state.chatState, design: newDesign };
      const projects = state.projects.map(p =>
        p.id === state.activeProjectId ? { ...p, chatState: newChatState, updatedAt: Date.now() } : p
      );
      return { ...state, chatState: newChatState, projects, ...stacks };
    }

    case 'REORDER_ELEMENT': {
      if (!state.chatState.design) return state;
      const stacks = pushUndo(state, state.chatState.design);
      const newDesign = JSON.parse(JSON.stringify(state.chatState.design));
      const panelKey = action.panelKey || (state.activeView === 'back' ? 'back' : 'front');
      const panel = newDesign.panels[panelKey];
      if (panel) {
        const idx = panel.elements.findIndex(e => e.id === action.elementId);
        if (idx !== -1 && action.targetIndex >= 0 && action.targetIndex < panel.elements.length) {
          const [el] = panel.elements.splice(idx, 1);
          panel.elements.splice(action.targetIndex, 0, el);
        }
      }
      const newChatState = { ...state.chatState, design: newDesign };
      const projects = state.projects.map(p =>
        p.id === state.activeProjectId ? { ...p, chatState: newChatState, updatedAt: Date.now() } : p
      );
      return { ...state, chatState: newChatState, projects, ...stacks };
    }

    case 'SELECT_ELEMENT':
      return { ...state, selectedElement: action.id };
    case 'DESELECT_ELEMENT':
      return { ...state, selectedElement: null };

    case 'DELETE_ELEMENT': {
      if (!state.chatState.design) return state;
      const stacks = pushUndo(state, state.chatState.design);
      const newDesign = JSON.parse(JSON.stringify(state.chatState.design));
      for (const panel of Object.values(newDesign.panels)) {
        const idx = panel.elements.findIndex(e => e.id === action.elementId);
        if (idx !== -1 && !panel.elements[idx].locked) {
          panel.elements.splice(idx, 1);
          break;
        }
      }
      const newChatState = { ...state.chatState, design: newDesign };
      const projects = state.projects.map(p =>
        p.id === state.activeProjectId ? { ...p, chatState: newChatState, updatedAt: Date.now() } : p
      );
      return { ...state, chatState: newChatState, projects, selectedElement: null, ...stacks };
    }

    case 'DUPLICATE_ELEMENT': {
      if (!state.chatState.design) return state;
      const stacks = pushUndo(state, state.chatState.design);
      const newDesign = JSON.parse(JSON.stringify(state.chatState.design));
      for (const panel of Object.values(newDesign.panels)) {
        const src = panel.elements.find(e => e.id === action.elementId);
        if (src) {
          const dupe = { ...JSON.parse(JSON.stringify(src)), id: nanoid() };
          dupe.x += 0.2;
          dupe.y += 0.2;
          dupe.label = (dupe.label || dupe.type) + ' copy';
          panel.elements.push(dupe);
          const newChatState = { ...state.chatState, design: newDesign };
          const projects = state.projects.map(p =>
            p.id === state.activeProjectId ? { ...p, chatState: newChatState, updatedAt: Date.now() } : p
          );
          return { ...state, chatState: newChatState, projects, selectedElement: dupe.id, ...stacks };
        }
      }
      return state;
    }

    case 'NUDGE_ELEMENT': {
      if (!state.chatState.design) return state;
      const stacks = pushUndo(state, state.chatState.design);
      const newDesign = JSON.parse(JSON.stringify(state.chatState.design));
      for (const panel of Object.values(newDesign.panels)) {
        const el = panel.elements.find(e => e.id === action.elementId);
        if (el && !el.locked) {
          el.x = Math.max(0, el.x + (action.dx || 0));
          el.y = Math.max(0, el.y + (action.dy || 0));
          break;
        }
      }
      const newChatState = { ...state.chatState, design: newDesign };
      const projects = state.projects.map(p =>
        p.id === state.activeProjectId ? { ...p, chatState: newChatState, updatedAt: Date.now() } : p
      );
      return { ...state, chatState: newChatState, projects, ...stacks };
    }

    case 'SET_ZOOM':
      return { ...state, zoom: action.zoom };

    case 'UPDATE_ELEMENT': {
      if (!state.chatState.design) return state;
      const stacks = pushUndo(state, state.chatState.design);
      const newDesign = JSON.parse(JSON.stringify(state.chatState.design));
      const panelKey = action.panelKey || (state.activeView === 'back' ? 'back' : 'front');
      const panel = newDesign.panels[panelKey];
      const el = panel?.elements.find(e => e.id === action.elementId);
      if (el) {
        if (action.content !== undefined) el.content = action.content;
        if (action.style) el.style = { ...el.style, ...action.style };
        if (action.label !== undefined) el.label = action.label;
      }
      const newChatState = { ...state.chatState, design: newDesign };
      const projects = state.projects.map(p =>
        p.id === state.activeProjectId ? { ...p, chatState: newChatState, updatedAt: Date.now() } : p
      );
      return { ...state, chatState: newChatState, projects, ...stacks };
    }

    case 'AUTO_LAYOUT': {
      if (!state.chatState.design) return state;
      const stacks = pushUndo(state, state.chatState.design);
      const newDesign = JSON.parse(JSON.stringify(state.chatState.design));
      const panelKey = action.panelKey || (state.activeView === 'back' ? 'back' : 'front');
      const panel = newDesign.panels[panelKey];
      if (panel) {
        const ps = newDesign.panelSize || newDesign.size;
        const safeInset = newDesign.safeZone;
        const safeL = safeInset;
        const safeT = safeInset;
        const safeW = ps.width - safeInset * 2;
        const safeH = ps.height - safeInset * 2;
        const gap = 0.15;
        // Sort elements by y then x to maintain reading order
        const sorted = [...panel.elements].sort((a, b) => a.y - b.y || a.x - b.x);
        let curY = safeT;
        sorted.forEach(el => {
          if (el.type === 'usps-zone') return; // leave USPS zones alone
          // Clamp width to safe zone
          if (el.width > safeW) el.width = safeW;
          // Center horizontally
          el.x = safeL + (safeW - el.width) / 2;
          // Stack vertically
          el.y = curY;
          curY += el.height + gap;
        });
        // If content overflows, compress gaps
        if (curY > safeT + safeH) {
          const totalH = sorted.filter(e => e.type !== 'usps-zone').reduce((s, e) => s + e.height, 0);
          const remaining = safeH - totalH;
          const count = sorted.filter(e => e.type !== 'usps-zone').length;
          const newGap = Math.max(0.05, remaining / Math.max(count, 1));
          let cy = safeT;
          sorted.forEach(el => {
            if (el.type === 'usps-zone') return;
            el.x = safeL + (safeW - el.width) / 2;
            el.y = cy;
            cy += el.height + newGap;
          });
        }
        // Write back
        panel.elements = sorted;
      }
      const newChatState = { ...state.chatState, design: newDesign };
      const projects = state.projects.map(p =>
        p.id === state.activeProjectId ? { ...p, chatState: newChatState, updatedAt: Date.now() } : p
      );
      return { ...state, chatState: newChatState, projects, ...stacks };
    }

    case 'UNDO': {
      if (state.undoStack.length === 0) return state;
      const currentSnapshot = JSON.stringify(state.chatState.design);
      const undoStack = [...state.undoStack];
      const prevSnapshot = undoStack.pop();
      const prevDesign = JSON.parse(prevSnapshot);
      const newChatState = { ...state.chatState, design: prevDesign };
      const projects = state.projects.map(p =>
        p.id === state.activeProjectId ? { ...p, chatState: newChatState, updatedAt: Date.now() } : p
      );
      return {
        ...state, chatState: newChatState, projects, undoStack,
        redoStack: [...state.redoStack, currentSnapshot],
      };
    }

    case 'REDO': {
      if (state.redoStack.length === 0) return state;
      const currentSnapshot = JSON.stringify(state.chatState.design);
      const redoStack = [...state.redoStack];
      const nextSnapshot = redoStack.pop();
      const nextDesign = JSON.parse(nextSnapshot);
      const newChatState = { ...state.chatState, design: nextDesign };
      const projects = state.projects.map(p =>
        p.id === state.activeProjectId ? { ...p, chatState: newChatState, updatedAt: Date.now() } : p
      );
      return {
        ...state, chatState: newChatState, projects,
        undoStack: [...state.undoStack, currentSnapshot], redoStack,
      };
    }

    case 'UPLOAD_IMAGE': {
      if (!state.chatState.design) return state;
      const stacks = pushUndo(state, state.chatState.design);
      const newDesign = JSON.parse(JSON.stringify(state.chatState.design));
      const panelKey = state.activeView === 'back' ? 'back' : 'front';
      const panel = newDesign.panels[panelKey];
      const placeholder = panel?.elements.find(
        e => e.type === 'image-placeholder' && e.id === action.targetId
      );
      if (placeholder) {
        placeholder.type = 'uploaded-image';
        placeholder.content = action.dataUrl;
        placeholder.originalName = action.fileName;
      } else {
        panel.elements.push({
          id: nanoid(),
          type: 'uploaded-image',
          x: 0.5, y: 0.5,
          width: 2, height: 1.5,
          content: action.dataUrl,
          originalName: action.fileName,
          style: { borderRadius: 0 },
          locked: false,
          label: action.fileName || 'Uploaded Image',
        });
      }
      const newChatState = { ...state.chatState, design: newDesign };
      const projects = state.projects.map(p =>
        p.id === state.activeProjectId ? { ...p, chatState: newChatState, updatedAt: Date.now() } : p
      );
      return { ...state, chatState: newChatState, projects, ...stacks };
    }

    case 'SET_ACTIVE_VIEW':
      return { ...state, activeView: action.view };
    case 'TOGGLE_CROP_MARKS':
      return { ...state, showCropMarks: !state.showCropMarks };
    case 'TOGGLE_BLEED':
      return { ...state, showBleed: !state.showBleed };
    case 'TOGGLE_SAFE_ZONE':
      return { ...state, showSafeZone: !state.showSafeZone };
    case 'TOGGLE_USPS_ZONES':
      return { ...state, showUSPSZones: !state.showUSPSZones };
    case 'TOGGLE_SPECS':
      return { ...state, specsExpanded: !state.specsExpanded };
    case 'TOGGLE_SIDEBAR':
      return { ...state, sidebarCollapsed: !state.sidebarCollapsed };
    case 'TOGGLE_LAYERS':
      return { ...state, showLayers: !state.showLayers };
    default:
      return state;
  }
}

export function ProjectProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, null, createInitialState);

  // Persist projects — save current chatState into active project
  useEffect(() => {
    const projectsToSave = state.projects.map(p =>
      p.id === state.activeProjectId ? { ...p, chatState: state.chatState } : p
    );
    saveProjects(projectsToSave);
  }, [state.projects, state.chatState, state.activeProjectId]);

  // Auto-create first project
  useEffect(() => {
    if (state.projects.length === 0 && !state.activeProjectId) {
      dispatch({ type: 'NEW_PROJECT', name: 'Untitled Project' });
    }
  }, []);

  // Keyboard shortcuts: Cmd+Z undo, Cmd+Shift+Z / Cmd+Y redo
  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        dispatch({ type: 'UNDO' });
      }
      if ((e.metaKey || e.ctrlKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault();
        dispatch({ type: 'REDO' });
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const sendMessage = useCallback((message) => {
    dispatch({ type: 'SEND_MESSAGE' });
    setTimeout(() => {
      dispatch({ type: 'PROCESS_MESSAGE', message });
    }, 600 + Math.random() * 400);
  }, []);

  const value = { state, dispatch, sendMessage };

  return (
    <ProjectContext.Provider value={value}>
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject() {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error('useProject must be used within ProjectProvider');
  return ctx;
}
