import { useState } from 'react';
import { UserRound } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/useAuth';
import { profileUpdateSchema, type ProfileUpdateFormValues } from '@/schemas/auth';
import { authService } from '@/services/auth';
import type { UserProfile } from '@/types';

const fields = [
  { name: 'full_name', label: 'Full name', autoComplete: 'name' },
  { name: 'department', label: 'Department' },
  { name: 'student_or_staff_id', label: 'Student or staff ID' },
  { name: 'phone', label: 'Phone', autoComplete: 'tel', type: 'tel' },
] as const;

export function EditProfileDialog({ user }: { user: UserProfile }) {
  const [open, setOpen] = useState(false);
  const { refreshProfile } = useAuth();
  const { register, reset, handleSubmit, formState: { errors, isSubmitting } } =
    useForm<ProfileUpdateFormValues>({ resolver: zodResolver(profileUpdateSchema) });

  function changeOpen(nextOpen: boolean) {
    if (isSubmitting) return;
    if (nextOpen) {
      reset({
        full_name: user.full_name,
        department: user.department ?? '',
        student_or_staff_id: user.student_id ?? '',
        phone: user.phone ?? '',
      });
    }
    setOpen(nextOpen);
  }

  async function save(values: ProfileUpdateFormValues) {
    try {
      await authService.updateProfile(user.id, values);
      await refreshProfile();
      toast.success('Profile updated');
      setOpen(false);
    } catch {
      toast.error('Could not update your profile. Please try again.');
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <UserRound size={17} aria-hidden="true" />
          Edit profile
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>Update your personal details.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(save)} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="profile-email">Sign-in email</Label>
            <Input id="profile-email" type="email" value={user.email} readOnly />
          </div>
          {fields.map(({ name, label, ...inputProps }) => (
            <div key={name} className="space-y-1">
              <Label htmlFor={name}>{label}</Label>
              <Input
                id={name}
                {...inputProps}
                {...register(name)}
                readOnly={isSubmitting}
                aria-invalid={Boolean(errors[name])}
                aria-describedby={errors[name] ? name + '-error' : undefined}
              />
              {errors[name] && (
                <p id={name + '-error'} className="text-sm text-destructive" role="alert">
                  {errors[name]?.message}
                </p>
              )}
            </div>
          ))}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={isSubmitting} onClick={() => changeOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : 'Save changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
