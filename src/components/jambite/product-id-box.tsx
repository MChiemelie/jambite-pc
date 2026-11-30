import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type ProductIdBoxProps = {
  productId: string;
  compact?: boolean;
};

/**
 * The single Product ID presentation + Copy behaviour, shared by the
 * activation page and the guide modal. A clipboard failure is shown inline
 * so it is never silently swallowed.
 */
export function ProductIdBox({
  productId,
  compact = false,
}: ProductIdBoxProps) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const copyProductId = async () => {
    if (!productId) return;
    setError(null);
    try {
      await navigator.clipboard.writeText(productId);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setError(
        "Could not copy the Product ID. Select it and copy it manually.",
      );
    }
  };

  const copyButton = (
    <button
      type="button"
      onClick={() => void copyProductId()}
      disabled={!productId}
      className={
        compact
          ? "flex shrink-0 items-center gap-1 rounded-md border border-border px-2 py-1 text-xs font-medium disabled:opacity-40"
          : "flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium disabled:opacity-40"
      }
      style={{
        backgroundColor: copied ? "var(--color-success-bg)" : "transparent",
      }}
    >
      {copied ? (
        <Check
          className="h-3.5 w-3.5"
          style={{ color: "var(--color-tint-text)" }}
        />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
      {copied ? "Copied" : "Copy"}
    </button>
  );

  if (compact) {
    return (
      <div className="mt-1 flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-2 py-1">
          <span className="select-all font-mono text-xs tracking-wider">
            {productId || "Preparing ID..."}
          </span>
          {copyButton}
        </div>
        {error && <span className="text-[11px] text-destructive">{error}</span>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-muted/40 p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
          Product ID
        </span>
        {copyButton}
      </div>
      <span className="select-all font-mono text-base font-semibold tracking-wider">
        {productId || "Preparing product ID..."}
      </span>
      <span className="text-xs leading-6 text-muted-foreground">
        Copy this Product ID to generate your activation key online or via an
        agent.
      </span>
      {error && <span className="text-xs text-destructive">{error}</span>}
    </div>
  );
}
