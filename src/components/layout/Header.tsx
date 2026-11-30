import { Menu, LogOut } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ReminderBell } from '@/features/borrowing/ReminderBell';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { useAuth } from '@/hooks/useAuth';

const names: Record<string, string> = {
  '/': 'Dashboard',
  '/inventory': 'Inventory',
  '/borrowing': 'Borrowing',
  '/users': 'Users',
  '/reports': 'Reports',
};

export function Header({ onMenuClick }: { onMenuClick: () => void }) {
  const { user, profile, role, isAuthenticated, signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const name = user?.full_name || profile?.full_name || 'Lab member';
  return (
    <header className="flex min-h-[60px] items-center gap-3 border-b border-border bg-card px-4 sm:px-7">
      <button
        onClick={onMenuClick}
        aria-label="Open navigation"
        className="rounded-md p-2 lg:hidden"
      >
        <Menu size={20} />
      </button>
      <span className="mr-auto text-sm font-semibold">
        {names[pathname] ?? 'Workspace'}
      </span>
      {isAuthenticated && user?.id && (role === 'student' || role === 'lab_assistant') && (
        <ReminderBell role={role} userId={user.id} />
      )}
      <ThemeToggle variant="header" />
      {isAuthenticated ? (
        <>
          <div className="hidden border-l border-border pl-4 text-right sm:block">
            <b className="block text-sm">{name}</b>
            <span className="block text-xs capitalize text-muted-foreground">
              {role?.replace(/_/g, ' ')}
            </span>
          </div>
          <button
            aria-label="Sign out"
            title="Sign out"
            className="rounded-lg p-2 hover:bg-muted"
            onClick={async () => {
              await signOut();
              navigate('/login', { replace: true });
            }}
          >
            <LogOut size={17} />
          </button>
        </>
      ) : (
        <Link to="/login">Sign in</Link>
      )}
    </header>
  );
}

export default Header;
