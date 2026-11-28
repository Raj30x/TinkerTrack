import { StudentDashboardPage } from './StudentDashboardPage';
import { useAuth } from '@/hooks/useAuth';
import { Workspace } from '@/features/dashboard/Workspace';

export function DashboardPage() {
  const { isStaff } = useAuth();
  return isStaff ? <Workspace student={false} /> : <StudentDashboardPage />;
}

export default DashboardPage;
