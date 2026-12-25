import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth'
import { AppLayout, PublicLayout } from './components/Layouts'
import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import PublicJobs from './pages/PublicJobs'
import PublicApply from './pages/PublicApply'
import PublicResult from './pages/PublicResult'
import Dashboard from './pages/Dashboard'
import JobsList from './pages/JobsList'
import JobForm from './pages/JobForm'
import JobDetail from './pages/JobDetail'
import Candidates from './pages/Candidates'
import CandidateDetail from './pages/CandidateDetail'
import Compare from './pages/Compare'
import Upload from './pages/Upload'
import Admin from './pages/Admin'

const HOME = { employer: '/dashboard', admin: '/admin', candidate: '/browse' }

// Company pages (sidebar layout) — only for signed-in employers.
function Company({ children }) {
  const { session } = useAuth()
  if (!session) return <Navigate to="/login" replace />
  if (session.role !== 'employer') return <Navigate to={HOME[session.role]} replace />
  return <AppLayout>{children}</AppLayout>
}
function AdminOnly({ children }) {
  const { session } = useAuth()
  if (!session) return <Navigate to="/login" replace />
  if (session.role !== 'admin') return <Navigate to={HOME[session.role]} replace />
  return <AppLayout>{children}</AppLayout>
}
const pub = (el) => <PublicLayout>{el}</PublicLayout>

export default function App() {
  const { session } = useAuth()
  return (
    <Routes>
      <Route path="/" element={session ? <Navigate to={HOME[session.role]} replace /> : <Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route path="/browse" element={pub(<PublicJobs />)} />
      <Route path="/browse/:jobId/apply" element={pub(<PublicApply />)} />
      <Route path="/result/:token" element={pub(<PublicResult />)} />

      <Route path="/dashboard" element={<Company><Dashboard /></Company>} />
      <Route path="/jobs" element={<Company><JobsList /></Company>} />
      <Route path="/jobs/new" element={<Company><JobForm /></Company>} />
      <Route path="/jobs/:jobId" element={<Company><JobDetail /></Company>} />
      <Route path="/jobs/:jobId/edit" element={<Company><JobForm /></Company>} />
      <Route path="/candidates" element={<Company><Candidates /></Company>} />
      <Route path="/candidates/upload" element={<Company><Upload /></Company>} />
      <Route path="/candidates/compare" element={<Company><Compare /></Company>} />
      <Route path="/candidates/:jobId/:cvId" element={<Company><CandidateDetail /></Company>} />
      <Route path="/admin" element={<AdminOnly><Admin /></AdminOnly>} />
      <Route path="*" element={pub(<div className="container mt-5 text-center" style={{ color: '#94a3b8' }}>Page not found.</div>)} />
    </Routes>
  )
}
