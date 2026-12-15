import { lazy, Suspense } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { GuestRoute, ProtectedRoute } from './components/layout/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';
import AuthPage from './pages/AuthPage';
import { EmptyState, Spinner } from './components/ui';

// The dashboard pulls in the charting library, so load it only after sign-in.
const DashboardPage = lazy(() => import('./pages/DashboardPage'));

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route
                index
                element={
                  <Suspense fallback={<div className="page-center"><Spinner size="lg" /></div>}>
                    <DashboardPage />
                  </Suspense>
                }
              />
            </Route>
          </Route>
          <Route
            path="*"
            element={
              <div className="page-center">
                <EmptyState icon="🧭" title="Page not found" action={<Link to="/">Go to dashboard</Link>} />
              </div>
            }
          />
        </Routes>
      </BrowserRouter>
      <Toaster position="bottom-right" toastOptions={{ className: 'toast' }} />
    </AuthProvider>
  );
}
