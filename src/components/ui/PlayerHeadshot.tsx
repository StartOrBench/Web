import { useState } from 'react'
import { LazyLoadImage } from 'react-lazy-load-image-component'
import 'react-lazy-load-image-component/src/effects/blur.css'

interface PlayerHeadshotProps {
  src: string
  alt: string
  size?: number
  className?: string
  placeholderClassName?: string
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
  return name.slice(0, 2).toUpperCase()
}

// Deterministic background color from name so the same player always gets the same color
const AVATAR_COLORS = [
  'bg-blue-600',
  'bg-purple-600',
  'bg-green-700',
  'bg-orange-600',
  'bg-rose-600',
  'bg-teal-600',
  'bg-indigo-600',
  'bg-amber-600',
]

function colorForName(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

function InitialsAvatar({
  name,
  size,
  className,
}: {
  name: string
  size: number
  className: string
}) {
  const fontSize = Math.max(10, Math.round(size * 0.35))
  return (
    <div
      className={`flex-shrink-0 flex items-center justify-center rounded-full font-bold text-white select-none ${colorForName(name)} ${className}`}
      style={{ width: size, height: size, fontSize }}
    >
      {getInitials(name)}
    </div>
  )
}

export default function PlayerHeadshot({
  src,
  alt,
  size = 48,
  className = '',
  placeholderClassName = '',
}: PlayerHeadshotProps) {
  // Tracks the src that failed, so a reused instance retries when handed a new src.
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  if (!src || failedSrc === src) {
    return <InitialsAvatar name={alt} size={size} className={className} />
  }

  return (
    <LazyLoadImage
      src={src}
      alt={alt}
      effect="blur"
      width={size}
      height={size}
      className={`object-cover rounded-full ${className}`}
      placeholderSrc=""
      wrapperClassName={`flex-shrink-0 ${placeholderClassName}`}
      onError={() => setFailedSrc(src)}
    />
  )
}
