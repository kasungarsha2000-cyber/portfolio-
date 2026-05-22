import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './components/layout/MainLayout';
import TensionDesign from './modules/tension/TensionDesign';
import CrossSectionClassification from './modules/crossSection/CrossSectionClassification';
import StructureModeler from './components/modeler/StructureModeler';
import LoadCombinations from './modules/loads/LoadCombinations';
import CompressionDesign from './modules/compression/CompressionDesign';
import FlexuralDesign from './modules/flexural/FlexuralDesign';
import ExportPage from './modules/export/ExportPage';
import Dashboard from './modules/dashboard/Dashboard';
import ResultsSummary from './modules/results/ResultsSummary';
import CombinedDesign from './modules/combined/CombinedDesign';
import { useSteelStore } from './store/steelStore';
import { Toaster, toast } from 'sonner';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useNavigate } from 'react-router-dom';
import ClausePopupModal from './components/calculator/ClausePopupModal';

function AppContent() {
  const navigate = useNavigate();
  
  useKeyboardShortcuts({
    'e': () => {
      navigate('/export');
      toast.info("Navigating to Export Page");
    },
    'n': () => {
      navigate('/tension');
      toast.success("New Calculation Started");
    },
    'd': () => navigate('/'),
  });

  return (
    <>
      <Toaster position="top-right" expand={false} richColors />
      <ClausePopupModal />
      <Routes>
        <Route path="/" element={<MainLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="modeler" element={<StructureModeler />} />
          <Route path="tension" element={<TensionDesign />} />
          <Route path="compression" element={<CompressionDesign />} />
          <Route path="flexural" element={<FlexuralDesign />} />
          <Route path="combined" element={<CombinedDesign />} />
          <Route path="cross-section" element={<CrossSectionClassification />} />
          <Route path="loads" element={<LoadCombinations />} />
          <Route path="results" element={<ResultsSummary />} />
          <Route path="export" element={<ExportPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </>
  );
}

function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}

export default App;
