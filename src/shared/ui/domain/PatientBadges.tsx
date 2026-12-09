import { AlertTriangle } from 'lucide-react'
import type { Gender } from '@/shared/api/types'
import { cn, formatMoney, initials, maskPhone } from '@/shared/lib/utils'
import { Badge } from '../primitives'

export function AllergyBadges({ allergies }: { allergies: string[] }) {
  if (!allergies.length) return null
  return (
    <>
      {allergies.map((a) => (
        <Badge key={a} variant="danger" title="Allergy">
          <AlertTriangle className="size-3" /> {a}
        </Badge>
      ))}
    </>
  )
}

const genderShort: Record<Gender, string> = { male: 'M', female: 'F', other: 'O' }

export function PatientBadge({
  name,
  ageYears,
  gender,
  allergies = [],
  size = 'md',
}: {
  name: string
  ageYears?: number | null
  gender: Gender
  allergies?: string[]
  size?: 'sm' | 'md' | 'lg'
}) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <div
        className={cn(
          'flex shrink-0 items-center justify-center rounded-full bg-primary-soft font-semibold text-primary',
          size === 'lg' ? 'size-12 text-base' : size === 'sm' ? 'size-7 text-[11px]' : 'size-9 text-sm',
        )}
        aria-hidden
      >
        {initials(name)}
      </div>
      <div className="min-w-0">
        <div className={cn('flex items-center gap-1.5 truncate font-medium', size === 'lg' && 'text-lg')}>
          <span className="truncate">{name}</span>
          {allergies.length > 0 && (
            <span title={`Allergies: ${allergies.join(', ')}`}>
              <AlertTriangle className="size-3.5 text-danger" aria-label="Has allergies" />
            </span>
          )}
        </div>
        <div className="text-xs text-muted-foreground">
          {ageYears != null ? `${ageYears} y` : 'Age —'} · {genderShort[gender]}
        </div>
      </div>
    </div>
  )
}

export function MaskedPhone({ phone, reveal }: { phone: string; reveal: boolean }) {
  return (
    <span className="tabular-nums">{reveal ? phone : phone.includes('•') ? phone : maskPhone(phone)}</span>
  )
}

export function MoneyText({ paise, className }: { paise: number; className?: string }) {
  return <span className={cn('tabular-nums', className)}>{formatMoney(paise)}</span>
}
