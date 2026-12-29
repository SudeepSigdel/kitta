import { lazy, Suspense } from 'react'
import { StockResearchPage } from './pages/StockResearchPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './components/auth/ProtectedRoute'
import { AppShell } from './components/layout/AppShell'
import { AuthProvider } from './context/AuthContext'
import { StocksProvider } from './context/StocksContext'
import { UserDataProvider } from './context/UserDataContext'
import { HomePage } from './pages/HomePage'

// Lazy-loaded: keeps the initial bundle focused on the landing page rather
// than bundling every page's dependencies (lightweight-charts, chart.js)
// into one ~650kB chunk loaded on first paint.
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })))
const SignupPage = lazy(() => import('./pages/SignupPage').then((m) => ({ default: m.SignupPage })))
const AuthCallbackPage = lazy(() => import('./pages/AuthCallbackPage').then((m) => ({ default: m.AuthCallbackPage })))
const MarketsPage = lazy(() => import('./pages/MarketsPage').then((m) => ({ default: m.MarketsPage })))
const WatchlistPage = lazy(() => import('./pages/WatchlistPage').then((m) => ({ default: m.WatchlistPage })))
const PortfolioPage = lazy(() => import('./pages/PortfolioPage').then((m) => ({ default: m.PortfolioPage })))
const TradePage = lazy(() => import('./pages/TradePage').then((m) => ({ default: m.TradePage })))
const PaperPortfolioPage = lazy(() => import('./pages/PaperPortfolioPage').then((m) => ({ default: m.PaperPortfolioPage })))
const AgentsPage = lazy(() => import('./pages/AgentsPage').then((m) => ({ default: m.AgentsPage })))
const ScreenerPage = lazy(() => import('./pages/ScreenerPage').then((m) => ({ default: m.ScreenerPage })))
const ComparePage = lazy(() => import('./pages/ComparePage').then((m) => ({ default: m.ComparePage })))
const CalendarPage = lazy(() => import('./pages/CalendarPage').then((m) => ({ default: m.CalendarPage })))
const DividendsPage = lazy(() => import('./pages/DividendsPage').then((m) => ({ default: m.DividendsPage })))
const LearnPage = lazy(() => import('./pages/LearnPage').then((m) => ({ default: m.LearnPage })))
const PrivacyPage = lazy(() => import('./pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage })))
const BrokersPage = lazy(() => import('./pages/BrokersPage').then((m) => ({ default: m.BrokersPage })))
const FundsPage = lazy(() => import('./pages/FundsPage').then((m) => ({ default: m.FundsPage })))
const ToolsPage = lazy(() => import('./pages/ToolsPage').then((m) => ({ default: m.ToolsPage })))
const ChartPage = lazy(() => import('./pages/ChartPage').then((m) => ({ default: m.ChartPage })))
const MySharesPage = lazy(() => import('./pages/MySharesPage').then((m) => ({ default: m.MySharesPage })))
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const TrustPage = lazy(() => import('./pages/TrustPage').then((m) => ({ default: m.TrustPage })))

function PageFallback() {
  return <p className="p-6 text-sm text-zinc-500 dark:text-zinc-400">Loading…</p>
}

function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <UserDataProvider>
          <StocksProvider>
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />
                <Route path="/auth/callback" element={<AuthCallbackPage />} />
                <Route element={<AppShell />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/signals" element={<DashboardPage />} />
                  <Route path="/markets" element={<MarketsPage />} />
                  <Route path="/my-shares" element={<MySharesPage />} />
                  <Route path="/chart/:symbol?" element={<ChartPage />} />
                  <Route path="/screener" element={<ScreenerPage />} />
                  <Route path="/compare" element={<ComparePage />} />
                  <Route path="/tools" element={<ToolsPage />} />
                  <Route path="/calendar" element={<CalendarPage />} />
                  <Route path="/funds" element={<FundsPage />} />
                  <Route path="/brokers" element={<BrokersPage />} />
                  <Route path="/dividends" element={<DividendsPage />} />
                  <Route path="/learn" element={<LearnPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />
                  <Route path="/stocks/:symbol" element={<StockResearchPage />} />
                  <Route path="/watchlist" element={<WatchlistPage />} />
                  <Route
                    path="/portfolio"
                    element={
                      <ProtectedRoute>
                        <PortfolioPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/trade"
                    element={
                      <ProtectedRoute>
                        <TradePage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/paper"
                    element={
                      <ProtectedRoute>
                        <PaperPortfolioPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/agents" element={<AgentsPage />} />
                  <Route path="/trust" element={<TrustPage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Routes>
            </Suspense>
          </StocksProvider>
        </UserDataProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
