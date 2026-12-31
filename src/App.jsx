import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import Layout from './components/layout/Layout';
import Dashboard from './pages/Dashboard';
import Settings from './pages/Settings';
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import NotFound from './pages/NotFound';
import Verifications from './pages/Verifications';
import VerificationDetail from './pages/VerificationDetail';
import AdvocateProfile from './pages/AdvocateProfile';
import Courts from './pages/Courts';
import AdminUsers from './pages/AdminUsers';
import AuditLog from './pages/AuditLog';
import Users from './pages/Users';
import LimitationRules from './pages/LimitationRules';
import Moderation from './pages/Moderation';
import CareersJobs from './pages/CareersJobs';
import SosMonitor from './pages/SosMonitor';
import SosDetail from './pages/SosDetail';
import LegalUpdates from './pages/LegalUpdates';
import LegalUpdateEditor from './pages/LegalUpdateEditor';
import BackgroundJobs from './pages/BackgroundJobs';
import Notifications from './pages/Notifications';
import Plans from './pages/Plans';
import Coupons from './pages/Coupons';
import CouponUses from './pages/CouponUses';
import Payments from './pages/Payments';
import PaymentDetail from './pages/PaymentDetail';
import CourtDataSettings from './pages/CourtDataSettings';
import CourtEstablishments from './pages/CourtEstablishments';
import CourtDirectory from './pages/CourtDirectory';
import CourtLiveStreams from './pages/CourtLiveStreams';
import CourtComplexDetail from './pages/CourtComplexDetail';
import ContactInbox from './pages/ContactInbox';
import LegalPages from './pages/LegalPages';
import LegalPageEditor from './pages/LegalPageEditor';
import NewsImport from './pages/NewsImport';
import { livePages, canAccess } from './config/resources';
import { selectRoles } from './store/slices/authSlice';

const LIVE_COMPONENTS = {
  users: Users,
  verifications: Verifications,
  admins: AdminUsers,
  sos: SosMonitor,
  reports: Moderation,
  careerJobs: CareersJobs,
  courts: Courts,
  limitationRules: LimitationRules,
  legalUpdates: LegalUpdates,
  auditLogs: AuditLog,
  backgroundJobs: BackgroundJobs,
  plans: Plans,
  coupons: Coupons,
  payments: Payments,
  contacts: ContactInbox,
  legalPages: LegalPages,
  newsImport: NewsImport,
  courtData: CourtDataSettings,
  courtEstablishments: CourtEstablishments,
  courtDirectory: CourtDirectory,
  courtLiveStreams: CourtLiveStreams,
};

function Guard({ roles, children }) {
  const userRoles = useSelector(selectRoles);
  return canAccess(userRoles, roles) ? children : <NotFound forbidden />;
}

function RequireAuth({ children }) {
  const user = useSelector((s) => s.auth.user);
  const location = useLocation();
  return user ? children : <Navigate to="/login" replace state={{ from: location }} />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route
          element={
            <RequireAuth>
              <Layout />
            </RequireAuth>
          }
        >
          <Route index element={<Dashboard />} />
          {livePages.map(({ key, path, roles }) => {
            const Page = LIVE_COMPONENTS[key];
            return <Route key={key} path={path} element={<Guard roles={roles}><Page /></Guard>} />;
          })}
          <Route path="/verifications/:id" element={<Guard roles={['Verifier']}><VerificationDetail /></Guard>} />
          <Route path="/advocates/:id" element={<Guard roles={['Verifier']}><AdvocateProfile /></Guard>} />
          <Route path="/sos/:id" element={<Guard roles={['Moderator']}><SosDetail /></Guard>} />
          {/* /legal-updates/new and /legal-updates/:id share one editor */}
          <Route path="/legal-updates/:id" element={<Guard roles={['Moderator', 'Verifier']}><LegalUpdateEditor /></Guard>} />
          {/* "Who used it": one coupon, or every coupon given to one advocate (super only) */}
          <Route path="/coupons/:id/uses" element={<Guard roles={[]}><CouponUses /></Guard>} />
          <Route path="/coupons/given-to/:advocateId" element={<Guard roles={[]}><CouponUses /></Guard>} />
          <Route path="/payments/:id" element={<Guard roles={[]}><PaymentDetail /></Guard>} />
          <Route path="/legal-pages/:slug" element={<Guard roles={['Moderator']}><LegalPageEditor /></Guard>} />
          {/* Courtrooms & judges of one eCourts court complex */}
          <Route path="/court-directory/:id" element={<Guard roles={['Moderator']}><CourtComplexDetail /></Guard>} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/settings" element={<Guard roles={[]}><Settings /></Guard>} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
