import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  Info,
  MessageSquare,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'

import { CategoryIcon, PrivacyBadge } from '@/components/complaints/badges'
import { AttachmentList, FileUploader } from '@/components/forms/FileUploader'
import { SimilarComplaints } from '@/components/forms/SimilarComplaints'
import { StepIndicator } from '@/components/forms/StepIndicator'
import type { Step } from '@/components/forms/StepIndicator'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox, RadioGroup, RadioGroupItem } from '@/components/ui/checkbox'
import { Input, Textarea } from '@/components/ui/input'
import { Field } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useCurrentUser } from '@/hooks/useAuth'
import {
  APP_NAME,
  CATEGORY_META,
  BLOCK_META,
  COPY,
  complaintTypesFor,
  PRIVACY_META,
  STUDENT_PRIVACY_MODES,
  blockTypeOf,
} from '@/lib/constants'
import { dueLabel, formatDate, toDateTimeLocal } from '@/lib/dates'
import { responseWindowFor } from '@/lib/deadlines'
import { cn } from '@/lib/utils'
import { createComplaint } from '@/services/complaints'
import type {
  BlockId,
  ComplaintDraft,
  ComplaintView,
  PrivacyMode,
  Role,
  TernaryAnswer,
} from '@/types'

const STUDENT_STEPS: Step[] = [
  { key: 'details', label: 'Details' },
  { key: 'privacy', label: 'Privacy' },
  { key: 'evidence', label: 'Evidence' },
  { key: 'review', label: 'Review' },
  { key: 'done', label: 'Submitted' },
]

/* Teachers are always identified, so they never see the privacy step. */
const TEACHER_STEPS: Step[] = STUDENT_STEPS.filter((step) => step.key !== 'privacy')

const emptyDraft: ComplaintDraft = {
  block: null,
  complaintType: null,
  category: null,
  title: '',
  description: '',
  incidentAt: '',
  location: '',
  involvedParties: '',
  hasHappenedBefore: null,
  witnesses: null,
  privacy: null,
  attachments: [],
  confirmed: false,
}

type Errors = Partial<Record<keyof ComplaintDraft, string>>

/** Drafts are kept per account in this browser and removed on submit or sign-out. */
/* Also cleared by useAuth().signOut, which repeats this prefix. */
const DRAFT_KEY_PREFIX = 'uniserve.draft.'
const draftKey = (userId: string) => `${DRAFT_KEY_PREFIX}${userId}`

/** The saved answers. Files and the accuracy confirmation are never stored. */
function loadDraft(userId: string): Partial<ComplaintDraft> | null {
  try {
    const raw = window.localStorage.getItem(draftKey(userId))
    return raw ? (JSON.parse(raw) as Partial<ComplaintDraft>) : null
  } catch {
    return null
  }
}

function clearDraft(userId: string): void {
  try {
    window.localStorage.removeItem(draftKey(userId))
  } catch {
    /* Nothing to clear if storage is blocked. */
  }
}

