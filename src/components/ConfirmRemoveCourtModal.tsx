
import { useSessionStore } from '../store/useSessionStore';

interface Props {
  courtId: string;
  onClose: () => void;
}

export function ConfirmRemoveCourtModal({ courtId, onClose }: Props) {
  const removeCourt = useSessionStore((s) => s.removeCourt);
  const courts = useSessionStore((s) => s.courts);
  const court = courts.find((c) => c.id === courtId);

  function confirm() {
    removeCourt(courtId);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl p-6 max-w-sm w-full mx-4">
        <h2 className="text-lg font-bold mb-2 dark:text-white">Remove {court?.name}?</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Players on this court will be returned to the bench with <strong>#1 Priority</strong>.
        </p>
        <div className="flex gap-3">
          <button
            className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold"
            onClick={confirm}
          >
            Remove Court
          </button>
          <button
            className="flex-1 px-4 py-2 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-100 rounded-lg text-sm"
            onClick={onClose}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
