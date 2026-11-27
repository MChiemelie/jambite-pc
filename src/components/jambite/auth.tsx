import type { InputHTMLAttributes, ReactNode } from "react";

/**
 * Shared building blocks for the auth screens (sign in, sign up, verify email,
 * forgot password, reset password) so every screen reads and lays out the same.
 */

const inputClass =
  "w-full rounded-xl border border-input bg-background px-3.5 py-3 text-[15px] text-foreground outline-none transition placeholder:text-muted-foreground focus:ring-1 focus:ring-ring";

/** Two-panel auth shell: brand artwork on the left, the form on the right. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground">
      <div className="relative hidden w-1/2 items-center justify-center md:flex bg-black">
        <img
          src="/images/login/6.jpg"
          alt="Student studying"
          className="absolute inset-0 h-full w-full object-cover"
        />
      </div>

      <div className="flex w-full items-center justify-center md:w-1/2 p-6 sm:p-8">
        <div className="mx-auto flex w-full max-w-sm flex-col gap-6">
          {children}
        </div>
      </div>
    </div>
  );
}

export function AuthBrand() {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <img src="/images/logo/1.png" className="w-16 squircle" alt="Jambite" />
    </div>
  );
}

export function AuthHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex flex-col gap-1 text-center">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">
        {title}
      </h1>
      <p className="text-sm text-muted-foreground">{subtitle}</p>
    </div>
  );
}

/** Labelled text input used by every auth form. */
export function AuthField({
  id,
  label,
  inputClassName,
  ...inputProps
}: InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  inputClassName?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-[13px] font-medium text-muted-foreground"
      >
        {label}
      </label>
      <input
        id={id}
        className={`${inputClass} ${inputClassName ?? ""}`}
        {...inputProps}
      />
    </div>
  );
}

export function AuthError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
      {message}
    </div>
  );
}

/**
 * The "Don't have an account? Sign up" line that replaces the old sign-in /
 * sign-up tab switcher.
 */
export function AuthQuestion({
  prompt,
  actionLabel,
  onAction,
}: {
  prompt: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <p className="text-center text-sm text-muted-foreground">
      {prompt}{" "}
      <button
        type="button"
        onClick={onAction}
        className="font-semibold text-tint hover:underline"
      >
        {actionLabel}
      </button>
    </p>
  );
}

function GoogleLogo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
        fill="#EA4335"
      />
    </svg>
  );
}

export function GoogleButton({
  loading,
  disabled,
  onPress,
}: {
  loading: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      onClick={disabled || loading ? undefined : onPress}
      disabled={disabled || loading}
      className="flex w-full items-center justify-center gap-3 rounded-2xl border border-border bg-background px-4 py-3 text-[15px] font-semibold text-foreground transition hover:bg-muted focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50 cursor-pointer"
    >
      <GoogleLogo className="size-4" />
      {loading ? "Signing in with Google..." : "Continue with Google"}
    </button>
  );
}