export function NewComplaintPage() {
  const user = useCurrentUser()
  const isTeacher = user.role === 'TEACHER'
  const steps = isTeacher ? TEACHER_STEPS : STUDENT_STEPS
  const lastIndex = steps.length - 1

  const [step, setStep] = useState(0)
  const currentKey = steps[step]?.key
  /* Teachers are always identified, so their privacy is fixed to normal. */
  const [draft, setDraft] = useState<ComplaintDraft>(() => ({
    ...emptyDraft,
    ...loadDraft(user.id),
    attachments: [],
    confirmed: false,
    privacy: isTeacher ? 'NORMAL' : (loadDraft(user.id)?.privacy ?? null),
  }))
  const [restored] = useState(() => loadDraft(user.id) !== null)
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)
  const [created, setCreated] = useState<ComplaintView>()

  useEffect(() => {
    document.title = `Submit a complaint · ${APP_NAME}`
  }, [])

  /* Each step change returns focus to the top of the form region. */
  useEffect(() => {
    document.getElementById('step-heading')?.focus()
  }, [step])

  const patch = <K extends keyof ComplaintDraft>(key: K, value: ComplaintDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: undefined }))
  }

  const update = (changes: Partial<ComplaintDraft>) => {
    setDraft((current) => ({ ...current, ...changes }))
    setErrors((current) => {
      const next = { ...current }
      for (const key of Object.keys(changes) as (keyof ComplaintDraft)[]) next[key] = undefined
      return next
    })
  }

  const validate = (target: string | undefined): boolean => {
    const next: Errors = {}

    if (target === 'details') {
      if (!draft.block) {
        next.block = 'Choose the block your complaint is about.'
      }
      if (draft.block && !draft.complaintType) {
        next.complaintType = 'Choose the type of complaint.'
      }
      if (draft.title.trim().length < 8) {
        next.title = 'Give your complaint a short title of at least 8 characters.'
      }
      if (draft.description.trim().length < 40) {
        next.description =
          'Please describe what happened in a little more detail — at least 40 characters.'
      }
      if (!draft.incidentAt) {
        next.incidentAt = 'Tell us roughly when this happened.'
      }
      if (draft.hasHappenedBefore === null) {
        next.hasHappenedBefore = 'Let us know whether this has happened before.'
      }
      if (draft.witnesses === null) {
        next.witnesses = 'Choose one of the options, including “prefer not to say”.'
      }
    }
    if (target === 'privacy' && !draft.privacy) {
      next.privacy = 'Choose how you would like your identity handled.'
    }
    if (target === 'review' && !draft.confirmed) {
      next.confirmed = 'Please confirm the information is accurate before submitting.'
    }

    setErrors(next)
    return Object.keys(next).length === 0
  }

  const goNext = () => {
    if (!validate(currentKey)) return
    setStep((current) => Math.min(current + 1, lastIndex))
  }

  const goBack = () => {
    setErrors({})
    setStep((current) => Math.max(current - 1, 0))
  }

  const submit = async () => {
    if (!validate('review')) return
    setSubmitting(true)
    try {
      const complaint = await createComplaint(draft, user)
      clearDraft(user.id)
      setCreated(complaint)
      setStep(lastIndex)
    } catch {
      toast.error('We couldn’t submit your complaint', {
        description: 'Nothing was lost. Please try again in a moment.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const saveDraft = () => {
    const { attachments: _files, confirmed: _confirmed, ...answers } = draft
    try {
      window.localStorage.setItem(draftKey(user.id), JSON.stringify(answers))
    } catch {
      toast.error('We couldn’t save a draft', {
        description: 'This browser is blocking storage. Keep this page open until you submit.',
      })
      return
    }
    toast.success('Draft saved', {
      description:
        'Your answers are saved in this browser until you submit or sign out. Attached files are not saved.',
    })
  }

  const discardDraft = () => {
    clearDraft(user.id)
    setDraft({ ...emptyDraft, privacy: isTeacher ? 'NORMAL' : null })
    setErrors({})
    setStep(0)
    toast.success('Draft discarded')
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      {step < lastIndex ? (
        <header className="grid gap-4">
          <div>
            <h1 className="text-[21px] leading-tight font-semibold tracking-tight text-ink-900">
              Submit a complaint
            </h1>
            <p className="mt-1 text-[13.5px] text-ink-500">
              {isTeacher ? 'Four' : 'Five'} short steps. You can go back and change any answer before you submit.
            </p>
          </div>
          {restored && step === 0 ? (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-ink-200 bg-surface px-3 py-2 text-[12.5px] text-ink-600">
              We restored the draft you saved earlier. Attach any files again before submitting.
              <button
                type="button"
                className="font-medium text-brand-700 hover:underline"
                onClick={discardDraft}
              >
                Discard draft
              </button>
            </p>
          ) : null}
          <StepIndicator
            steps={steps}
            current={step}
            onStepSelect={(index) => {
              setErrors({})
              setStep(index)
            }}
          />
        </header>
      ) : null}

      <Card className={cn(step === lastIndex ? 'border-success-200' : undefined)}>
        <div className="p-5 sm:p-6">
          {currentKey === 'details' ? (
            <DetailsStep
              draft={draft}
              errors={errors}
              patch={patch}
              update={update}
              role={user.role}
            />
          ) : null}

          {currentKey === 'privacy' ? (
            <PrivacyStep
              value={draft.privacy}
              error={errors.privacy}
              onSelect={(privacy) => {
                patch('privacy', privacy)
              }}
            />
          ) : null}

          {currentKey === 'evidence' ? (
            <EvidenceStep
              attachments={draft.attachments}
              uploadedById={user.id}
              onChange={(attachments) => {
                patch('attachments', attachments)
              }}
            />
          ) : null}

          {currentKey === 'review' ? (
            <ReviewStep
              draft={draft}
              showPrivacy={!isTeacher}
              error={errors.confirmed}
              onConfirmChange={(confirmed) => {
                patch('confirmed', confirmed)
              }}
              onEditStep={(index) => {
                setErrors({})
                setStep(index)
              }}
            />
          ) : null}

          {step === lastIndex && created ? <SuccessStep complaint={created} /> : null}
        </div>

        {step < lastIndex ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 px-5 py-4 sm:px-6">
            {step > 0 ? (
              <Button variant="ghost" onClick={goBack}>
                <ArrowLeft aria-hidden="true" />
                Back
              </Button>
            ) : (
              <Button asChild variant="ghost">
                <Link to="/student/complaints">
                  <ArrowLeft aria-hidden="true" />
                  Cancel
                </Link>
              </Button>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={saveDraft}>
                Save draft
              </Button>
              {currentKey === 'review' ? (
                <Button
                  variant="primary"
                  loading={submitting}
                  onClick={() => {
                    void submit()
                  }}
                >
                  Submit complaint
                </Button>
              ) : (
                <Button variant="primary" onClick={goNext}>
                  Continue
                  <ArrowRight aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>
        ) : null}
      </Card>

      {step === lastIndex && created ? (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button asChild variant="primary">
            <Link to={`/student/complaints/${created.reference}`}>Track complaint</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link to="/student/complaints">Back to my complaints</Link>
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              void navigator.clipboard
                .writeText(created.reference)
                .then(() => {
                  toast.success('Complaint ID copied')
                })
                .catch(() => {
                  toast.error('We couldn’t copy that. You can select the ID above instead.')
                })
            }}
          >
            <Copy aria-hidden="true" />
            Copy complaint ID
          </Button>
        </div>
      ) : null}
    </div>
  )
}

/* ------------------------------------------------------------- step 1 */

function StepHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mb-5">
      <h2
        id="step-heading"
        tabIndex={-1}
        className="text-[19px] leading-tight font-semibold tracking-tight text-ink-900 outline-none"
      >
        {title}
      </h2>
      {description ? (
        <p className="mt-1.5 max-w-[64ch] text-[13.5px] leading-relaxed text-ink-500">
          {description}
        </p>
      ) : null}
    </div>
  )
}

/* ------------------------------------------------------------- step 2 */

function DetailsStep({
  draft,
  errors,
  patch,
  update,
  role,
}: {
  role: Role
  draft: ComplaintDraft
  errors: Errors
  patch: <K extends keyof ComplaintDraft>(key: K, value: ComplaintDraft[K]) => void
  update: (changes: Partial<ComplaintDraft>) => void
}) {
  const witnessOptions: { value: TernaryAnswer; label: string }[] = [
    { value: 'YES', label: 'Yes' },
    { value: 'NO', label: 'No' },
    { value: 'PREFER_NOT_TO_SAY', label: 'Prefer not to say' },
  ]

  return (
    <div>
      <StepHeading
        title="Tell us what happened"
        description="Write it in your own words. Specific details — dates, places, what was said — help the team act on it faster."
      />

      <div className="grid gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Block"
            htmlFor="block"
            hint="Which block is this complaint about?"
            error={errors.block}
          >
            <Select
              value={draft.block ?? ''}
              onValueChange={(next) => {
                update({ block: next as BlockId, complaintType: null, category: null })
              }}
            >
              <SelectTrigger id="block" aria-invalid={errors.block ? true : undefined}>
                <SelectValue placeholder="Select block" />
              </SelectTrigger>
              <SelectContent>
                {Object.values(BLOCK_META).map((block) => (
                  <SelectItem key={block.id} value={block.id}>
                    {block.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field
            label="Complaint type"
            htmlFor="complaintType"
            hint={draft.block ? 'Types available for this block.' : 'Select a block first.'}
            error={errors.complaintType}
          >
            <Select
              key={draft.block ?? 'none'}
              value={draft.complaintType ?? ''}
              disabled={!draft.block}
              onValueChange={(next) => {
                if (!draft.block) return
                const type = blockTypeOf(draft.block, next)
                if (!type) return
                update({ complaintType: next, category: type.category })
              }}
            >
              <SelectTrigger
                id="complaintType"
                aria-invalid={errors.complaintType ? true : undefined}
              >
                <SelectValue placeholder="Select complaint type" />
              </SelectTrigger>
              <SelectContent>
                {draft.block
                  ? complaintTypesFor(draft.block, role).map((type) => (
                      <SelectItem key={type.id} value={type.id}>
                        {type.label}
                      </SelectItem>
                    ))
                  : null}
              </SelectContent>
            </Select>
          </Field>
        </div>

        <Field
          label="Complaint title"
          htmlFor="title"
          hint="One line that sums it up, e.g. “No water supply in Hostel Block B mornings”."
          error={errors.title}
        >
          <Input
            id="title"
            value={draft.title}
            maxLength={120}
            onChange={(event) => {
              patch('title', event.target.value)
            }}
            aria-invalid={errors.title ? true : undefined}
            placeholder="Short summary of the problem"
          />
        </Field>

        <SimilarComplaints
          block={draft.block}
          complaintType={draft.complaintType}
          category={draft.category}
          title={draft.title}
        />

        <Field
          label="What happened?"
          htmlFor="description"
          hint="Include what happened, how often, and how it is affecting you."
          error={errors.description}
        >
          <Textarea
            id="description"
            rows={7}
            value={draft.description}
            onChange={(event) => {
              patch('description', event.target.value)
            }}
            aria-invalid={errors.description ? true : undefined}
            placeholder="Describe the issue in your own words…"
          />
          <p className="mt-1.5 text-right text-[11.5px] text-ink-400 tabular-nums">
            {draft.description.trim().length} characters
          </p>
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="When did this happen?" htmlFor="incidentAt" error={errors.incidentAt}>
            <Input
              id="incidentAt"
              type="datetime-local"
              max={toDateTimeLocal(new Date().toISOString())}
              value={draft.incidentAt ? toDateTimeLocal(draft.incidentAt) : ''}
              onChange={(event) => {
                patch(
                  'incidentAt',
                  event.target.value ? new Date(event.target.value).toISOString() : '',
                )
              }}
              aria-invalid={errors.incidentAt ? true : undefined}
            />
          </Field>

          <Field
            label="Where did this happen?"
            htmlFor="location"
            hint="Building, block, room or route."
            optional
          >
            <Input
              id="location"
              value={draft.location}
              onChange={(event) => {
                patch('location', event.target.value)
              }}
              placeholder="e.g. Hostel Block B, 3rd floor"
            />
          </Field>
        </div>

        <Field
          label="Who or what is involved?"
          htmlFor="involvedParties"
          hint="A department, a role, or a person if you are comfortable naming them. You can leave this blank."
          optional
        >
          <Input
            id="involvedParties"
            value={draft.involvedParties}
            onChange={(event) => {
              patch('involvedParties', event.target.value)
            }}
            placeholder="e.g. hostel maintenance staff"
          />
        </Field>

        <fieldset className="grid gap-2">
          <legend className="text-[13px] font-medium text-ink-700">
            Has this happened before?
          </legend>
          <RadioGroup
            className="flex flex-wrap gap-2"
            value={draft.hasHappenedBefore === null ? '' : draft.hasHappenedBefore ? 'yes' : 'no'}
            onValueChange={(next) => {
              patch('hasHappenedBefore', next === 'yes')
            }}
          >
            {[
              { value: 'yes', label: 'Yes, more than once' },
              { value: 'no', label: 'No, this is the first time' },
            ].map((option) => (
              <label
                key={option.value}
                className={cn(
                  'flex cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 transition-colors',
                  'has-[[data-state=checked]]:border-brand-600 has-[[data-state=checked]]:bg-brand-50',
                  'border-ink-200 hover:bg-ink-50',
                )}
              >
                <RadioGroupItem value={option.value} />
                <span className="text-[13px] text-ink-800">{option.label}</span>
              </label>
            ))}
          </RadioGroup>
          {errors.hasHappenedBefore ? (
            <p role="alert" className="text-[12.5px] font-medium text-danger-600">
              {errors.hasHappenedBefore}
            </p>
          ) : null}
        </fieldset>

        <fieldset className="grid gap-2">
          <legend className="text-[13px] font-medium text-ink-700">Are there witnesses?</legend>
          <p className="text-[12.5px] text-ink-500">
            You do not have to name anyone. This only tells the team whether witnesses exist.
          </p>
          <RadioGroup
            className="flex flex-wrap gap-2"
            value={draft.witnesses ?? ''}
            onValueChange={(next) => {
              patch('witnesses', next as TernaryAnswer)
            }}
          >
            {witnessOptions.map((option) => (
              <label
                key={option.value}
                className={cn(
                  'flex cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 transition-colors',
                  'has-[[data-state=checked]]:border-brand-600 has-[[data-state=checked]]:bg-brand-50',
                  'border-ink-200 hover:bg-ink-50',
                )}
              >
                <RadioGroupItem value={option.value} />
                <span className="text-[13px] text-ink-800">{option.label}</span>
              </label>
            ))}
          </RadioGroup>
          {errors.witnesses ? (
            <p role="alert" className="text-[12.5px] font-medium text-danger-600">
              {errors.witnesses}
            </p>
          ) : null}
        </fieldset>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------- step 3 */

function PrivacyStep({
  value,
  error,
  onSelect,
}: {
  value: PrivacyMode | null
  error?: string
  onSelect: (privacy: PrivacyMode) => void
}) {
  return (
    <fieldset aria-labelledby="step-heading">
      <StepHeading
        title="How would you like your identity handled?"
        description="This choice is fixed once you submit, so take a moment over it. Whichever you pick, you keep full access to the complaint and the conversation."
      />

      <div className="grid gap-2.5 sm:grid-cols-2">
        {STUDENT_PRIVACY_MODES.map((mode) => {
          const meta = PRIVACY_META[mode]
          const selected = value === mode

          return (
            <button
              key={mode}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                onSelect(mode)
              }}
              className={cn(
                'flex flex-col items-start gap-2.5 rounded-lg border bg-surface p-4 text-left transition-all duration-150',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
                selected
                  ? 'border-brand-600 ring-2 ring-brand-100'
                  : 'border-ink-200 hover:border-ink-300 hover:bg-ink-50',
              )}
            >
              <span className="flex w-full items-start justify-between">
                <span
                  className={cn(
                    'grid size-9 place-items-center rounded-lg transition-colors',
                    selected ? 'bg-brand-100 text-brand-700' : 'bg-ink-100 text-ink-600',
                  )}
                >
                  <meta.icon className="size-4.5" aria-hidden="true" />
                </span>
                {selected ? (
                  <CheckCircle2 className="size-4.5 text-brand-600" aria-hidden="true" />
                ) : null}
              </span>
              <span className="text-[14px] font-semibold text-ink-900">{meta.label}</span>
              <span className="text-[12.5px] leading-relaxed text-ink-500">{meta.description}</span>
            </button>
          )
        })}
      </div>

      {error ? (
        <p role="alert" className="mt-3 text-[12.5px] font-medium text-danger-600">
          {error}
        </p>
      ) : null}

      <div className="mt-5 grid gap-2.5">
        <div className="flex gap-3 rounded-lg border border-info-200 bg-info-50 px-4 py-3">
          <Info className="mt-0.5 size-4 shrink-0 text-info-600" aria-hidden="true" />
          <p className="text-[12.5px] leading-relaxed text-info-700">
            {COPY.anonymousDisclaimer}
          </p>
        </div>
        <div className="flex gap-3 rounded-lg border border-ink-200 bg-ink-50 px-4 py-3">
          <MessageSquare className="mt-0.5 size-4 shrink-0 text-ink-400" aria-hidden="true" />
          <p className="text-[12.5px] leading-relaxed text-ink-600">
            {COPY.anonymousCommunication}
          </p>
        </div>
      </div>
    </fieldset>
  )
}

/* ------------------------------------------------------------- step 4 */

function EvidenceStep({
  attachments,
  uploadedById,
  onChange,
}: {
  attachments: import('@/types').Attachment[]
  uploadedById: string
  onChange: (next: import('@/types').Attachment[]) => void
}) {
  return (
    <div>
      <StepHeading title="Supporting information" description={COPY.evidenceOptional} />
      <FileUploader
        attachments={attachments}
        onChange={onChange}
        uploadedById={uploadedById}
      />
    </div>
  )
}

/* ------------------------------------------------------------- step 5 */

function ReviewStep({
  draft,
  showPrivacy,
  error,
  onConfirmChange,
  onEditStep,
}: {
  draft: ComplaintDraft
  /** Teachers have no privacy choice, so their review omits the row. */
  showPrivacy: boolean
  error?: string
  onConfirmChange: (confirmed: boolean) => void
  onEditStep: (index: number) => void
}) {
  const rows = useMemo(
    () => [
      { label: 'Block', value: draft.block ? BLOCK_META[draft.block].label : '—', step: 0 },
      {
        label: 'Complaint type',
        value:
          draft.block && draft.complaintType
            ? (blockTypeOf(draft.block, draft.complaintType)?.label ?? '—')
            : '—',
        step: 0,
      },
      { label: 'Title', value: draft.title || '—', step: 0 },
      { label: 'What happened', value: draft.description || '—', step: 0, multiline: true },
      { label: 'When', value: draft.incidentAt ? formatDate(draft.incidentAt) : '—', step: 0 },
      { label: 'Where', value: draft.location || 'Not given', step: 0 },
      { label: 'Who is involved', value: draft.involvedParties || 'Not given', step: 0 },
      {
        label: 'Happened before',
        value: draft.hasHappenedBefore === null ? '—' : draft.hasHappenedBefore ? 'Yes' : 'No',
        step: 0,
      },
      {
        label: 'Witnesses',
        value:
          draft.witnesses === 'PREFER_NOT_TO_SAY'
            ? 'Prefer not to say'
            : draft.witnesses === 'YES'
              ? 'Yes'
              : draft.witnesses === 'NO'
                ? 'No'
                : '—',
        step: 0,
      },
    ],
    [draft],
  )

  return (
    <div>
      <StepHeading
        title="Check your complaint before submitting"
        description="Anything here can still be changed. Use the edit links to go back to a step."
      />

      <dl className="grid gap-0 overflow-hidden rounded-lg border border-ink-200">
        {rows.map((row, index) => (
          <div
            key={row.label}
            className={cn(
              'grid gap-1 px-4 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4',
              index % 2 === 0 ? 'bg-surface' : 'bg-surface-sunken',
            )}
          >
            <dt className="flex items-start justify-between gap-2 text-[12.5px] font-medium text-ink-500">
              {row.label}
              <button
                type="button"
                onClick={() => {
                  onEditStep(row.step)
                }}
                className="rounded-xs text-[11.5px] font-medium text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:hidden"
              >
                Edit
              </button>
            </dt>
            <dd
              className={cn(
                'text-[13px] break-words text-ink-800',
                row.multiline && 'leading-relaxed whitespace-pre-line',
              )}
            >
              {row.value}
            </dd>
          </div>
        ))}

        {showPrivacy ? (
        <div className="grid gap-1 bg-surface px-4 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
          <dt className="text-[12.5px] font-medium text-ink-500">Identity protection</dt>
          <dd className="flex flex-wrap items-center gap-2">
            {draft.privacy ? (
              <>
                <PrivacyBadge privacy={draft.privacy} showNormal />
                <span className="text-[12.5px] text-ink-500">
                  {PRIVACY_META[draft.privacy].description}
                </span>
              </>
            ) : (
              <span className="text-[13px] text-ink-400">—</span>
            )}
          </dd>
        </div>
        ) : null}

        <div className="grid gap-1 bg-surface-sunken px-4 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
          <dt className="text-[12.5px] font-medium text-ink-500">Attachments</dt>
          <dd>
            <AttachmentList attachments={draft.attachments} />
          </dd>
        </div>
      </dl>

      {draft.category ? (
        <div className="mt-4 flex items-center gap-3 rounded-lg border border-ink-200 bg-surface px-4 py-3">
          <CategoryIcon category={draft.category} size="sm" />
          <p className="text-[12.5px] leading-relaxed text-ink-600">
            This will be routed to the team that handles{' '}
            <span className="font-medium text-ink-800">
              {CATEGORY_META[draft.category].label.toLowerCase()}
            </span>{' '}
            complaints. Expected first response {dueLabel(
              new Date(
                Date.now() +
                  responseWindowFor({ category: draft.category, block: draft.block ?? undefined })
                    .firstResponse *
                    3_600_000,
              ).toISOString(),
            ).toLowerCase()}.
          </p>
        </div>
      ) : null}

      <div className="mt-5 grid gap-3">
        <label
          className={cn(
            'flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3.5 transition-colors',
            'has-[[data-state=checked]]:border-brand-600 has-[[data-state=checked]]:bg-brand-50',
            error ? 'border-danger-300 bg-danger-50' : 'border-ink-200 hover:bg-ink-50',
          )}
        >
          <Checkbox
            checked={draft.confirmed}
            onCheckedChange={(checked) => {
              onConfirmChange(checked === true)
            }}
            aria-invalid={error ? true : undefined}
            className="mt-0.5"
          />
          <span className="text-[13px] leading-relaxed text-ink-800">
            {COPY.accuracyDeclaration}
          </span>
        </label>

        {error ? (
          <p role="alert" className="text-[12.5px] font-medium text-danger-600">
            {error}
          </p>
        ) : null}

        <div className="flex gap-3 rounded-lg border border-ink-200 bg-surface-sunken px-4 py-3">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-ink-400" aria-hidden="true" />
          <p className="text-[12px] leading-relaxed text-ink-500">{COPY.fabricationNotice}</p>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------- step 6 */

function SuccessStep({ complaint }: { complaint: ComplaintView }) {
  return (
    <div className="py-4 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-success-50 text-success-600">
        <CheckCircle2 className="size-7" aria-hidden="true" />
      </span>

      <h2
        id="step-heading"
        tabIndex={-1}
        className="mt-5 text-[21px] font-semibold tracking-tight text-ink-900 outline-none"
      >
        Complaint submitted
      </h2>
      <p className="mx-auto mt-1.5 max-w-[46ch] text-[13.5px] leading-relaxed text-ink-500">
        Your complaint has been successfully registered. The grievance cell will screen it and route
        it to the right team.
      </p>

      <dl className="mx-auto mt-6 grid max-w-md gap-0 overflow-hidden rounded-lg border border-ink-200 text-left">
        <div className="grid grid-cols-[9rem_1fr] gap-4 bg-surface px-4 py-3">
          <dt className="text-[12.5px] font-medium text-ink-500">Complaint ID</dt>
          <dd className="font-mono text-[13px] font-medium text-ink-900 tabular-nums">
            {complaint.reference}
          </dd>
        </div>
        <div className="grid grid-cols-[9rem_1fr] gap-4 bg-surface-sunken px-4 py-3">
          <dt className="text-[12.5px] font-medium text-ink-500">Privacy</dt>
          <dd>
            <PrivacyBadge privacy={complaint.privacy} showNormal />
          </dd>
        </div>
        <div className="grid grid-cols-[9rem_1fr] gap-4 bg-surface px-4 py-3">
          <dt className="text-[12.5px] font-medium text-ink-500">Expected first response</dt>
          <dd className="text-[13px] text-ink-800">{dueLabel(complaint.dueAt)}</dd>
        </div>
      </dl>

      <p className="mx-auto mt-5 max-w-[52ch] text-[12.5px] leading-relaxed text-ink-500">
        You will be notified whenever the status changes or the team needs something from you. You
        can follow everything from the complaint page.
      </p>
    </div>
  )
}
