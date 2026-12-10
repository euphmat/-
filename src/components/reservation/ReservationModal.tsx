import { ExternalLink } from "lucide-react";
import { Link } from "react-router";
import { useSimulatedLoad } from "../../store/network";
import { useAppStore } from "../../store/store";
import { Spinner } from "../ui/Spinner";
import { Modal } from "../ui/Modal";
import { ReservationDetail } from "./ReservationDetail";

/** 予約 ID を受け取り詳細をモーダル表示（タイムライン・カレンダーから利用） */
export function ReservationModal({
  id,
  onClose,
}: {
  id: string | null;
  onClose: () => void;
}) {
  const reservation = useAppStore((s) =>
    id ? s.reservations.find((r) => r.id === id) : undefined,
  );
  const loading = useSimulatedLoad(id);
  return (
    <Modal
      open={!!id && !!reservation}
      onClose={onClose}
      title="予約の詳細"
      size="lg"
      footer={
        reservation && !loading ? (
          <Link
            className="btn btn-ghost btn-sm"
            to={`/reservations/${reservation.id}`}
            onClick={onClose}
          >
            <ExternalLink /> 詳細ページを開く
          </Link>
        ) : null
      }
    >
      {reservation &&
        (loading ? (
          <div className="modal-loading" role="status">
            <Spinner size="md" />
            <span>読み込み中…</span>
          </div>
        ) : (
          <ReservationDetail
            reservation={reservation}
            onDone={onClose}
            compact
          />
        ))}
    </Modal>
  );
}
