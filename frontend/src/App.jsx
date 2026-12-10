import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import { ToastProvider } from './components/Toast'
import Dashboard from './pages/Dashboard'
import SubmitPR from './pages/SubmitPR'
import MergeStatus from './pages/MergeStatus'
import PRDetail from './pages/PRDetail'
import GeneratedDocs from './pages/GeneratedDocs'
import RepoContext from './pages/RepoContext'
import PolicySettings from './pages/PolicySettings'

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="submit" element={<SubmitPR />} />
            <Route path="status" element={<MergeStatus />} />
            <Route path="status/:prId" element={<PRDetail />} />
            <Route path="docs" element={<GeneratedDocs />} />
            <Route path="context" element={<RepoContext />} />
            <Route path="policy" element={<PolicySettings />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  )
}
