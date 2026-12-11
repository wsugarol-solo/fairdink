import { useEffect } from 'react';
import { useSessionStore } from '../store/useSessionStore';

export function ToastBanner() {
  const toasts = useSessionStore((s) => s.toasts);
  const dismiss = useSessionStore((s) => s.dismissToast);

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 items-center">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} onDismiss={() => dismiss(t.id)} />
      ))}
    </div>
  );
}

function ToastItem({
  toast,
  onDismiss,
}: {
  toast: { id: string; message: string; undoAction?: () => void };
  onDismiss: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, 5000);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  return (
    <div className="flex items-center gap-3 bg-gray-800 dark:bg-gray-200 text-white dark:text-gray-900 px-4 py-2 rounded-lg shadow-lg text-sm">
      <span>{toast.message}</span>
      {toast.undoAction && (
        <button
          className="font-bold underline"
          onClick={() => { toast.undoAction?.(); onDismiss(); }}
        >
          Undo
        </button>
      )}
      <button onClick={onDismiss} className="ml-1 opacity-60 hover:opacity-100">✕</button>
    </div>
  );
}
