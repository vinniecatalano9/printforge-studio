import { Plus, FolderOpen, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { useProject } from '../context/ProjectContext';

function formatDate(ts) {
  return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export default function ProjectSidebar() {
  const { state, dispatch } = useProject();

  if (state.sidebarCollapsed) {
    return (
      <div className="flex flex-col items-center py-3 px-1 border-r border-base-300/50 bg-base">
        <button
          onClick={() => dispatch({ type: 'TOGGLE_SIDEBAR' })}
          className="p-2 rounded-lg hover:bg-base-200 text-txt-muted hover:text-txt transition-colors mb-3"
          title="Expand sidebar"
        >
          <ChevronRight size={16} />
        </button>
        <button
          onClick={() => dispatch({ type: 'NEW_PROJECT', name: 'Untitled Project' })}
          className="p-2 rounded-lg hover:bg-accent/15 text-txt-muted hover:text-accent transition-colors"
          title="New project"
        >
          <Plus size={16} />
        </button>
        <div className="flex-1 mt-3 space-y-1">
          {state.projects.slice(0, 8).map(p => (
            <button
              key={p.id}
              onClick={() => dispatch({ type: 'SELECT_PROJECT', id: p.id })}
              className={`w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-semibold transition-colors
                ${state.activeProjectId === p.id
                  ? 'bg-accent/15 text-accent'
                  : 'text-txt-muted hover:bg-base-200 hover:text-txt'
                }`}
              title={p.name}
            >
              {(p.name || 'U')[0].toUpperCase()}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-56 flex flex-col border-r border-base-300/50 bg-base">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-3 border-b border-base-300/30">
        <span className="font-heading font-semibold text-xs text-txt-secondary uppercase tracking-wider">
          Projects
        </span>
        <button
          onClick={() => dispatch({ type: 'TOGGLE_SIDEBAR' })}
          className="p-1 rounded hover:bg-base-200 text-txt-muted"
        >
          <ChevronLeft size={14} />
        </button>
      </div>

      {/* New project button */}
      <div className="px-3 py-2">
        <button
          onClick={() => dispatch({ type: 'NEW_PROJECT', name: 'Untitled Project' })}
          className="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-xs font-medium
                     bg-accent/10 text-accent hover:bg-accent/20 transition-colors"
        >
          <Plus size={14} />
          New Project
        </button>
      </div>

      {/* Project list */}
      <div className="flex-1 overflow-y-auto custom-scroll px-2 pb-3">
        {state.projects.map(project => (
          <div
            key={project.id}
            className={`group flex items-start gap-2 px-3 py-2.5 rounded-lg cursor-pointer transition-colors mb-0.5
              ${state.activeProjectId === project.id
                ? 'bg-base-200'
                : 'hover:bg-base-100'
              }`}
            onClick={() => dispatch({ type: 'SELECT_PROJECT', id: project.id })}
          >
            <FolderOpen size={14} className="text-txt-muted mt-0.5 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className={`text-xs font-medium truncate ${
                state.activeProjectId === project.id ? 'text-txt' : 'text-txt-secondary'
              }`}>
                {project.name}
              </p>
              <p className="text-[10px] text-txt-muted">
                {project.pieceType || 'No piece'} · {formatDate(project.updatedAt || project.createdAt)}
              </p>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                dispatch({ type: 'DELETE_PROJECT', id: project.id });
              }}
              className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-red-500/20 text-txt-muted hover:text-red-400 transition-all"
            >
              <Trash2 size={12} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
