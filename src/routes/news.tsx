import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  BarChart2,
  Clock,
  ExternalLink,
  Filter,
  Star,
} from 'lucide-react'
import { LazyLoadImage } from 'react-lazy-load-image-component'
import 'react-lazy-load-image-component/src/effects/blur.css'

import type { NewsArticle } from '@/data/dummy'

export const Route = createFileRoute('/news')({
  component: NewsPage,
})

// ─── Category config ──────────────────────────────────────────────────────────

const categoryConfig = {
  injury: {
    label: 'Injury',
    color: 'text-red-400',
    bg: 'bg-red-500/10 border-red-500/20',
    pill: 'bg-red-500/20 text-red-400',
    icon: AlertTriangle,
  },
  trade: {
    label: 'Trade',
    color: 'text-blue-400',
    bg: 'bg-blue-500/10 border-blue-500/20',
    pill: 'bg-blue-500/20 text-blue-400',
    icon: ArrowLeftRight,
  },
  analysis: {
    label: 'Analysis',
    color: 'text-purple-400',
    bg: 'bg-purple-500/10 border-purple-500/20',
    pill: 'bg-purple-500/20 text-purple-400',
    icon: BarChart2,
  },
  waiver: {
    label: 'Waiver Wire',
    color: 'text-green-400',
    bg: 'bg-green-500/10 border-green-500/20',
    pill: 'bg-green-500/20 text-green-400',
    icon: Star,
  },
}

const FILTERS = ['All', 'injury', 'trade', 'analysis', 'waiver'] as const
type FilterType = (typeof FILTERS)[number]

// ─── Article Card ─────────────────────────────────────────────────────────────

function ArticleCard({
  article,
  featured = false,
  onClick,
}: {
  article: NewsArticle
  featured?: boolean
  onClick: (a: NewsArticle) => void
}) {
  const cat = categoryConfig[article.category]
  const CatIcon = cat.icon
  const publishedDate = new Date(article.publishedAt)
  const timeAgo = getTimeAgo(publishedDate)

  if (featured) {
    return (
      <div
        onClick={() => onClick(article)}
        className="relative overflow-hidden rounded-2xl border border-gray-700 cursor-pointer group transition-transform hover:-translate-y-0.5 hover:shadow-xl hover:shadow-black/30"
      >
        <div className="relative h-52 overflow-hidden">
          <LazyLoadImage
            src={article.imageUrl}
            alt={article.title}
            effect="blur"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-gray-900 via-gray-900/60 to-transparent" />
        </div>
        <div className="absolute bottom-0 left-0 right-0 p-5">
          <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold mb-3 ${cat.pill}`}>
            <CatIcon size={11} />
            {cat.label}
          </div>
          <h2 className="text-lg font-black text-white leading-snug mb-2 line-clamp-2 group-hover:text-green-400 transition-colors">
            {article.title}
          </h2>
          <div className="flex items-center gap-3 text-xs text-gray-400">
            <span className="font-semibold text-gray-300">{article.source}</span>
            <span className="flex items-center gap-1">
              <Clock size={11} />
              {timeAgo}
            </span>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      onClick={() => onClick(article)}
      className="flex gap-4 p-4 bg-gray-800 rounded-xl border border-gray-700 cursor-pointer hover:bg-gray-750 hover:border-gray-600 transition-all group"
    >
      <div className="flex-shrink-0 w-20 h-20 rounded-lg overflow-hidden">
        <LazyLoadImage
          src={article.imageUrl}
          alt={article.title}
          effect="blur"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
      </div>
      <div className="flex-1 min-w-0">
        <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold mb-1.5 ${cat.pill}`}>
          <CatIcon size={10} />
          {cat.label}
        </div>
        <h3 className="text-sm font-bold text-white leading-snug line-clamp-2 group-hover:text-green-400 transition-colors mb-1.5">
          {article.title}
        </h3>
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <span>{article.source}</span>
          <span>·</span>
          <span className="flex items-center gap-1">
            <Clock size={10} />
            {timeAgo}
          </span>
        </div>
      </div>
    </div>
  )
}

// ─── Article Modal ────────────────────────────────────────────────────────────

