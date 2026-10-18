import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation } from 'react-router-dom';
import {
  School,
  Wrench,
  Mail,
  User,
  Building,
  BadgeAlert,
  Loader2,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { authService } from '@/services/auth';
import { accessRequestSchema, type AccessRequestFormValues } from '@/schemas/auth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

interface AccessRequestPageProps {
  initialRole?: 'faculty' | 'lab_assistant';
}

export const AccessRequestPage: React.FC<AccessRequestPageProps> = ({ initialRole }) => {
  const location = useLocation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [submissionError, setSubmissionError] = useState<string | null>(null);

  // Determine role from prop or route path
  const targetRole: 'faculty' | 'lab_assistant' =
    initialRole || (location.pathname.includes('lab-assistant') ? 'lab_assistant' : 'faculty');

  const isFaculty = targetRole === 'faculty';
  const roleTitle = isFaculty ? 'Faculty' : 'Lab Assistant';
  const roleBadge = isFaculty ? 'Academic Tier' : 'Staff Tier';
  const IconComponent = isFaculty ? School : Wrench;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AccessRequestFormValues>({
    resolver: zodResolver(accessRequestSchema),
    defaultValues: {
      full_name: '',
      email: '',
      requested_role: targetRole,
      department: '',
      staff_or_employee_id: '',
      reason: '',
    },
  });

  const onSubmit = async (values: AccessRequestFormValues) => {
    setSubmissionError(null);
    setIsSubmitting(true);
    try {
      await authService.submitAccessRequest(values);
      setSubmittedEmail(values.email);
      setIsSubmitted(true);
      toast.success('Access request submitted', {
        description: 'Your request has been queued for laboratory administrator review.',
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to submit access request. Please try again.';
      setSubmissionError(message);
      toast.error('Submission failed', { description: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSubmitted) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12 sm:px-6 lg:px-8">
        <div className="w-full max-w-md space-y-6">
          <Card className="border-border bg-card shadow-sm text-center">
            <CardHeader className="pb-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-2">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <CardTitle className="text-xl font-bold text-foreground">
                Access Request Queued
              </CardTitle>
              <Badge variant="outline" className="mx-auto mt-1 font-mono text-[10px] uppercase">
                Pending Administrator Review
              </Badge>
              <CardDescription className="text-xs mt-2">
                Your request for <span className="font-semibold text-foreground">{roleTitle}</span> privileges has been recorded in the institutional queue.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-md border border-border bg-muted/40 p-3 text-left text-xs space-y-1">
                <p className="font-semibold text-foreground">What happens next?</p>
                <p className="text-muted-foreground text-[11px] leading-relaxed">
                  A laboratory administrator will verify your departmental affiliation and provision your account. You will receive activation updates at <span className="font-mono text-foreground font-semibold">{submittedEmail}</span>.
                </p>
              </div>

              <div className="pt-2 space-y-2">
                <Button asChild className="w-full text-xs font-medium">
                  <Link to="/auth">
                    Return to All Portals
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" className="w-full text-xs font-medium">
                  <Link to={isFaculty ? '/login/faculty' : '/login/lab-assistant'}>
                    Go to {roleTitle} Login
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-lg space-y-6">
        {/* Branding Header */}
        <div className="flex flex-col items-center text-center">
          <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${isFaculty ? 'bg-blue-500/10 text-blue-600' : 'bg-amber-500/10 text-amber-600'} shadow-sm`}>
            <IconComponent className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
            Request {roleTitle} Access
          </h1>
          <p className="mt-1 text-xs text-muted-foreground font-mono">
            TinkerTrack Electronics Laboratory
          </p>
        </div>

        {/* Form Card */}
        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-semibold text-foreground">
                Institutional Access Application
              </CardTitle>
              <Badge variant="secondary" className="text-[10px] uppercase font-mono">
                {roleBadge}
              </Badge>
            </div>
            <CardDescription className="text-xs">
              {isFaculty
                ? 'Faculty members may request access for course component allocation and capstone lab supervision.'
                : 'Laboratory assistants may request access for routine stock receipts, inventory checkouts, and hardware returns.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* Policy Disclosure Alert */}
            <div className="mb-4 flex items-start gap-2.5 rounded-md border border-primary/20 bg-primary/5 p-3 text-xs text-foreground">
              <ShieldCheck className="h-4 w-4 shrink-0 text-primary mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-semibold text-primary">Administrative Review Required:</span>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Submitting this request does not automatically grant privileges. An authorized Laboratory Administrator will review and approve your credentials.
                </p>
              </div>
            </div>

            {submissionError && (
              <div
                role="alert"
                className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{submissionError}</span>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <input type="hidden" value={targetRole} {...register('requested_role')} />

              {/* Full Name */}
              <div className="space-y-1.5">
                <Label htmlFor="full_name" className="text-xs font-medium">
                  Full Name <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">
                    <User className="h-4 w-4" />
                  </div>
                  <Input
                    id="full_name"
                    type="text"
                    placeholder="Dr. Alan Turing"
                    className="pl-9 text-xs"
                    aria-invalid={Boolean(errors.full_name)}
                    aria-describedby={errors.full_name ? 'name-error' : undefined}
                    {...register('full_name')}
                  />
                </div>
                {errors.full_name && (
                  <p id="name-error" className="text-[11px] text-destructive">{errors.full_name.message}</p>
                )}
              </div>

              {/* Institutional Email */}
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs font-medium">
                  Institutional Email <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">
                    <Mail className="h-4 w-4" />
                  </div>
                  <Input
                    id="email"
                    type="email"
                    placeholder={isFaculty ? 'faculty@university.edu' : 'assistant@university.edu'}
                    className="pl-9 text-xs"
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'email-error' : undefined}
                    {...register('email')}
                  />
                </div>
                {errors.email && (
                  <p id="email-error" className="text-[11px] text-destructive">{errors.email.message}</p>
                )}
              </div>

              {/* ID & Department */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="staff_or_employee_id" className="text-xs font-medium">
                    {isFaculty ? 'Faculty / Employee ID' : 'Staff / Student ID'} <span className="text-destructive">*</span>
                  </Label>
                  <div className="relative">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">
                      <BadgeAlert className="h-4 w-4" />
                    </div>
                    <Input
                      id="staff_or_employee_id"
                      type="text"
                      placeholder={isFaculty ? 'FAC-8042' : 'STF-5011'}
                      className="pl-9 text-xs"
                      aria-invalid={Boolean(errors.staff_or_employee_id)}
                      {...register('staff_or_employee_id')}
                    />
                  </div>
                  {errors.staff_or_employee_id && (
                    <p className="text-[11px] text-destructive">{errors.staff_or_employee_id.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="department" className="text-xs font-medium">
                    Department / Lab <span className="text-destructive">*</span>
                  </Label>
                  <div className="relative">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">
                      <Building className="h-4 w-4" />
                    </div>
                    <Input
                      id="department"
                      type="text"
                      placeholder="Electrical Engineering"
                      className="pl-9 text-xs"
                      aria-invalid={Boolean(errors.department)}
                      {...register('department')}
                    />
                  </div>
                  {errors.department && (
                    <p className="text-[11px] text-destructive">{errors.department.message}</p>
                  )}
                </div>
              </div>

              {/* Reason / Justification */}
              <div className="space-y-1.5">
                <Label htmlFor="reason" className="text-xs font-medium">
                  Justification & Course / Lab Assignment <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <Textarea
                    id="reason"
                    rows={3}
                    placeholder={
                      isFaculty
                        ? 'e.g. Instructor for EE301 Embedded Systems Laboratory and Senior Capstone Design Coordinator.'
                        : 'e.g. Appointed Lab Assistant for Fall 2026 electronics workbench stock maintenance and component issue desk.'
                    }
                    className="text-xs resize-none"
                    aria-invalid={Boolean(errors.reason)}
                    aria-describedby={errors.reason ? 'reason-error' : undefined}
                    {...register('reason')}
                  />
                </div>
                {errors.reason && (
                  <p id="reason-error" className="text-[11px] text-destructive">{errors.reason.message}</p>
                )}
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full text-xs font-medium mt-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting Access Request...
                  </>
                ) : (
                  <>
                    Submit Access Application
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
            </form>

            <div className="mt-5 border-t border-border pt-4 text-center text-xs text-muted-foreground">
              Already approved?{' '}
              <Link
                to={isFaculty ? '/login/faculty' : '/login/lab-assistant'}
                className="font-semibold text-primary hover:underline"
              >
                Sign In to {roleTitle} Portal
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Return to Portals Link */}
        <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
          <Link to="/auth" className="text-primary hover:underline font-medium">
            &larr; Return to All Portals
          </Link>
          <span className="font-mono text-[10px]">Institutional Workflow</span>
        </div>
      </div>
    </div>
  );
};

export default AccessRequestPage;
