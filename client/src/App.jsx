import { Navigate, Route, Routes } from 'react-router-dom';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { AdminPanelPage } from './pages/AdminPanelPage';
import { CreateEventWizardPage } from './pages/CreateEventWizardPage';
import { DashboardHomePage } from './pages/DashboardHomePage';
import { ForbiddenPage, NotFoundPage } from './pages/ErrorPages';
import { EventManagePage } from './pages/EventManagePage';
import { EventPreviewPage } from './pages/EventPreviewPage';
import { EventsListPage } from './pages/EventsListPage';
import { LandingMarketingPage } from './pages/LandingMarketingPage';
import { LoginPage } from './pages/LoginPage';
import { OrgProfilePage } from './pages/OrgProfilePage';
import { PublicEventPage } from './pages/PublicEventPage';
import { RegistrationConfirmationPage } from './pages/RegistrationConfirmationPage';
import { SignupPage } from './pages/SignupPage';
import { AdminRoute } from './routes/AdminRoute';
import { ProtectedRoute } from './routes/ProtectedRoute';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingMarketingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/event/:slug" element={<PublicEventPage />} />
      <Route path="/registration/:registrationId" element={<RegistrationConfirmationPage />} />
      <Route path="/403" element={<ForbiddenPage />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard/events/:id/preview" element={<EventPreviewPage />} />
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route index element={<DashboardHomePage />} />
          <Route path="events" element={<EventsListPage />} />
          <Route path="events/new" element={<CreateEventWizardPage />} />
          <Route path="events/:id" element={<EventManagePage />} />
          <Route path="profile" element={<OrgProfilePage />} />
        </Route>
      </Route>

      <Route element={<AdminRoute />}>
        <Route path="/admin" element={<DashboardLayout />}>
          <Route index element={<AdminPanelPage />} />
        </Route>
      </Route>

      <Route path="/404" element={<NotFoundPage />} />
      <Route path="*" element={<Navigate to="/404" replace />} />
    </Routes>
  );
}
