import React from 'react';
import {Navigate, Outlet, useLocation} from 'react-router-dom';
import {Container} from '@/src/components/ui/Container';
import {LoadingState} from '@/src/components/ui/LoadingState';
import {useAuth} from '@/src/context/AuthContext';
import {useLanguage} from '@/src/context/LanguageContext';
import {UnauthorizedPage} from '@/src/pages/auth/UnauthorizedPage';
import {sanitizeInternalReturnPath} from '@/src/security/apiSchemas';
import {AppRole, Permission} from '@/src/security/rbac';

interface ProtectedRouteProps {
  allowedRoles?: readonly AppRole[];
  requiredPermission?: Permission;
  requireMfa?: boolean;
  children?: React.ReactNode;
}

export function ProtectedRoute({
  allowedRoles,
  requiredPermission,
  requireMfa = true,
  children,
}: ProtectedRouteProps) {
  const {status, user, session, role, profile, emailVerified, requiresMfa, mfaSatisfied, can} =
    useAuth();
  const {localizePath} = useLanguage();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <Container>
        <LoadingState />
      </Container>
    );
  }

  if (status === 'unconfigured') {
    return <UnauthorizedPage reason="unconfigured" />;
  }

  const returnPath = sanitizeInternalReturnPath(
    `${location.pathname}${location.search}`,
    localizePath('studio'),
  );

  if (status === 'unauthenticated' || !user || !session) {
    return <Navigate to={localizePath('auth/login')} state={{from: returnPath}} replace />;
  }

  if (!emailVerified) {
    return <Navigate to={localizePath('auth/verify-email')} state={{from: returnPath}} replace />;
  }

  if (profile?.isActive === false) {
    return <UnauthorizedPage reason="inactive" />;
  }

  if (!role) {
    return <UnauthorizedPage reason="no_role" />;
  }

  if (requireMfa && requiresMfa && !mfaSatisfied) {
    return <Navigate to={localizePath('auth/mfa')} state={{from: returnPath}} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <UnauthorizedPage reason="forbidden" />;
  }

  if (requiredPermission && !can(requiredPermission)) {
    return <UnauthorizedPage reason="forbidden" />;
  }

  return children ? <>{children}</> : <Outlet />;
}
