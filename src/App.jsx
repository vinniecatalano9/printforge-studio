import { ProjectProvider, useProject } from './context/ProjectContext';
import ProjectSidebar from './components/ProjectSidebar';
import ChatPanel from './components/ChatPanel';
import DesignCanvas from './components/DesignCanvas';
import Toolbar from './components/Toolbar';
import SpecsBar from './components/SpecsBar';
import SpecsPanel from './components/SpecsPanel';
import LayerPanel from './components/LayerPanel';
import PropertiesBar from './components/PropertiesBar';

function DesignArea() {
  const { state } = useProject();
  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0">
      <Toolbar />
      <PropertiesBar />
      <div className="flex-1 flex min-h-0">
        <DesignCanvas />
        {state.showLayers && <LayerPanel />}
      </div>
      <SpecsPanel />
      <SpecsBar />
    </div>
  );
}

export default function App() {
  return (
    <ProjectProvider>
      <div className="h-screen flex flex-col lg:flex-row overflow-hidden bg-base">
        {/* Project Sidebar — hidden on small screens */}
        <div className="hidden lg:flex">
          <ProjectSidebar />
        </div>

        {/* Chat Panel */}
        <div className="h-[45vh] lg:h-full lg:w-[380px] lg:min-w-[320px] flex-shrink-0 border-b lg:border-b-0 lg:border-r border-base-300/50">
          <ChatPanel />
        </div>

        {/* Design Panel */}
        <DesignArea />
      </div>
    </ProjectProvider>
  );
}
