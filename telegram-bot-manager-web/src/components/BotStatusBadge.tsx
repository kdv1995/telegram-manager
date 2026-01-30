import { Badge } from './ui/badge';

type Props = {
  status: 'STOPPED' | 'RUNNING' | 'ERROR';
};

export function BotStatusBadge({ status }: Props) {
  const map = {
    STOPPED: { label: 'Stopped', variant: 'outline' as const },
    RUNNING: { label: 'Running', variant: 'secondary' as const },
    ERROR: { label: 'Error', variant: 'destructive' as const },
  };

  const config = map[status] ?? map.STOPPED;

  return (
    <Badge variant={config.variant} className="px-3 py-1">
      {config.label}
    </Badge>
  );
}
