import { useState } from 'react';

import { formatDateTime } from '../lib/utils';
import type { BotUpdate } from '../lib/types';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

type Props = {
  updates: BotUpdate[];
  loading?: boolean;
  onLoadMore?: () => void;
  hasMore?: boolean;
};

export function UpdatesList({ updates, loading, onLoadMore, hasMore }: Props) {
  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Latest updates</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Loading updates…</p>
        </CardContent>
      </Card>
    );
  }

  if (!updates.length) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Latest updates</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No updates yet.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Latest updates</CardTitle>
        <Badge variant="outline">{updates.length} events</Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        {updates.map((update) => (
          <UpdateItem key={update.id} update={update} />
        ))}
        {hasMore && onLoadMore && (
          <div className="pt-1">
            <Button variant="outline" className="w-full" onClick={onLoadMore}>
              Load more
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function UpdateItem({ update }: { update: BotUpdate }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-xl border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Badge variant="outline" className="uppercase">
            {update.type}
          </Badge>
          <span className="text-sm text-muted-foreground">
            {formatDateTime(update.receivedAt)}
          </span>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setOpen((v) => !v)}>
          {open ? 'Hide JSON' : 'View JSON'}
        </Button>
      </div>
      {open && (
        <pre className="mt-3 max-h-96 overflow-auto rounded-lg bg-muted p-3 text-xs leading-relaxed">
          {JSON.stringify(update.payload, null, 2)}
        </pre>
      )}
    </div>
  );
}
