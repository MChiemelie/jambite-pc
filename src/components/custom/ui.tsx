import { Loader2, type LucideIcon } from "lucide-react";
import { getAvatarPreview } from "@/helpers/avatar";
import { cn } from "@/utilities";

type ButtonTone = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "long" | "short";

export function AppButton({
  label,
  onPress,
  disabled,
  tone = "primary",
  loading,
  icon: Icon,
  size = "long",
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  tone?: ButtonTone;
  loading?: boolean;
  icon?: LucideIcon;
  size?: ButtonSize;
}) {
  const baseClass =
    "inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-[16px] font-semibold transition-all active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none text-nowrap";

  const toneMap: Record<ButtonTone, string> = {
    primary: "bg-tint text-on-tint border-tint hover:opacity-90",
    secondary: "bg-success-bg text-tint border-border hover:opacity-90",
    ghost: "bg-transparent text-foreground border-border hover:bg-accent",
    danger: "bg-danger-bg text-danger-text border-border hover:opacity-90",
  };

  return (
    <button
      type="button"
      onClick={disabled || loading ? undefined : onPress}
      disabled={disabled || loading}
      className={`${baseClass} ${toneMap[tone]} ${size === "short" ? "w-fit" : "w-full"}`}
    >
      {loading ? (
        <Loader2 className="size-4 animate-spin" />
      ) : Icon ? (
        <Icon className="size-4" />
      ) : null}
      {label}
    </button>
  );
}

export function SurfaceCard({
  children,
  compact,
  className,
}: {
  children: React.ReactNode;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn("border bg-card", className)}
      style={{
        borderRadius: 20,
        borderWidth: 1,
        borderColor: "var(--color-border)",
        backgroundColor: "var(--color-surface)",
        padding: compact ? 12 : 20,
      }}
    >
      {children}
    </div>
  );
}

export function SectionHeading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-8">
      <div className="flex-1 flex-col gap-1">
        <h2
          className="text-[24px] font-bold tracking-tight"
          style={{ fontFamily: "var(--font-heading)" }}
        >
          {title}
        </h2>
        {subtitle ? (
          <p
            className="text-[14px] leading-5"
            style={{
              color: "var(--color-muted-foreground)",
              fontFamily: "var(--font-body)",
            }}
          >
            {subtitle}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <SurfaceCard>
      <div className="flex flex-col items-center gap-3 py-5">
        {Icon ? (
          <div
            className="rounded-full p-4"
            style={{ backgroundColor: "var(--color-success-bg)" }}
          >
            <Icon
              className="size-6"
              style={{ color: "var(--color-tint-text)" }}
            />
          </div>
        ) : null}
        <div className="text-center">
          <p
            className="font-semibold text-lg"
            style={{ color: "var(--color-foreground)" }}
          >
            {title}
          </p>
          <p
            className="mt-1 text-[14px] leading-5"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            {description}
          </p>
        </div>
        {action}
      </div>
    </SurfaceCard>
  );
}

export function ProgressBar({
  value,
  max = 100,
}: {
  value: number;
  max?: number;
}) {
  const safeMax = max > 0 ? max : 1;
  const width = Math.min(100, Math.max(0, (value / safeMax) * 100));
  return (
    <div
      className="h-2 overflow-hidden rounded-full"
      style={{ backgroundColor: "var(--color-track)" }}
    >
      <div
        className="h-full rounded-full transition-all"
        style={{ width: `${width}%`, backgroundColor: "var(--color-tint)" }}
      />
    </div>
  );
}

