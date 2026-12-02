import { LogOut, Save, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { z } from 'zod';
import { AppButton, Pill, SectionHeading, SurfaceCard } from '@/components/jambite/ui';
import { subjects } from '@/data/subjects';
import { toDateInputValue } from '@/helpers/format';

import type { User } from '@/types';

const MAX_SUBJECTS = 4;
const ENGLISH = subjects[0];

const accountSchema = z.object({
  fullname: z.string().trim().min(2, 'Enter your full name.'),
  birthday: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD.'),
  phone: z.string().trim().min(10, 'Enter a valid phone number.'),
  gender: z.enum(['male', 'female'], { message: 'Pick a gender.' }),
  location: z.string().trim().min(1, 'Enter your location.'),
  subjects: z.array(z.string()).length(MAX_SUBJECTS, `Pick ${MAX_SUBJECTS} subjects.`)
});

type FormState = z.infer<typeof accountSchema> & { email: string };
type FormErrors = Partial<Record<keyof FormState, string[]>>;

function createFormState(user: User): FormState {
  return { fullname: user.fullname || '', email: user.email || '', birthday: toDateInputValue(user.birthday), phone: user.phone || '', gender: (user.gender as 'male' | 'female') || '', location: user.location || '', subjects: Array.from(new Set([ENGLISH, ...(user.subjects ?? [])])) };
}

function Field({ label, value, onChangeText, placeholder, editable = true, inputType, error }: { label: string; value: string; onChangeText?: (text: string) => void; placeholder?: string; editable?: boolean; inputType?: string; error?: string }) {
  return (
    <div className='flex flex-col gap-2'>
      <p className='text-xs font-medium' style={{ color: 'var(--color-muted-2)' }}>
        {label}
      </p>
      <input value={value} onChange={(event) => onChangeText?.(event.target.value)} disabled={!editable} placeholder={placeholder} type={inputType || 'text'} className='w-full rounded-2xl border border-border bg-card px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground disabled:bg-muted' />
      {error ? (
        <p className='text-xs' style={{ color: 'var(--color-danger-text)' }}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

export default function Account({ user, saving = false, onSave, onSignOut, onDeleteAccount }: { user: User; saving?: boolean; onSave: (updates: Record<string, unknown>) => Promise<void>; onSignOut: () => Promise<void>; onDeleteAccount?: () => Promise<void> }) {
  const [form, setForm] = useState<FormState>(() => createFormState(user));
  const [errors, setErrors] = useState<FormErrors>({});
  const [signingOut, setSigningOut] = useState(false);

  const hasChanges = JSON.stringify(form) !== JSON.stringify(createFormState(user));

  function updateField<Key extends keyof FormState>(key: Key, value: FormState[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function toggleSubject(subject: string) {
    const selected = form.subjects.includes(subject);
    if (subject === ENGLISH || (!selected && form.subjects.length >= MAX_SUBJECTS)) {
      return;
    }
    updateField('subjects', selected ? form.subjects.filter((item) => item !== subject) : [...form.subjects, subject]);
  }

  async function handleSave() {
    const parsed = accountSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(parsed.error.flatten().fieldErrors as FormErrors);
      return;
    }
    setErrors({});
    await onSave(parsed.data);
  }

  async function handleSignOut() {
    try {
      setSigningOut(true);
      await onSignOut();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className='mx-auto flex w-full flex-col gap-6 px-4 py-4'>
      <div className='grid grid-cols-1 gap-6 lg:grid-cols-2'>
        <SurfaceCard>
          <div className='flex flex-col gap-4'>
            <SectionHeading title='Account Settings' subtitle='Keep your details up to date.' image='/images/icons/user.png' />
            <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
              <Field label='Full name' value={form.fullname} onChangeText={(value) => updateField('fullname', value)} placeholder='John Doe' error={errors.fullname?.[0]} />
              <Field label='Email' value={form.email} editable={false} />
              <Field label='Birthday' value={form.birthday} onChangeText={(value) => updateField('birthday', value)} placeholder='YYYY-MM-DD' error={errors.birthday?.[0]} />
              <Field label='Phone' value={form.phone} onChangeText={(value) => updateField('phone', value)} placeholder='08123456789' inputType='tel' error={errors.phone?.[0]} />
              <Field label='Location' value={form.location} onChangeText={(value) => updateField('location', value)} placeholder='Lagos, Nigeria' error={errors.location?.[0]} />
            </div>

            <div className='flex flex-col gap-2'>
              <p className='text-xs font-medium' style={{ color: 'var(--color-muted-2)' }}>
                Gender
              </p>
              <div className='flex flex-row gap-3'>
                {(['male', 'female'] as const).map((gender) => (
                  <div key={gender} className='flex-1'>
                    <AppButton label={gender === 'male' ? 'Male' : 'Female'} tone={form.gender === gender ? 'primary' : 'ghost'} onPress={() => updateField('gender', gender)} />
                  </div>
                ))}
              </div>
              {errors.gender?.[0] ? (
                <p className='text-xs' style={{ color: 'var(--color-danger-text)' }}>
                  {errors.gender[0]}
                </p>
              ) : null}
            </div>
          </div>
        </SurfaceCard>

        <SurfaceCard>
          <div className='flex flex-col gap-4'>
            <SectionHeading title='Preferred subjects' subtitle={`${form.subjects.length} of ${MAX_SUBJECTS} selected. Use of English is always included.`} image='/images/icons/book.png' />
            <div className='flex flex-row flex-wrap gap-3'>
              {subjects.map((subject) => (
                <Pill key={subject} label={subject} selected={form.subjects.includes(subject)} locked={subject === ENGLISH} onPress={() => toggleSubject(subject)} />
              ))}
            </div>
            {errors.subjects?.[0] ? (
              <p className='text-xs' style={{ color: 'var(--color-danger-text)' }}>
                {errors.subjects[0]}
              </p>
            ) : null}
          </div>
        </SurfaceCard>
      </div>

      <SurfaceCard>
        <div className='flex flex-col gap-4 md:flex-row md:items-center md:justify-between'>
          <SectionHeading title='Session' subtitle='See you soon! Deleting account instantly and permenantly clear all user data.' image='/images/icons/trash.png' />
          <div className='flex w-full flex-col gap-3 md:w-auto md:flex-row'>
            <AppButton label='Sign out' tone='ghost' icon={LogOut} loading={signingOut} onPress={() => void handleSignOut()} />
            {onDeleteAccount ? <AppButton label='Delete account' tone='danger' icon={Trash2} onPress={onDeleteAccount} /> : null}
          </div>
        </div>
      </SurfaceCard>

      {hasChanges ? (
        <div className='flex flex-col gap-3 border-t border-border pt-4'>
          <AppButton label='Save changes' icon={Save} loading={saving} disabled={saving} onPress={() => void handleSave()} />
        </div>
      ) : null}
    </div>
  );
}