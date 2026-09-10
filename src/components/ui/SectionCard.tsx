import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

interface SectionCardProps {
  title: string
  description?: string
  icon: LucideIcon
  /** Rendered on the right of the heading — usually a badge or action button. */
  action?: ReactNode
  children: ReactNode
}

/** Titled panel used to group a section of a detail or settings page. */
export default function SectionCard({
  title,
  description,
  icon: Icon,
  action,
  children,
}: SectionCardProps) {
  return (
    <section className="bg-gray-800 border border-gray-700 rounded-2xl p-6 shadow-lg">
      <div className="flex items-start justify-between gap-4 pb-4 mb-4 border-b border-gray-700">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Icon size={17} className="text-green-400 flex-shrink-0" />
            {title}
          </h2>
          {description && (
            <p className="text-sm text-gray-400 mt-0.5">{description}</p>
          )}
        </div>
        {action && <div className="flex-shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  )
}
