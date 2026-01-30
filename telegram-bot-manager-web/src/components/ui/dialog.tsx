import { createPortal } from 'react-dom';

import { cn } from '../../lib/utils';
import { Card } from './card';

type DialogProps = {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
};

const sizes: Record<NonNullable<DialogProps['size']>, string> = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
};

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  size = 'md',
}: DialogProps) {
  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden
      />
      <Card className={cn('relative w-full overflow-hidden border-none', sizes[size])}>
        <div className="flex items-start justify-between gap-3 p-6">
          <div>
            {title && <h3 className="text-lg font-semibold">{title}</h3>}
            {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-muted-foreground transition hover:bg-muted"
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <div className="px-6 pb-6">{children}</div>
      </Card>
    </div>,
    document.body,
  );
}
