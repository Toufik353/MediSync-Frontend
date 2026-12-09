import { ArrowLeft } from 'lucide-react'

export function BackButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className="flex w-fit cursor-pointer items-center gap-1.5 text-sm font-medium text-primary"
    >
      <ArrowLeft className="size-4" /> {label}
    </button>
  )
}
