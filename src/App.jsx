import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import Layout from './components/layout/Layout';
import ResourcePage from './components/ResourcePage';
import Dashboard from './pages/Dashboard';
import Settings from './pages/Settings';
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import NotFound from './pages/NotFound';
import Verifications from './pages/Verifications';
import VerificationDetail from './pages/VerificationDetail';
import AdvocateProfile from './pages/AdvocateProfile';
import Courts from './pages/Courts';
import CourtHolidays from './pages/CourtHolidays';
import AdminUsers from './pages/AdminUsers';
import AuditLog from './pages/AuditLog';
import Users from './pages/Users';
import { livePages, resources, canAccess } from './config/resources';
import { selectRoles } from './store/slices/authSlice';

const LIVE_COMPONENTS = {
  users: Users,
  verifications: Verifications,
  admins: AdminUsers,
  courts: Courts,
  courtHolidays: CourtHolidays,
  auditLogs: AuditLog,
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
          {resources.map((cfg) => (
            <Route
              key={cfg.key}
              path={cfg.path}
              element={
                <Guard roles={cfg.roles}>
                  <ResourcePage key={cfg.key} config={cfg} />
                </Guard>
              }
            />
          ))}
          <Route path="/settings" element={<Guard roles={[]}><Settings /></Guard>} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
