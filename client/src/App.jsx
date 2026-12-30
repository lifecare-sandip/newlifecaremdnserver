import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { AuthProvider, useAuth } from './context/context.auth.jsx';
import { MasterProvider } from './context/context.master.jsx';
import { PatientProvider } from './context/context.patient.jsx';
import SmoothScrollProvider from './components/common/SmoothScrollProvider.jsx';
import { useLabConfig, syncLabConfigFromServer } from './config/labConfig.js';

// Common UI
import Sidebar from './components/common/Sidebar.jsx';
import HistoryNavBar from './components/common/HistoryNavBar.jsx';
import PatientRegistrationModal from './components/patient/PatientRegistrationModal.jsx';
import SessionHeartbeatTimer from './components/common/SessionHeartbeatTimer.jsx';

// Pages
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import PatientsPage from './pages/PatientsPage.jsx';
import PatientDetailPage from './pages/PatientDetailPage.jsx';
import ResultsPage from './pages/ResultsPage.jsx';
import CommissionsPage from './pages/CommissionsPage.jsx';
import BillingPage from './pages/BillingPage.jsx';
import MasterPage from './pages/MasterPage.jsx';
import InvoicePrintPage from './pages/InvoicePrintPage.jsx';
import TemplateReportEditPage from './pages/TemplateReportEditPage.jsx';

// Protected Route Layout
const ProtectedLayout = () => {
  const labConfig = useLabConfig();
  const { isAuthenticated, loading, logout } = useAuth();
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const hasStoredToken =
    (typeof localStorage !== 'undefined' && Boolean(localStorage.getItem('lis_auth_token'))) ||
    (typeof document !== 'undefined' && /(?:^|;\s*)lis_auth_token=/.test(document.cookie || ''));

  // If browser site storage/cache was cleared while SPA remained open, log out immediately on navigation
  useEffect(() => {
    if (!loading && isAuthenticated && !hasStoredToken) {
      logout();
    }
  }, [loading, isAuthenticated, hasStoredToken, location.pathname, logout]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-500">
        <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-semibold tracking-wide">Initializing {labConfig.labName} Portal...</span>
      </div>
    );
  }

  if (!isAuthenticated || !hasStoredToken) {
    return <Navigate to="/login" replace />;
  }

  const isResultsRoute = location.pathname.startsWith('/results');

  return (
    <div className="h-screen w-screen max-w-full flex bg-slate-50 text-slate-900 antialiased selection:bg-amber-300 selection:text-slate-950 overflow-hidden">
      <Sidebar onOpenNewPatient={() => setIsRegisterOpen(true)} />
      <main
        className={`flex-1 overflow-y-auto overflow-x-hidden mx-auto w-full min-w-0 ${
          isResultsRoute ? 'p-2 sm:p-2.5 lg:p-3 max-w-full' : 'p-2 sm:p-3 lg:p-4 max-w-[1440px]'
        }`}
      >
        {!isResultsRoute && <HistoryNavBar />}
        <Outlet context={{ openNewPatient: () => setIsRegisterOpen(true) }} />
      </main>
      <SessionHeartbeatTimer />

      {/* Global Patient Registration Modal */}
      <PatientRegistrationModal
        isOpen={isRegisterOpen}
        onClose={() => setIsRegisterOpen(false)}
        onPatientAdded={(data) => {
          const pid = data?.patientId || data?.patient?.patientId || data?.patient?.slNo || data?.slNo;
          if (pid) {
            navigate(`/patients/${pid}?tab=tests`);
          } else {
            navigate('/patients');
          }
        }}
      />
    </div>
  );
};

export default function App() {
  useEffect(() => {
    syncLabConfigFromServer();
  }, []);

  return (
    <HelmetProvider>
      <SmoothScrollProvider>
        <BrowserRouter>
          <AuthProvider>
            <MasterProvider>
              <PatientProvider>
                <Routes>
                  {/* Public Auth */}
                  <Route path="/login" element={<LoginPage />} />

                  {/* Dedicated Printable Invoice View */}
                  <Route path="/invoice/:id" element={<InvoicePrintPage />} />

                  {/* Protected Clinic Operations */}
                  <Route element={<ProtectedLayout />}>
                    <Route path="/" element={<DashboardWrapper />} />
                    <Route path="/patients" element={<PatientsWrapper />} />
                    <Route path="/patients/:id" element={<PatientDetailPage />} />
                    <Route path="/patients/:id/template/:reportId" element={<TemplateReportEditPage />} />
                    <Route path="/master/template/:reportId" element={<TemplateReportEditPage />} />
                    <Route path="/results" element={<ResultsPage />} />
                    <Route path="/commissions" element={<CommissionsPage />} />
                    <Route path="/billing" element={<BillingPage />} />
                    <Route path="/master" element={<MasterPage />} />
                  </Route>

                  {/* Fallback */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </PatientProvider>
            </MasterProvider>
          </AuthProvider>
        </BrowserRouter>
      </SmoothScrollProvider>
    </HelmetProvider>
  );
}

// Helpers to inject modal opener into pages
function DashboardWrapper() {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();
  return (
    <>
      <DashboardPage onOpenNewPatient={() => setIsOpen(true)} />
      <PatientRegistrationModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onPatientAdded={(data) => {
          const pid = data?.patientId || data?.patient?.patientId || data?.patient?.slNo || data?.slNo;
          if (pid) {
            navigate(`/patients/${pid}?tab=tests`);
          } else {
            navigate('/patients');
          }
        }}
      />
    </>
  );
}

function PatientsWrapper() {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();
  return (
    <>
      <PatientsPage onOpenNewPatient={() => setIsOpen(true)} />
      <PatientRegistrationModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onPatientAdded={(data) => {
          const pid = data?.patientId || data?.patient?.patientId || data?.patient?.slNo || data?.slNo;
          if (pid) {
            navigate(`/patients/${pid}?tab=tests`);
          } else {
            navigate('/patients');
          }
        }}
      />
    </>
  );
}
