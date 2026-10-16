import React from 'react';
import { RoleLoginForm } from '@/features/auth/RoleLoginForm';

export const StudentLoginPage: React.FC = () => {
  return <RoleLoginForm targetRole="student" />;
};

export default StudentLoginPage;
