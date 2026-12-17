import type { UserRole } from '@/types';

interface Portal {
  name: string;
  login: string;
  description: string;
  access?: string;
  prompt?: string;
}

export const portals: Record<UserRole, Portal> = {
  student: {
    name: 'Student', login: '/login/student',
    description: 'Sign in to request components, track approvals and check return dates.',
    access: '/register/student', prompt: 'New student?',
  },
  faculty: {
    name: 'Faculty', login: '/login/faculty',
    description: 'Sign in to review student requests and approve component loans.',
    access: '/request-access/faculty', prompt: 'Need faculty access?',
  },
  lab_assistant: {
    name: 'Lab Assistant', login: '/login/lab-assistant',
    description: 'Sign in to issue components, record returns and check overdue loans.',
    access: '/request-access/lab-assistant', prompt: 'Assigned as an assistant?',
  },
  admin: {
    name: 'Administrator', login: '/login/admin',
    description: 'Sign in to manage accounts, inventory and lab access.',
  },
};

export const signInLinks = Object.fromEntries(Object.values(portals).map(p => [p.name, p.login]));
