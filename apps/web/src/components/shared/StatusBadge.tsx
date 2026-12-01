import * as React from 'react';
import { Badge } from '@/components/ui/badge';

interface StatusBadgeProps {
  status: 'UP' | 'DOWN' | 'OK' | 'ERROR' | 'PENDING' | 'ACTIVE' | 'INACTIVE' | (string & {});
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  switch (status) {
    case 'UP':
    case 'OK':
    case 'ACTIVE':
    case 'CONFIRMED':
    case 'COMPLETED':
      return <Badge variant="success">{status}</Badge>;
    case 'DOWN':
    case 'ERROR':
    case 'INACTIVE':
    case 'CANCELLED':
    case 'REJECTED':
      return <Badge variant="destructive">{status}</Badge>;
    case 'PENDING':
    case 'IN_PROGRESS':
      return <Badge variant="secondary">{status}</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
};
