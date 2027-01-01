import { AlertCircle, Inbox, Loader2 } from 'lucide-react';

export function LoadingStateCard({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="rounded-[24px] bg-[#1C1B1A] p-8 flex flex-col items-center justify-center text-center gap-3">
      <Loader2 className="w-6 h-6 text-[#3F8F77] animate-spin" />
      <p className="text-sm text-[#8A8886]">{label}</p>
    </div>
  );
}

export function EmptyStateCard({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-[24px] bg-[#1C1B1A] p-8 flex flex-col items-center justify-center text-center gap-3">
      <div className="w-11 h-11 rounded-2xl bg-[#262523] flex items-center justify-center text-[#8A8886]">
        <Inbox className="w-5 h-5" />
      </div>
      <div className="max-w-xs space-y-1">
        <p className="text-base font-semibold text-white">{title}</p>
        <p className="text-sm text-[#8A8886]">{description}</p>
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-2 min-h-[44px] px-5 py-2.5 rounded-2xl bg-white text-[#0B0B0B] text-sm font-semibold hover:bg-white/90 transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorStateCard({
  title = 'Something went wrong',
  description,
  onRetry,
}: {
  title?: string;
  description: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-[24px] bg-[#1C1B1A] border border-white/10 p-6 flex flex-col items-center justify-center text-center gap-3">
      <div className="w-11 h-11 rounded-2xl bg-[#262523] flex items-center justify-center text-white">
        <AlertCircle className="w-5 h-5" />
      </div>
      <div className="max-w-xs space-y-1">
        <p className="text-base font-semibold text-white">{title}</p>
        <p className="text-sm text-[#8A8886]">{description}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 min-h-[44px] px-5 py-2.5 rounded-2xl bg-white text-[#0B0B0B] text-sm font-semibold hover:bg-white/90 transition-colors"
        >
          Try Again
        </button>
      )}
    </div>
  );
}
