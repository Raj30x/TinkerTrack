import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { errorMessage } from '@/lib/errorMessage';

interface RemovalButtonProps {
  action: 'Delete user' | 'Remove request';
  subject: string;
  description: string;
  onConfirm: () => Promise<void>;
  onSuccess: () => void;
}

export function RemovalButton({ action, subject, description, onConfirm, onSuccess }: RemovalButtonProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const label = action + ' ' + subject;

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      await onConfirm();
    } catch (err) {
      setError(errorMessage(err, 'Could not complete this action. Please try again.'));
      return;
    } finally {
      setBusy(false);
    }
    setOpen(false);
    toast.success(action === 'Delete user' ? 'Account deleted' : 'Request removed');
    onSuccess();
  }

  return (
    <>
      <Button variant="ghost" size="action" title={action} aria-label={label}
        className="shrink-0 text-red-700 dark:text-red-400 hover:bg-destructive/10 hover:text-red-800 dark:hover:text-red-300"
        onClick={() => { setError(''); setOpen(true); }}>
        <Trash2 className="h-4 w-4" /> {action === 'Delete user' ? 'Delete' : 'Remove'}
      </Button>
      <Dialog open={open} onOpenChange={next => { if (!busy) setOpen(next); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="break-words">{label}?</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button size="action" variant="outline" disabled={busy} onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="action" variant="destructive" disabled={busy} onClick={confirm}>
              {busy ? 'Working…' : action}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
