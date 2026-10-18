import React from 'react';
import { RoleLoginForm } from '@/features/auth/RoleLoginForm';

export const AdminLoginPage: React.FC = () => {
  return <RoleLoginForm targetRole="admin" />;
};

export default AdminLoginPage;