function ArticleModal({
  article,
  onClose,
}: {
  article: NewsArticle
  onClose: () => void
}) {
  const cat = categoryConfig[article.category]
  const CatIcon = cat.icon

  return (
    <div
      className="fixed inset-0 bg-black/80 z-50 flex items-end sm:items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-gray-900 rounded-2xl border border-gray-700 w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Image */}
        <div className="relative h-48 overflow-hidden rounded-t-2xl">
          <LazyLoadImage
            src={article.imageUrl}
            alt={article.title}
            effect="blur"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-gray-900/80 to-transparent" />
          <button
            onClick={onClose}
            className="absolute top-3 right-3 w-8 h-8 bg-gray-900/80 hover:bg-gray-800 rounded-full flex items-center justify-center text-gray-400 hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold mb-4 ${cat.pill}`}>
            <CatIcon size={11} />
            {cat.label}
          </div>

          <h2 className="text-xl font-black text-white leading-snug mb-3">{article.title}</h2>

          <div className="flex items-center gap-3 text-sm text-gray-400 mb-5 pb-5 border-b border-gray-700">
            <span className="font-semibold text-gray-300">{article.source}</span>
            <span>·</span>
            <span className="flex items-center gap-1">
              <Clock size={12} />
              {new Date(article.publishedAt).toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </span>
            {article.playerName && (
              <>
                <span>·</span>
                <Activity size={12} />
                <span>{article.playerName}</span>
              </>
            )}
          </div>

          <p className="text-gray-300 leading-relaxed text-sm">{article.summary}</p>

          <button className="mt-6 flex items-center gap-2 text-sm text-green-400 hover:text-green-300 transition-colors">
            <ExternalLink size={14} />
            Read full article
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getTimeAgo(date: Date): string {
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const hours = Math.floor(diff / (1000 * 60 * 60))
  const days = Math.floor(hours / 24)
  if (hours < 1) return 'Just now'
  if (hours < 24) return `${hours}h ago`
  return `${days}d ago`
}

// ─── News Page ────────────────────────────────────────────────────────────────

function NewsPage() {
  const [activeFilter, setActiveFilter] = useState<FilterType>('All')
  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null)

  // No news endpoint yet.
  const articles: Array<NewsArticle> = []

  const filtered =
    activeFilter === 'All'
      ? articles
      : articles.filter((a) => a.category === activeFilter)

  const featured = filtered.at(0)
  const rest = filtered.slice(1)

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Page header */}
      <div className="bg-gray-900 border-b border-gray-700 px-4 sm:px-6 py-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-white">News</h1>
            <p className="text-sm text-gray-400 mt-0.5">
              Latest NFL and fantasy football updates
            </p>
          </div>
        </div>

        {/* Filter pills */}
        <div className="flex items-center gap-2 mt-4 overflow-x-auto pb-1">
          <Filter size={13} className="text-gray-500 flex-shrink-0" />
          {FILTERS.map((f) => {
            const count = f === 'All' ? articles.length : articles.filter((a) => a.category === f).length
            const cfg = f !== 'All' ? categoryConfig[f] : null
            const FilterIcon = cfg?.icon
            return (
              <button
                key={f}
                onClick={() => setActiveFilter(f)}
                className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  activeFilter === f
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'
                }`}
              >
                {FilterIcon && <FilterIcon size={11} />}
                {f === 'All' ? 'All News' : categoryConfig[f].label}
                <span className={`${activeFilter === f ? 'text-green-200' : 'text-gray-500'}`}>
                  ({count})
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="px-4 sm:px-6 py-6">
        {filtered.length === 0 ? (
          <div className="text-center py-24">
            <p className="text-gray-500">No articles found.</p>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto">
            {/* Featured article */}
            {featured && (
              <div className="mb-6">
                <ArticleCard article={featured} featured onClick={setSelectedArticle} />
              </div>
            )}

            {/* Rest of articles */}
            {rest.length > 0 && (
              <div className="space-y-3">
                {rest.map((article) => (
                  <ArticleCard key={article.id} article={article} onClick={setSelectedArticle} />
                ))}
              </div>
            )}

            <p className="text-xs text-gray-700 text-center mt-8">
              All news articles are for demo purposes only · StartOrBench
            </p>
          </div>
        )}
      </div>

      {/* Article modal */}
      {selectedArticle && (
        <ArticleModal article={selectedArticle} onClose={() => setSelectedArticle(null)} />
      )}
    </div>
  )
}
