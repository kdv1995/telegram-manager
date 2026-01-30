import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import type { Bot } from '../lib/types';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

const schema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  token: z.string().max(255).optional(),
});

export type UpdateBotFormValues = z.infer<typeof schema>;

type Props = {
  bot: Bot;
  loading?: boolean;
  onSubmit: (values: UpdateBotFormValues) => Promise<void> | void;
};

export function UpdateBotForm({ bot, loading, onSubmit }: Props) {
  const form = useForm<UpdateBotFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: bot.name, token: '' },
  });

  useEffect(() => {
    form.reset({ name: bot.name, token: '' });
  }, [bot, form]);

  const handleSubmit = form.handleSubmit(async (values) => {
    await onSubmit(values);
  });

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="space-y-2">
        <Label htmlFor="name">Name</Label>
        <Input id="name" {...form.register('name')} />
        {form.formState.errors.name && (
          <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>
        )}
      </div>
      <div className="space-y-2">
        <Label htmlFor="token">
          Replace token <span className="text-muted-foreground">(optional)</span>
        </Label>
        <Input
          id="token"
          {...form.register('token')}
          placeholder="Leave blank to keep current token"
          autoComplete="off"
        />
        {form.formState.errors.token && (
          <p className="text-sm text-destructive">{form.formState.errors.token.message}</p>
        )}
      </div>
      <div className="flex items-center justify-end gap-2">
        <Button type="submit" disabled={loading} className="min-w-[120px]">
          {loading ? 'Saving…' : 'Save changes'}
        </Button>
      </div>
    </form>
  );
}
