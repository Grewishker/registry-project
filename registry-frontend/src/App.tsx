import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './layouts/AppLayout';

import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import DepartmentsPage from './pages/DepartmentsPage';
import CabinetsPage from './pages/CabinetsPage';
import FileRecordsPage from './pages/FileRecordsPage';
import FileDetailPage from './pages/FileDetailPage';
import IncomingWizardPage from './pages/IncomingWizardPage';
import OutgoingComposerPage from './pages/OutgoingComposerPage';
import CorrespondenceDetailPage from './pages/CorrespondenceDetailPage';
import SearchPage from './pages/SearchPage';
import TemplatesPage from './pages/TemplatesPage';
import UsersPage from './pages/UsersPage';
import AuditLogPage from './pages/AuditLogPage';
import NotFoundPage from './pages/NotFoundPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster position="top-right" toastOptions={{ duration: 3500 }} />
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route
              path="/departments"
              element={
                <ProtectedRoute allowedRoles={['DEPT_HEAD']}>
                  <DepartmentsPage />
                </ProtectedRoute>
              }
            />
            <Route path="/cabinets" element={<CabinetsPage />} />
            <Route path="/files" element={<FileRecordsPage />} />
            <Route path="/files/:id" element={<FileDetailPage />} />
            <Route path="/correspondence/:id" element={<CorrespondenceDetailPage />} />
            <Route
              path="/correspondence/:id/edit"
              element={
                <ProtectedRoute allowedRoles={['DEPT_HEAD', 'SECRETARY']}>
                  <OutgoingComposerPage />
                </ProtectedRoute>
              }
            />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/templates" element={<TemplatesPage />} />

            <Route
              path="/incoming/new"
              element={
                <ProtectedRoute allowedRoles={['DEPT_HEAD', 'SECRETARY']}>
                  <IncomingWizardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/outgoing/new"
              element={
                <ProtectedRoute allowedRoles={['DEPT_HEAD', 'SECRETARY']}>
                  <OutgoingComposerPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/users"
              element={
                <ProtectedRoute allowedRoles={['DEPT_HEAD']}>
                  <UsersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/audit-log"
              element={
                <ProtectedRoute allowedRoles={['DEPT_HEAD']}>
                  <AuditLogPage />
                </ProtectedRoute>
              }
            />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
