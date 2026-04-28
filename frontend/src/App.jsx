import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import Layout from './components/Layout'

import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import EventsList from './pages/EventsList'
import EventDetail from './pages/EventDetail'
import CreateEvent from './pages/CreateEvent'
import EditEvent from './pages/EditEvent'
import PendingApprovals from './pages/PendingApprovals'
import UserManagement from './pages/UserManagement'
import AttendanceScanner from './pages/AttendanceScanner'
import Analytics from './pages/Analytics'

function WithLayout({ children }) {
  return <Layout>{children}</Layout>
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Protected */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <WithLayout><Dashboard /></WithLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/events"
            element={
              <ProtectedRoute>
                <WithLayout><EventsList /></WithLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/events/:id"
            element={
              <ProtectedRoute>
                <WithLayout><EventDetail /></WithLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/approvals"
            element={
              <ProtectedRoute roles={['admin']}>
                <WithLayout><PendingApprovals /></WithLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute roles={['admin', 'board_director']}>
                <WithLayout><UserManagement /></WithLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/events/create"
            element={
              <ProtectedRoute roles={['admin']}>
                <WithLayout><CreateEvent /></WithLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/events/:id/edit"
            element={
              <ProtectedRoute roles={['admin']}>
                <WithLayout><EditEvent /></WithLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/attendance/:eventId"
            element={
              <ProtectedRoute roles={['admin', 'program_officer']}>
                <WithLayout><AttendanceScanner /></WithLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/analytics"
            element={
              <ProtectedRoute roles={['admin', 'board_director']}>
                <WithLayout><Analytics /></WithLayout>
              </ProtectedRoute>
            }
          />

          {/* Default redirect */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
