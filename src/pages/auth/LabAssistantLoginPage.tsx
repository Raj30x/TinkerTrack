import React from 'react';
import { RoleLoginForm } from '@/features/auth/RoleLoginForm';

export const LabAssistantLoginPage: React.FC = () => {
  return <RoleLoginForm targetRole="lab_assistant" />;
};

export default LabAssistantLoginPage;
