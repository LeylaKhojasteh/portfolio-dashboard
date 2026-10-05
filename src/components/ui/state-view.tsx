"use client";

interface StateViewProps {
  loading?: boolean;
  error?: string | null;
  emptyMessage?: string;
}

export function StateView({ loading, error, emptyMessage }: StateViewProps) {
  if (loading) {
    return (
      <div className="flex items-center justify-center px-4 py-8 text-[11px] text-ink-muted">
        {emptyMessage ?? "Loading..."}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center px-4 py-8 text-[11px] text-negative">
        {error}
      </div>
    );
  }

  return null;
}
