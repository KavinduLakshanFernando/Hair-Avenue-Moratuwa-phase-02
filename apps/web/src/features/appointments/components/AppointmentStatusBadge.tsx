import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import type { AppointmentStatus } from '../schemas/appointment.schema';

interface AppointmentStatusBadgeProps {
  status: AppointmentStatus | string;
  className?: string;
}

export const AppointmentStatusBadge: React.FC<AppointmentStatusBadgeProps> = ({
  status,
  className = '',
}) => {
  switch (status) {
    case 'BOOKED':
      return (
        <Badge
          variant="outline"
          className={`border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-50 ${className}`}
        >
          Booked
        </Badge>
      );
    case 'CONFIRMED':
      return (
        <Badge
          variant="outline"
          className={`border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-50 ${className}`}
        >
          Confirmed
        </Badge>
      );
    case 'CHECKED_IN':
      return (
        <Badge
          variant="outline"
          className={`border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-50 ${className}`}
        >
          Arrived
        </Badge>
      );
    case 'IN_SERVICE':
      return (
        <Badge
          variant="outline"
          className={`border-purple-300 bg-purple-50 text-purple-700 hover:bg-purple-50 ${className}`}
        >
          In Service
        </Badge>
      );
    case 'COMPLETED':
      return (
        <Badge
          variant="outline"
          className={`border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-50 ${className}`}
        >
          Completed
        </Badge>
      );
    case 'CANCELLED':
      return (
        <Badge
          variant="destructive"
          className={className}
        >
          Cancelled
        </Badge>
      );
    case 'NO_SHOW':
      return (
        <Badge
          variant="secondary"
          className={`bg-slate-200 text-slate-700 ${className}`}
        >
          No Show
        </Badge>
      );
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
};
