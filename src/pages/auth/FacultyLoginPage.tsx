import React from 'react';
import { RoleLoginForm } from '@/features/auth/RoleLoginForm';

export const FacultyLoginPage: React.FC = () => {
  return <RoleLoginForm targetRole="faculty" />;
};

export default FacultyLoginPage;
