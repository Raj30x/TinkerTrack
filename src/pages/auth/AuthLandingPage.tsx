import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { AuthShell } from '@/components/layout/AuthShell';
import { AuthBrandHeader } from '@/components/layout/AuthBrandHeader';
import { Card } from '@/components/ui/card';

const portals = [
  { role: 'Student', login: '/login/student', access: '/register/student', label: 'New student? Create an account' },
  { role: 'Faculty', login: '/login/faculty', access: '/request-access/faculty', label: 'Need faculty access? Submit a request' },
  { role: 'Lab Assistant', login: '/login/lab-assistant', access: '/request-access/lab-assistant', label: 'Assigned as an assistant? Submit a request' },
  { role: 'Administrator', login: '/login/admin' },
];

export function AuthLandingPage() {
  return <AuthShell>
    <AuthBrandHeader subtitle="ELECTRONICS LAB" />
    <Card className="divide-y divide-border rounded-2xl border-border/60 bg-card/95 px-6 shadow-xl backdrop-blur">
      <h2 className="py-5 font-display text-xl font-semibold">Choose your sign-in portal</h2>
      {portals.map(portal => <div key={portal.login} className="py-3">
        <Link to={portal.login} aria-label={portal.role + ' sign in'} className="flex min-h-10 items-center justify-between rounded font-semibold hover:text-primary">
          {portal.role} Portal <ArrowRight size={16} aria-hidden />
        </Link>
        {portal.access ? <Link to={portal.access} className="inline-block py-1 text-sm text-primary hover:underline">{portal.label}</Link> :
          <p className="text-sm text-muted-foreground">Accounts are created by existing administrators.</p>}
      </div>)}
    </Card>
  </AuthShell>;
}

export default AuthLandingPage;
