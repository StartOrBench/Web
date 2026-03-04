import { LazyLoadImage } from 'react-lazy-load-image-component'
import 'react-lazy-load-image-component/src/effects/blur.css'

interface PlayerHeadshotProps {
  src: string
  alt: string
  size?: number
  className?: string
  placeholderClassName?: string
}

export default function PlayerHeadshot({
  src,
  alt,
  size = 48,
  className = '',
  placeholderClassName = '',
}: PlayerHeadshotProps) {
  return (
    <LazyLoadImage
      src={src}
      alt={alt}
      effect="blur"
      width={size}
      height={size}
      className={`object-cover rounded-full ${className}`}
      placeholderSrc={`https://placehold.co/${size}x${size}/374151/9ca3af?text=${alt.charAt(0)}`}
      wrapperClassName={`flex-shrink-0 ${placeholderClassName}`}
      onError={(e) => {
        const target = e.target as HTMLImageElement
        target.src = `https://placehold.co/${size}x${size}/374151/9ca3af?text=${alt.charAt(0)}`
      }}
    />
  )
}
