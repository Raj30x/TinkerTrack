import { NavLink } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import {
  ClipboardList,
  Cpu,
  FileBarChart,
  LayoutDashboard,
  Users,
  X,
} from 'lucide-react';
import { EditProfileDialog } from '@/features/auth/EditProfileDialog';
import { useAuth } from '@/hooks/useAuth';

const links = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard },
  { label: 'Component Inventory', href: '/inventory', icon: Cpu },
  { label: 'Borrowing Requests', href: '/borrowing', icon: ClipboardList },
  { label: 'Reports & Audit', href: '/reports', icon: FileBarChart },
  { label: 'User Management', href: '/users', icon: Users },
];

export function Sidebar({
  isOpen = false,
  onClose,
}: {
  isOpen?: boolean;
  onClose?: () => void;
}) {
  const { isAdmin, isStaff, isAuthenticated, user } = useAuth();
  const content = (
    <>
      <div className="mb-10 flex items-center gap-3 px-2">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-white shadow-sm ring-1 ring-border">
          <img src="/favicon.svg" alt="" className="h-8 w-8" />
        </span>
        <div>
          <p className="text-lg font-bold tracking-tight">TinkerTrack</p>
          <p className="text-xs text-muted-foreground">AICTE IDEA Lab</p>
        </div>
      </div>
      <nav aria-label="Main navigation" className="space-y-1">
        {links
          .filter(
            (link) =>
              (link.href !== '/reports' || isStaff) &&
              (link.href !== '/users' || isAdmin),
          )
          .map((link) => (
            <NavLink
              key={link.href}
              end={link.href === '/'}
              to={link.href}
              onClick={onClose}
              className={({ isActive }) =>
                'flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors ' +
                (isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground')
              }
            >
              <link.icon size={17} />
              {link.label}
            </NavLink>
          ))}
        {isAuthenticated && user && <EditProfileDialog key={user.id} user={user} />}
      </nav>
    </>
  );
  const surface =
    'workspace-nav w-[235px] shrink-0 overflow-y-auto border-r border-border bg-card px-4 py-6 text-foreground';
  return (
    <>
      <aside className={surface + ' hidden lg:block'}>{content}</aside>
      <Dialog.Root open={isOpen} onOpenChange={(open) => !open && onClose?.()}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
          <Dialog.Content
            aria-describedby={undefined}
            className={surface + ' fixed inset-y-0 left-0 z-50'}
          >
            <Dialog.Title className="sr-only">Navigation</Dialog.Title>
            <Dialog.Close
              aria-label="Close navigation"
              className="absolute right-2 top-2 rounded p-1"
            >
              <X size={16} />
            </Dialog.Close>
            {content}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

export default Sidebar;
