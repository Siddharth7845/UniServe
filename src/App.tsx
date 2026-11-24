import { Toaster } from 'sonner'
import { Navigate, Route, Routes } from 'react-router-dom'

import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { StaffShell } from '@/components/layout/StaffShell'
import { StudentShell } from '@/components/layout/StudentShell'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider } from '@/hooks/useAuth'
import { ChangePasswordPage } from '@/pages/auth/ChangePasswordPage'
import { LoginPage } from '@/pages/auth/LoginPage'
import { HomePage } from '@/pages/HomePage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { UnauthorizedPage } from '@/pages/UnauthorizedPage'
import { StudentComplaintDetailPage } from '@/pages/student/ComplaintDetailPage'
import { StudentComplaintsPage } from '@/pages/student/ComplaintsPage'
import { StudentHelpPage } from '@/pages/student/HelpPage'
import { NewComplaintPage } from '@/pages/student/NewComplaintPage'
import { StudentNotificationsPage } from '@/pages/student/NotificationsPage'
import { StudentProfilePage } from '@/pages/student/ProfilePage'
import { StaffAssignedPage } from '@/pages/staff/AssignedPage'
import { StaffAnalyticsPage } from '@/pages/staff/AnalyticsPage'
import { StaffAuditLogPage } from '@/pages/staff/AuditLogPage'
import { StaffComplaintDetailPage } from '@/pages/staff/ComplaintDetailPage'
import { StaffComplaintPrintPage } from '@/pages/staff/ComplaintPrintPage'
import { StaffMonthlyReportPage } from '@/pages/staff/MonthlyReportPage'
import { StaffComplaintsPage } from '@/pages/staff/ComplaintsPage'
import { StaffDashboardPage } from '@/pages/staff/DashboardPage'
import { StaffSettingsPage } from '@/pages/staff/SettingsPage'

export function App() {
  return (
    <AuthProvider>
      <TooltipProvider delayDuration={260} skipDelayDuration={200}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<Navigate to="/login/student" replace />} />
          <Route path="/login/student" element={<LoginPage portal="student" />} />
          <Route path="/login/staff" element={<LoginPage portal="staff" />} />
          <Route path="/login/admin" element={<LoginPage portal="admin" />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/account/password" element={<ChangePasswordPage />} />
          </Route>

          {/* -------------------------------------------- student portal */}
          <Route element={<ProtectedRoute />}>
            <Route path="/student" element={<StudentShell />}>
              <Route index element={<Navigate to="/student/complaints" replace />} />
              <Route path="complaints" element={<StudentComplaintsPage />} />
              <Route path="complaints/new" element={<NewComplaintPage />} />
              <Route path="complaints/:reference" element={<StudentComplaintDetailPage />} />
              <Route path="notifications" element={<StudentNotificationsPage />} />
              <Route path="profile" element={<StudentProfilePage />} />
              <Route path="help" element={<StudentHelpPage />} />
              {/* The dashboard was folded into the complaint list; keep old
                  links and bookmarks working rather than 404ing them. */}
              <Route path="dashboard" element={<Navigate to="/student/complaints" replace />} />
            </Route>
          </Route>

          {/* ---------------------------------------------- staff portal */}
          <Route element={<ProtectedRoute />}>
            {/* The printable report lives outside the shell so it prints clean. */}
            <Route
              path="/staff/complaints/:reference/print"
              element={<StaffComplaintPrintPage />}
            />
            <Route path="/staff/reports/monthly" element={<StaffMonthlyReportPage />} />
            <Route path="/staff" element={<StaffShell />}>
              <Route index element={<Navigate to="/staff/dashboard" replace />} />
              <Route path="dashboard" element={<StaffDashboardPage />} />
              <Route path="complaints" element={<StaffComplaintsPage />} />
              <Route path="complaints/:reference" element={<StaffComplaintDetailPage />} />
              <Route path="assigned" element={<StaffAssignedPage />} />
              <Route path="analytics" element={<StaffAnalyticsPage />} />
              <Route path="audit" element={<StaffAuditLogPage />} />
              <Route path="settings" element={<StaffSettingsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>

        <Toaster
          position="bottom-right"
          gap={10}
          toastOptions={{
            classNames: {
              toast:
                'rounded-lg border border-ink-200 bg-surface text-ink-800 shadow-lg text-[13px]',
              title: 'font-medium text-ink-900',
              description: 'text-ink-500',
              actionButton: 'bg-brand-600 text-white rounded-md',
            },
          }}
        />
      </TooltipProvider>
    </AuthProvider>
  )
}
