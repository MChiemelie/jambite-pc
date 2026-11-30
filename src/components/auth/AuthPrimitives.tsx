import { Eye, EyeOff } from "lucide-react";
import type { InputHTMLAttributes } from "react";
import { useEffect, useRef, useState } from "react";

/** Small, mobile-shaped building blocks shared by every PC auth screen. */

export function AuthHeading({
  title,
  subtitle,
  image,
}: {
  title: string;
  subtitle: string;
  image: string;
}) {
  return (
    <div className="auth-head">
      <img
        className="auth-head-icon"
        src={`/images/auth/${image}.png`}
        alt=""
        aria-hidden="true"
      />
      <div className="auth-head-text">
        <h1 className="auth-title">{title}</h1>
        <p className="auth-subtitle">{subtitle}</p>
      </div>
    </div>
  );
}

export function AuthField({
  id,
  label,
  inputClassName,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  inputClassName?: string;
}) {
  return (
    <div className="auth-field">
      <label className="auth-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className={`auth-input ${inputClassName ?? ""}`}
        {...props}
      />
    </div>
  );
}

export function AuthPasswordField({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  disabled,
  autoFocus,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  // A2: focus the first field on entry without the autoFocus attribute.
  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);
  return (
    <div className="auth-field">
      <label className="auth-label" htmlFor={id}>
        {label}
      </label>
      <div className="auth-input-wrap">
        <input
          id={id}
          className="auth-input auth-input--with-toggle"
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          disabled={disabled}
          ref={inputRef}
        />
        <button
          type="button"
          className="auth-password-toggle"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}

export function AuthError({ message }: { message: string | null }) {
  if (!message) return null;
  return <div className="auth-error">{message}</div>;
}

export function AuthButton({
  label,
  onPress,
  disabled,
  busy,
  tone = "primary",
  type = "button",
  tabIndex,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  busy?: boolean;
  tone?: "primary" | "ghost";
  type?: "button" | "submit";
  tabIndex?: number;
}) {
  return (
    <button
      type={type}
      tabIndex={tabIndex}
      className={`auth-btn auth-btn--${tone}`}
      disabled={disabled || busy}
      onClick={onPress}
    >
      {busy ? <span className="auth-spinner" aria-hidden="true" /> : null}
      {label}
    </button>
  );
}

export function AuthFooter({
  prompt,
  action,
  onAction,
  disabled,
  tabIndex,
}: {
  prompt: string;
  action: string;
  onAction: () => void;
  disabled?: boolean;
  tabIndex?: number;
}) {
  return (
    <p className="auth-footer">
      {prompt}{" "}
      <button
        type="button"
        className="auth-link-button"
        onClick={onAction}
        disabled={disabled}
        tabIndex={tabIndex}
      >
        {action}
      </button>
    </p>
  );
}

export function AuthForgotLink({
  onPress,
  disabled,
  tabIndex,
}: {
  onPress: () => void;
  disabled?: boolean;
  tabIndex?: number;
}) {
  return (
    <button
      type="button"
      className="auth-link-button auth-forgot"
      onClick={onPress}
      disabled={disabled}
      tabIndex={tabIndex}
    >
      Forgot password?
    </button>
  );
}

export function AuthTextButton({
  label,
  onPress,
  disabled,
  className,
  tabIndex,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  className?: string;
  tabIndex?: number;
}) {
  return (
    <button
      type="button"
      className={`auth-text-button ${className ?? ""}`}
      onClick={onPress}
      disabled={disabled}
      tabIndex={tabIndex}
    >
      {label}
    </button>
  );
}

/** Mobile's Google button uses google.png (not an SVG) and an ellipsis label. */
export function AuthGoogleButton({
  busy,
  disabled,
  onPress,
  onCancel,
  tabIndex,
}: {
  busy: boolean;
  disabled?: boolean;
  onPress: () => void;
  onCancel: () => void;
  tabIndex?: number;
}) {
  return (
    <>
      <button
        type="button"
        className="auth-google-btn"
        disabled={busy || disabled}
        onClick={onPress}
        aria-busy={busy}
        tabIndex={tabIndex}
      >
        {busy ? (
          <span className="auth-spinner" aria-hidden="true" />
        ) : (
          <img src="/images/auth/google.png" alt="" aria-hidden="true" />
        )}
        {busy ? "Signing in with Google…" : "Continue with Google"}
      </button>
      {busy ? <AuthTextButton label="Cancel" onPress={onCancel} /> : null}
    </>
  );
}
