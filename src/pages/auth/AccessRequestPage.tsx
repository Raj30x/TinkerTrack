import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation } from 'react-router-dom';
import { AccountField, AccountLayout, AccountSubmit } from '@/features/auth/AccountLayout';
import { staffRegistrationSchema, type AccessRequestFormValues } from '@/schemas/auth';
import { authService } from '@/services/auth';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

type StaffRole = AccessRequestFormValues['requested_role'];

export function AccessRequestPage({ initialRole }: { initialRole?: StaffRole }) {
  const { pathname } = useLocation();
  const role = initialRole ?? (pathname.includes('lab-assistant') ? 'lab_assistant' : 'faculty');
  return <StaffRequest key={role} role={role} />;
}

function StaffRequest({ role }: { role: StaffRole }) {
  const faculty = role === 'faculty';
  const title = faculty ? 'Faculty' : 'Lab Assistant';
  const login = faculty ? '/login/faculty' : '/login/lab-assistant';
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [error, setError] = useState('');
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<AccessRequestFormValues>({
    resolver: zodResolver(staffRegistrationSchema),
    defaultValues: { requested_role: role, reason: '' },
  });

  async function submit(values: AccessRequestFormValues) {
    setError('');
    try {
      if (faculty) {
        const result = await authService.registerFaculty(values, values.password ?? '');
        setNeedsConfirmation(result.needsEmailConfirmation);
      } else {
        await authService.submitAccessRequest({ ...values, requested_role: role });
      }
      setSubmittedEmail(values.email);
    } catch {
      setError('We could not submit your request. Check your connection and try again. If this continues, contact the lab administrator.');
    }
  }

  if (submittedEmail) return (
    <AccountLayout title="Access Request Queued"
      description={<>Your {title.toLowerCase()} request for <strong>{submittedEmail}</strong> is pending administrator review.</>}>
      {needsConfirmation && <p className="mb-6 text-sm leading-6">Check your email for the link to confirm your account before signing in.</p>}
      <Button asChild size="action"><Link to={login}>Back to sign in</Link></Button>
    </AccountLayout>
  );

  return (
    <AccountLayout active={title} login={login} title={faculty ? 'Register Faculty Account' : 'Request Lab Assistant Access'}
      description="Use your college email address. A lab administrator will review your request before granting access.">
      <form noValidate onSubmit={handleSubmit(submit)} className="space-y-5">
        <fieldset disabled={isSubmitting} className="grid min-w-0 gap-4 sm:grid-cols-2">
          <legend className="sr-only">Staff details</legend>
          <AccountField field={register('full_name')} label="Full name" autoComplete="name" error={errors.full_name?.message} />
          <AccountField field={register('email')} label="Email address" autoComplete="email" type="email" error={errors.email?.message} />
          <AccountField field={register('staff_or_employee_id')} label={faculty ? 'Faculty / Employee ID' : 'Staff / Employee ID'} error={errors.staff_or_employee_id?.message} />
          <AccountField field={register('department')} label="Department" error={errors.department?.message} />
          {faculty && <>
            <AccountField field={register('password')} label="Password" type="password" autoComplete="new-password" error={errors.password?.message} />
            <AccountField field={register('confirmPassword')} label="Confirm password" type="password" autoComplete="new-password" error={errors.confirmPassword?.message} />
          </>}
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="reason" className="block text-sm font-medium">Access justification</label>
            <Textarea {...register('reason')} id="reason" required maxLength={500} rows={3}
              placeholder={faculty ? 'Which courses or projects do you supervise?' : 'Which lab duties will you perform?'}
              aria-invalid={!!errors.reason} aria-describedby={errors.reason ? 'reason-error reason-help' : 'reason-help'}
              className="resize-y rounded-lg border-slate-400 bg-transparent text-base shadow-none dark:border-slate-500 dark:focus-visible:border-indigo-400 aria-[invalid=true]:border-red-500 sm:text-sm" />
            <div id="reason-help" className="flex justify-between text-[13px] text-muted-foreground">
              <span>Minimum 10 characters</span><span>{watch('reason').length} / 500</span>
            </div>
            {errors.reason && <p id="reason-error" className="text-[13px] text-red-700 dark:text-red-300">{errors.reason.message}</p>}
          </div>
        </fieldset>
        <AccountSubmit busy={isSubmitting} error={error}>{faculty ? 'Register and request access' : 'Submit request'}</AccountSubmit>
      </form>
    </AccountLayout>
  );
}

export default AccessRequestPage;
