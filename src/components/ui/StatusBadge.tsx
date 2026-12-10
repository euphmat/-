import { Ban, CircleCheck, Clock, CircleX } from 'lucide-react';
import { RESERVATION_STATUS_LABEL, type ReservationStatus } from '../../domain/types';

const CLASS: Record<ReservationStatus, string> = {
  confirmed: 'badge-success',
  pending: 'badge-warning',
  rejected: 'badge-danger',
  cancelled: 'badge-neutral',
};

export function StatusBadge({ status, past }: { status: ReservationStatus; past?: boolean }) {
  const Icon = status === 'confirmed' ? CircleCheck : status === 'pending' ? Clock : status === 'rejected' ? CircleX : Ban;
  const label = status === 'confirmed' && past ? '利用済み' : RESERVATION_STATUS_LABEL[status];
  return (
    <span className={`badge ${status === 'confirmed' && past ? 'badge-neutral' : CLASS[status]}`}>
      <Icon aria-hidden="true" />
      {label}
    </span>
  );
}
