import { lazy } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from './context/AuthContext'
import { Layout } from './components/Layout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { ToastProvider } from './components/Toast'
import { Login } from './pages/Login'

const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })))
const Datasets = lazy(() => import('./pages/Datasets').then((m) => ({ default: m.Datasets })))
const UploadData = lazy(() => import('./pages/UploadData').then((m) => ({ default: m.UploadData })))
const SemanticAnalysis = lazy(() => import('./pages/SemanticAnalysis').then((m) => ({ default: m.SemanticAnalysis })))
const ClassifyText = lazy(() => import('./pages/ClassifyText').then((m) => ({ default: m.ClassifyText })))
const TrainModel = lazy(() => import('./pages/TrainModel').then((m) => ({ default: m.TrainModel })))
const ModelEvaluation = lazy(() => import('./pages/ModelEvaluation').then((m) => ({ default: m.ModelEvaluation })))
const PredictTrends = lazy(() => import('./pages/PredictTrends').then((m) => ({ default: m.PredictTrends })))
const ReviewFeedback = lazy(() => import('./pages/ReviewFeedback').then((m) => ({ default: m.ReviewFeedback })))
const Reports = lazy(() => import('./pages/Reports').then((m) => ({ default: m.Reports })))
const AdminUsers = lazy(() => import('./pages/AdminUsers').then((m) => ({ default: m.AdminUsers })))
const AdminModels = lazy(() => import('./pages/AdminModels').then((m) => ({ default: m.AdminModels })))
const InsightGraph = lazy(() => import('./pages/InsightGraph').then((m) => ({ default: m.InsightGraph })))

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1
    }
  }
})

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<Login />} />

              <Route element={<ProtectedRoute />}>
                <Route element={<Layout />}>
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/datasets" element={<Datasets />} />
                  <Route path="/reports" element={<Reports />} />

                  <Route element={<ProtectedRoute roles={['analyst', 'data_scientist', 'admin']} />}>
                    <Route path="/datasets/upload" element={<UploadData />} />
                    <Route path="/analysis" element={<SemanticAnalysis />} />
                    <Route path="/classify" element={<ClassifyText />} />
                  </Route>

                  <Route path="/models" element={<TrainModel />} />
                  <Route path="/models/evaluate" element={<ModelEvaluation />} />

                  <Route element={<ProtectedRoute roles={['data_scientist', 'admin']} />}>
                    <Route path="/models/train" element={<TrainModel />} />
                  </Route>

                  <Route element={<ProtectedRoute roles={['analyst', 'data_scientist', 'manager', 'admin']} />}>
                    <Route path="/predict" element={<PredictTrends />} />
                  </Route>

                  <Route element={<ProtectedRoute roles={['reviewer', 'analyst', 'data_scientist', 'admin']} />}>
                    <Route path="/review" element={<ReviewFeedback />} />
                  </Route>

                  <Route element={<ProtectedRoute roles={['admin']} />}>
                    <Route path="/admin" element={<Navigate to="/admin/users" replace />} />
                    <Route path="/admin/users" element={<AdminUsers />} />
                    <Route path="/admin/models" element={<AdminModels />} />
                    <Route path="/graph" element={<InsightGraph />} />
                    <Route path="/admin/graph" element={<InsightGraph />} />
                  </Route>

                  <Route path="/" element={<Navigate to="/dashboard" replace />} />
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Route>
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  )
}

export default App