export function AvatarBadge({
  name,
  uri,
  size = 52,
}: {
  name: string;
  uri?: string | null;
  size?: number;
}) {
  const initials = name
    .split(/\s+/)
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  if (uri) {
    return (
      <div
        role="img"
        aria-label={name}
        className="rounded-full border bg-cover bg-center"
        style={{
          width: size,
          height: size,
          borderColor: "var(--color-border)",
          borderWidth: 1,
          backgroundImage: `url("${getAvatarPreview(uri, size, size)}")`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
    );
  }
  return (
    <div
      className="flex items-center justify-center rounded-full border"
      style={{
        width: size,
        height: size,
        backgroundColor: "var(--color-success-bg)",
        color: "var(--color-tint-text)",
        borderColor: "var(--color-border)",
        borderWidth: 1,
        fontSize: size * 0.35,
        fontWeight: 700,
      }}
    >
      {initials}
    </div>
  );
}

export function Pill({
  label,
  selected,
  locked,
  onPress,
  variant,
}: {
  label: string | number;
  selected?: boolean;
  locked?: boolean;
  onPress?: () => void;
  variant?: "accent" | "success" | "danger";
}) {
  const isSelected = Boolean(selected);

  const getStyles = () => {
    if (variant === "accent") {
      return {
        backgroundColor: "var(--color-tint)",
        borderColor: "var(--color-tint)",
        color: "var(--color-on-tint)",
      };
    }
    if (variant === "success") {
      return {
        backgroundColor: "var(--color-success-bg)",
        borderColor: "var(--color-tint)",
        color: "var(--color-tint-text)",
      };
    }
    if (variant === "danger") {
      return {
        backgroundColor: "var(--color-danger-bg)",
        borderColor: "var(--color-danger-text)",
        color: "var(--color-danger-text)",
      };
    }
    return {
      backgroundColor: isSelected
        ? "var(--color-success-bg)"
        : "var(--color-surface-alt)",
      borderColor: isSelected ? "var(--color-tint)" : "var(--color-border)",
      color: isSelected ? "var(--color-tint-text)" : "var(--color-muted-2)",
    };
  };

  const styles = getStyles();

  return (
    <button
      type="button"
      onClick={locked ? undefined : onPress}
      disabled={locked}
      className="rounded-full border px-3 py-2 text-sm font-medium transition-all disabled:opacity-70"
      style={styles}
    >
      {locked ? `${label} - locked` : String(label)}
    </button>
  );
}

export function SubjectCheckbox({
  label,
  selected,
  locked,
  onPress,
}: {
  label: string;
  selected?: boolean;
  locked?: boolean;
  onPress?: () => void;
}) {
  const isSelected = Boolean(selected);
  const bg = isSelected ? "var(--color-success-bg)" : "var(--color-surface)";
  const borderColor = isSelected ? "var(--color-tint)" : "var(--color-border)";
  const txt = isSelected ? "var(--color-tint-text)" : "var(--color-muted-2)";

  return (
    <button
      type="button"
      onClick={locked ? undefined : onPress}
      disabled={locked}
      className="flex w-full items-center gap-1.5 rounded-xl border p-2 text-left text-sm transition-all disabled:opacity-70"
      style={{ borderColor, backgroundColor: bg }}
    >
      <div
        className="flex size-4 items-center justify-center rounded border text-xs"
        style={{
          backgroundColor: isSelected
            ? "var(--color-tint)"
            : "var(--color-surface)",
          borderColor: isSelected ? "var(--color-tint)" : "var(--color-border)",
          color: isSelected ? "var(--color-on-tint)" : undefined,
        }}
      >
        {isSelected ? "✓" : null}
      </div>
      <span
        style={{
          color: txt,
          fontFamily: "var(--font-body)",
          fontWeight: 500,
          fontSize: 14,
        }}
      >
        {label}
      </span>
    </button>
  );
}

export function MetricTile({
  label,
  value,
  subtitle,
  icon: Icon,
}: {
  label: string;
  value: string;
  subtitle: string;
  icon?: LucideIcon;
}) {
  return (
    <SurfaceCard compact>
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-1">
          <span
            className="text-sm font-medium"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            {label}
          </span>
          {Icon ? (
            <div
              className="flex items-center justify-center rounded-full"
              style={{ padding: 8, backgroundColor: "var(--color-tint)" }}
            >
              <Icon
                className="size-4"
                style={{ color: "var(--color-on-tint)" }}
              />
            </div>
          ) : null}
        </div>
        <div className="flex flex-col gap-1">
          <p
            className="text-[20px] font-bold"
            style={{ color: "var(--color-foreground)" }}
          >
            {value}
          </p>
          <p
            className="text-[13px] leading-5"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            {subtitle}
          </p>
        </div>
      </div>
    </SurfaceCard>
  );
}

export function LoadingBlock({ label }: { label?: string }) {
  return (
    <div className="h-screen flex justify-center items-center w-full">
      <SurfaceCard className="mx-auto h-fit" compact>
        <div className="flex items-center gap-3 py-4">
          <Loader2
            className="size-6 animate-spin"
            style={{ color: "var(--color-tint-text)" }}
          />
          <p
            className="text-sm"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            {label ?? "Loading..."}
          </p>
        </div>
      </SurfaceCard>
    </div>
  );
}
