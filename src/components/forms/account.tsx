import { AlertCircle, LogOut, RefreshCcw, Save, Trash2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { z } from "zod";
import {
  AppButton,
  AvatarBadge,
  Pill,
  SectionHeading,
  SurfaceCard,
} from "@/components/jambite/ui";
import { subjects } from "@/data/subjects";
import { updateProfile } from "@/services";
import type { User } from "@/types";

const ENGLISH = subjects[0];

const accountSchema = z.object({
  fullname: z.string().trim().min(2, "Full name is required."),
  birthday: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Birthday must use YYYY-MM-DD."),
  phone: z.string().trim().min(10, "Phone number is too short."),
  gender: z.enum(["male", "female"], { message: "Gender is required." }),
  location: z.string().trim().min(1, "Location is required."),
  subjects: z
    .array(z.string())
    .refine(
      (value) => value.includes(ENGLISH) && value.length === 4,
      "Choose exactly four subjects including Use of English.",
    ),
});

type FormState = z.infer<typeof accountSchema> & { email: string };
type FormErrors = Partial<Record<keyof FormState, string>>;

function createFormState(user: User): FormState {
  return {
    fullname: user.fullname || "",
    email: user.email || "",
    birthday: user.birthday
      ? new Date(user.birthday).toISOString().split("T")[0]
      : "",
    phone: user.phone || "",
    gender: (user.gender as "male" | "female") || "male",
    location: user.location || "",
    subjects:
      user.subjects && user.subjects.length > 0
        ? user.subjects.map((s: string) => {
            const found = subjects.find((key) => key === s);
            return found || s;
          })
        : [ENGLISH],
  };
}

function normalizeForm(form: FormState) {
  const selectedSubjects = Array.from(new Set(form.subjects))
    .filter(Boolean)
    .slice(0, 4);
  if (!selectedSubjects.includes(ENGLISH)) {
    selectedSubjects.unshift(ENGLISH);
  }
  return {
    ...form,
    fullname: form.fullname.trim(),
    birthday: form.birthday.trim(),
    phone: form.phone.trim(),
    location: form.location.trim(),
    subjects: selectedSubjects,
  };
}

function mapZodIssues(formError: z.ZodError) {
  const errors: FormErrors = {};
  for (const issue of formError.issues) {
    const key = issue.path[0] as keyof FormState;
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  editable = true,
  inputType,
  error,
}: {
  label: string;
  value: string;
  onChangeText?: (text: string) => void;
  placeholder?: string;
  editable?: boolean;
  inputType?: string;
  error?: string;
}) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <input
        value={value}
        onChange={(e) => onChangeText?.(e.target.value)}
        disabled={!editable}
        placeholder={placeholder}
        type={inputType || "text"}
        className={`w-full rounded-2xl border bg-card px-4 py-3 font-sans text-base text-foreground placeholder:text-muted-foreground ${
          editable ? "border-border" : "border-border bg-muted"
        }`}
      />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

export default function Account({
  user,
  onSignOut,
  onDeleteAccount,
}: {
  user: User;
  onSignOut?: () => Promise<void>;
  onDeleteAccount?: () => Promise<void>;
}) {
  const [form, setForm] = useState<FormState>(() => createFormState(user));
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const userId = user.id;
  const prevUserId = useRef(userId);
  if (prevUserId.current !== userId) {
    prevUserId.current = userId;
    setForm(createFormState(user));
    setErrors({});
  }

  const initialForm = useMemo(() => createFormState(user), [user]);
  const hasChanges =
    JSON.stringify(normalizeForm(form)) !==
    JSON.stringify(normalizeForm(initialForm));

  function updateField<Key extends keyof FormState>(
    key: Key,
    value: FormState[Key],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function toggleSubject(subject: string) {
    if (subject === ENGLISH) return;
    const alreadySelected = form.subjects.includes(subject);
    if (alreadySelected) {
      updateField(
        "subjects",
        form.subjects.filter((s) => s !== subject),
      );
      return;
    }
    if (form.subjects.length >= 4) {
      setErrors((prev) => ({
        ...prev,
        subjects: "Choose exactly four subjects including Use of English.",
      }));
      return;
    }
    updateField("subjects", [...form.subjects, subject]);
  }

  async function handleSave() {
    const normalized = normalizeForm(form);
    const parsed = accountSchema.safeParse(normalized);
    if (!parsed.success) {
      setErrors(mapZodIssues(parsed.error));
      return;
    }
    setErrors({});
    try {
      setSaving(true);
      await updateProfile(parsed.data);
      setForm(createFormState(user));
    } catch (err: any) {
      setErrors({ fullname: err?.message || "Failed to save" });
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    try {
      setSigningOut(true);
      await onSignOut?.();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="flex flex-1" style={{ overflow: "auto" }}>
      <div
        className="flex flex-col gap-6 p-6"
        style={{ width: "95%", margin: "0 auto" }}
      >
        <div className="flex w-full gap-4 justify-between items-center">
          <SurfaceCard className="w-2/5">
            <div className="flex flex-col gap-5">
              <div className="flex flex-row items-start justify-between gap-3">
                <div className="flex-1 space-y-2">
                  <SectionHeading
                    title="Account settings"
                    subtitle="Set up your account and preferred subjects."
                  />
                  <div className="flex flex-row flex-wrap gap-2">
                    <Pill
                      label={
                        hasChanges ? "Unsaved changes" : "All changes saved"
                      }
                      selected={hasChanges}
                    />
                    <Pill label={`${form.subjects.length}/4 subjects`} />
                  </div>
                </div>
                <AvatarBadge name={user.fullname} size={72} />
              </div>

              <div className="rounded-2xl bg-muted p-4">
                <p className="text-base font-semibold text-foreground">
                  {user.fullname}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {user.email}
                </p>
              </div>
              <AppButton
                label="Sign out"
                tone="danger"
                icon={LogOut}
                loading={signingOut}
                onPress={() => handleSignOut()}
              />
            </div>
          </SurfaceCard>

          <SurfaceCard className="flex flex-1">
            <div className="flex flex-col gap-4">
              <SectionHeading
                title="Preferred subjects"
                subtitle="Choose exactly four subjects. Use of English stays locked in."
              />

              <div className="flex flex-row flex-wrap gap-2">
                {subjects.map((subject) => {
                  const selected = form.subjects.includes(subject);
                  const locked = subject === ENGLISH;
                  return (
                    <Pill
                      key={subject}
                      label={subject}
                      selected={selected}
                      locked={locked}
                      onPress={() => toggleSubject(subject)}
                    />
                  );
                })}
              </div>

              {errors.subjects ? (
                <div className="flex flex-row items-center gap-2 rounded-2xl bg-destructive/10 px-4 py-3">
                  <AlertCircle className="size-4 shrink-0 text-destructive" />
                  <p className="flex-1 text-sm text-destructive">
                    {errors.subjects}
                  </p>
                </div>
              ) : null}

              <div className="flex flex-row gap-3">
                <div className="flex-1">
                  <AppButton
                    label="Save changes"
                    icon={Save}
                    loading={saving}
                    disabled={!hasChanges || saving}
                    onPress={() => handleSave()}
                  />
                </div>
                <div className="flex-1">
                  <AppButton
                    label="Refresh"
                    tone="secondary"
                    icon={RefreshCcw}
                    disabled={saving}
                    onPress={() => {
                      setForm(createFormState(user));
                      setErrors({});
                    }}
                  />
                </div>
              </div>
            </div>
          </SurfaceCard>
        </div>

        <div className="flex"></div>

        <SurfaceCard>
          <div className="flex flex-col gap-4">
            <SectionHeading
              title="Bio data"
              subtitle="Keep your profile accurate so the imported dashboard and analytics stay relevant."
            />

            <Field
              label="Full name"
              value={form.fullname}
              onChangeText={(value) => updateField("fullname", value)}
              placeholder="John Doe"
              error={errors.fullname}
            />
            <Field
              label="Email"
              value={form.email}
              placeholder="name@example.com"
              editable={false}
              inputType="email"
            />
            <Field
              label="Birthday"
              value={form.birthday}
              onChangeText={(value) => updateField("birthday", value)}
              placeholder="YYYY-MM-DD"
              inputType="date"
              error={errors.birthday}
            />
            <Field
              label="Phone"
              value={form.phone}
              onChangeText={(value) => updateField("phone", value)}
              placeholder="08123456789"
              inputType="tel"
              error={errors.phone}
            />
            <Field
              label="Location"
              value={form.location}
              onChangeText={(value) => updateField("location", value)}
              placeholder="Lagos, Nigeria"
              error={errors.location}
            />

            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">
                Gender
              </p>
              <div className="flex flex-row gap-3">
                <div className="flex-1">
                  <AppButton
                    label="Male"
                    tone={form.gender === "male" ? "primary" : "ghost"}
                    onPress={() => updateField("gender", "male")}
                  />
                </div>
                <div className="flex-1">
                  <AppButton
                    label="Female"
                    tone={form.gender === "female" ? "primary" : "ghost"}
                    onPress={() => updateField("gender", "female")}
                  />
                </div>
              </div>
              {errors.gender ? (
                <p className="text-xs text-destructive">{errors.gender}</p>
              ) : null}
            </div>
          </div>
        </SurfaceCard>

        <SurfaceCard className="border-destructive/20">
          <div className="flex flex-col gap-4">
            <SectionHeading
              title="Danger Zone"
              subtitle="Irreversible actions that permanently affect your account."
            />
            <AppButton
              label="Delete Account"
              tone="danger"
              icon={Trash2}
              onPress={onDeleteAccount}
            />
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}
