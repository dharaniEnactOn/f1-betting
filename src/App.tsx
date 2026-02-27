import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { Toaster } from 'react-hot-toast';
import { lazy, Suspense } from 'react';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import { AnimatedPage } from './components/AnimatedPage';
import './App.css';

// Lazy load page components for code splitting
const HomePage = lazy(() => import('./pages/HomePage'));
const BettingPage = lazy(() => import('./pages/BettingPage'));
const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage'));
const WalletPage = lazy(() => import('./pages/WalletPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const HowItWorksPage = lazy(() => import('./pages/HowItWorksPage'));
const ResultsPage = lazy(() => import('./pages/ResultsPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

// Loading component
function LoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0a0a0a]">
      <div className="text-white text-xl" style={{ fontFamily: 'Barlow Condensed, sans-serif' }}>
        Loading...
      </div>
    </div>
  );
}

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        {/* Public routes */}
        <Route
          path="/login"
          element={
            <Suspense fallback={<LoadingFallback />}>
              <AnimatedPage>
                <LoginPage />
              </AnimatedPage>
            </Suspense>
          }
        />
        <Route
          path="/register"
          element={
            <Suspense fallback={<LoadingFallback />}>
              <AnimatedPage>
                <RegisterPage />
              </AnimatedPage>
            </Suspense>
          }
        />

        {/* Protected routes - require authentication */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout>
                <Suspense fallback={<LoadingFallback />}>
                  <AnimatedPage>
                    <HomePage />
                  </AnimatedPage>
                </Suspense>
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/bet/:raceId"
          element={
            <ProtectedRoute>
              <Layout>
                <Suspense fallback={<LoadingFallback />}>
                  <AnimatedPage>
                    <BettingPage />
                  </AnimatedPage>
                </Suspense>
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/leaderboard"
          element={
            <ProtectedRoute>
              <Layout>
                <Suspense fallback={<LoadingFallback />}>
                  <AnimatedPage>
                    <LeaderboardPage />
                  </AnimatedPage>
                </Suspense>
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/wallet"
          element={
            <ProtectedRoute>
              <Layout>
                <Suspense fallback={<LoadingFallback />}>
                  <AnimatedPage>
                    <WalletPage />
                  </AnimatedPage>
                </Suspense>
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/how-it-works"
          element={
            <ProtectedRoute>
              <Layout>
                <Suspense fallback={<LoadingFallback />}>
                  <AnimatedPage>
                    <HowItWorksPage />
                  </AnimatedPage>
                </Suspense>
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/results/:raceId"
          element={
            <ProtectedRoute>
              <Layout>
                <Suspense fallback={<LoadingFallback />}>
                  <AnimatedPage>
                    <ResultsPage />
                  </AnimatedPage>
                </Suspense>
              </Layout>
            </ProtectedRoute>
          }
        />

        {/* Admin-only route */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute requireAdmin={true}>
              <Layout>
                <Suspense fallback={<LoadingFallback />}>
                  <AnimatedPage>
                    <AdminPage />
                  </AnimatedPage>
                </Suspense>
              </Layout>
            </ProtectedRoute>
          }
        />

        {/* 404 Not Found */}
        <Route
          path="*"
          element={
            <Suspense fallback={<LoadingFallback />}>
              <AnimatedPage>
                <NotFoundPage />
              </AnimatedPage>
            </Suspense>
          }
        />
      </Routes>
    </AnimatePresence>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3000,
          style: {
            background: '#1a1a1a',
            color: '#fff',
            fontFamily: 'Barlow Condensed, sans-serif',
          },
          success: {
            iconTheme: {
              primary: '#e8002d',
              secondary: '#fff',
            },
          },
          error: {
            iconTheme: {
              primary: '#e8002d',
              secondary: '#fff',
            },
          },
        }}
      />
      <AnimatedRoutes />
    </BrowserRouter>
  );
}

export default App;
