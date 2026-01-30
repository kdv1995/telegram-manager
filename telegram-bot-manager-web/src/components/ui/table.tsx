import { cn } from '../../lib/utils';

export function Table(props: React.HTMLAttributes<HTMLTableElement>) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border shadow-soft">
      <table className={cn('min-w-full divide-y divide-border bg-card', props.className)}>
        {props.children}
      </table>
    </div>
  );
}

export function THead(props: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
      {props.children}
    </thead>
  );
}

export function TBody(props: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className="divide-y divide-border">{props.children}</tbody>;
}

export function TR(props: React.HTMLAttributes<HTMLTableRowElement>) {
  return <tr className="hover:bg-muted/40" {...props} />;
}

export function TH(props: React.ThHTMLAttributes<HTMLTableHeaderCellElement>) {
  return <th className={cn('px-4 py-3 text-left font-semibold', props.className)} {...props} />;
}

export function TD(props: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn('px-4 py-3 align-middle text-sm', props.className)} {...props} />;
}
