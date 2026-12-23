import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { RequireAuth, RequireRole } from '@/components/layout/guards'
import { useSession } from '@/services/session'
import { GatewayPage } from '@/pages/GatewayPage'
import { LoginPage } from '@/pages/LoginPage'
import { RegisterPage } from '@/pages/RegisterPage'
import { HomePage } from '@/pages/HomePage'
import { UploadPage } from '@/pages/UploadPage'
import { MappingPage } from '@/pages/MappingPage'
import { WorklistPage } from '@/pages/WorklistPage'
import { MembersPage } from '@/pages/MembersPage'
import { MemberPage } from '@/pages/MemberPage'
import { EvidencePage } from '@/pages/EvidencePage'
import { AuditPage } from '@/pages/AuditPage'
import { ProfilePage } from '@/pages/ProfilePage'
import { SettingsPage } from '@/pages/SettingsPage'
import { DiseaseRiskPage } from '@/pages/DiseaseRiskPage'
import { FollowUpsPage } from '@/pages/FollowUpsPage'
import { ScoreInboxPage } from '@/pages/ScoreInboxPage'
import { MonitoringPage } from '@/pages/MonitoringPage'
import { ResearchWorkflowPage } from '@/pages/ResearchWorkflowPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { AccessRequestsPage } from '@/pages/AccessRequestsPage'
import type { Role } from '@/types/domain'

const CM: Role[] = ['care_manager']
const DE: Role[] = ['data_engineer']
const BOTH: Role[] = ['care_manager', 'data_engineer']

function RoleLanding() {
  const { user } = useSession()
  return <Navigate to={user ? (user.role === 'data_engineer' ? '/upload' : '/home') : '/'} replace />
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public */}
        <Route path="/" element={<GatewayPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* App shell (auth required) */}
        <Route element={<RequireAuth><AppShell /></RequireAuth>}>
          <Route path="/home" element={<RequireRole roles={CM}><HomePage /></RequireRole>} />
          <Route path="/upload" element={<RequireRole roles={DE}><UploadPage /></RequireRole>} />
          <Route path="/mapping" element={<RequireRole roles={DE}><MappingPage /></RequireRole>} />
          <Route path="/worklist" element={<RequireRole roles={CM}><WorklistPage /></RequireRole>} />
          <Route path="/follow-ups" element={<RequireRole roles={CM}><FollowUpsPage /></RequireRole>} />
          <Route path="/monitoring" element={<RequireRole roles={DE}><MonitoringPage /></RequireRole>} />
          <Route path="/received-scores" element={<RequireRole roles={CM}><ScoreInboxPage /></RequireRole>} />
          <Route path="/access-requests" element={<RequireRole roles={DE}><AccessRequestsPage /></RequireRole>} />
          <Route path="/members" element={<RequireRole roles={CM}><MembersPage /></RequireRole>} />
          <Route path="/member/:id" element={<RequireRole roles={CM}><MemberPage /></RequireRole>} />
          <Route path="/evidence" element={<RequireRole roles={BOTH}><EvidencePage /></RequireRole>} />
          <Route path="/audit" element={<RequireRole roles={BOTH}><AuditPage /></RequireRole>} />
          <Route path="/profile" element={<RequireRole roles={BOTH}><ProfilePage /></RequireRole>} />
          <Route path="/settings" element={<RequireRole roles={BOTH}><SettingsPage /></RequireRole>} />
          <Route path="/disease-risk" element={<RequireRole roles={BOTH}><DiseaseRiskPage /></RequireRole>} />
          <Route path="/research-workflow" element={<RequireRole roles={BOTH}><ResearchWorkflowPage /></RequireRole>} />
        </Route>

        <Route path="/app" element={<RoleLanding />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}
