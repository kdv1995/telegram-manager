import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from './ui/button';
import { Dialog } from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';

const schema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  token: z.string().min(1, 'Token is required').max(255),
});

export type BotFormValues = z.infer<typeof schema>;

type Props = {
  open: boolean;
  loading?: boolean;
  onClose: () => void;
  onSubmit: (values: BotFormValues) => Promise<void> | void;
};

export function BotFormDialog({ open, loading, onClose, onSubmit }: Props) {
  const form = useForm<BotFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', token: '' },
  });

  useEffect(() => {
    if (open) {
      form.reset({ name: '', token: '' });
    }
  }, [open, form]);

  const handleSubmit = form.handleSubmit(async (values) => {
    await onSubmit(values);
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Create bot"
      description="Give your bot a friendly name and paste its Telegram token."
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-2">
          <Label htmlFor="name">Bot name</Label>
          <Input id="name" {...form.register('name')} placeholder="My helper bot" />
          {form.formState.errors.name && (
            <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="token">Telegram token</Label>
          <Input
            id="token"
            {...form.register('token')}
            placeholder="1234567:ABCDEF..."
            autoComplete="off"
          />
          {form.formState.errors.token && (
            <p className="text-sm text-destructive">{form.formState.errors.token.message}</p>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={loading} className="min-w-[120px]">
            {loading ? 'Creating...' : 'Create bot'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
