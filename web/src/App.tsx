import { Helmet } from 'react-helmet-async'
import type { WeekEntry, Book } from './types'
import BookCard from './components/BookCard'
import { computeWeightedRating } from './utils/rating'

function buildJsonLd(books: Book[], week: number) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `Kobo 本週 99 元特價書單 第 ${week} 週`,
    url: 'https://kobo99.pages.dev/',
    itemListElement: books.map((book, i) => {
      const platforms = [
        book.koboRating != null ? { rating: book.koboRating, ratingCount: book.koboRatingCount } : null,
        book.readmoo,
        book.books,
        book.goodreads,
        book.amazon,
      ]
      const ratingValue = computeWeightedRating(platforms)
      const ratingCount = platforms.reduce((sum, p) => {
        if (p?.rating != null && p?.ratingCount != null && p.ratingCount > 0) return sum + p.ratingCount
        return sum
      }, 0)

      const item: Record<string, unknown> = {
        '@type': 'Book',
        name: book.title,
        author: { '@type': 'Person', name: book.author },
        image: book.coverUrl,
        url: book.url,
        ...(book.isbn ? { isbn: book.isbn } : {}),
      }
      if (ratingValue != null && ratingCount > 0) {
        item.aggregateRating = {
          '@type': 'AggregateRating',
          ratingValue: ratingValue.toFixed(2),
          ratingCount,
          bestRating: '5',
          worstRating: '1',
        }
      }
      return { '@type': 'ListItem', position: i + 1, item }
    }),
  }
}

// 讀年份最新的檔案，不用「今年」判斷：1 月初當週書單可能還在去年的檔案裡
const dealFiles = import.meta.glob<WeekEntry[]>('../../data/*-kobo99-deals.json', { eager: true, import: 'default' })
const latestFile = Object.keys(dealFiles).sort().at(-1)!
const deals = dealFiles[latestFile]
const dataYear = Number(latestFile.match(/(\d{4})-kobo99-deals/)![1])

// 年底最後一週會跨年：該週 1 月的日期屬於檔案年份的隔年
function saleYear(book: Book, week: number): number {
  return week >= 52 && Number(book.date.split('/')[0]) === 1 ? dataYear + 1 : dataYear
}

export default function App() {
  const latest = deals[0]
  const firstDate = latest.books[0]?.date ?? ''
  const lastDate = latest.books[latest.books.length - 1]?.date ?? ''
  const dateRange = firstDate === lastDate ? firstDate : `${firstDate} – ${lastDate}`

  const jsonLd = buildJsonLd(latest.books, latest.week)

  return (
    <>
    <Helmet>
      <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
    </Helmet>
    <div className="min-h-screen bg-neo-bg font-sans relative">
      {/* Halftone background pattern */}
      <div className="bg-halftone absolute inset-0 pointer-events-none opacity-[0.035]" />

      {/* Header */}
      <header className="relative bg-black border-b-4 border-black px-6 py-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end gap-2">
            <h1 className="text-5xl sm:text-7xl font-black uppercase tracking-tighter text-neo-secondary leading-none">
              Kobo 99
            </h1>
            <p className="text-white font-bold text-base sm:text-lg tracking-wide sm:mb-1">
              每週特價電子書 各平台評分一覽
            </p>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="relative max-w-7xl mx-auto px-4 sm:px-6 py-10">
        {/* Week label */}
        <div className="inline-block mb-8">
          <div className="bg-neo-secondary border-4 border-black shadow-[6px_6px_0px_0px_#000] px-5 py-2 rotate-[-1deg]">
            <span className="font-black text-lg uppercase tracking-wide">
              第 {latest.week} 週 &nbsp;
            </span>
            <span className="font-bold text-base">{dateRange}</span>
          </div>
        </div>

        {/* Book grid */}
        {(() => {
          const todayBooks = latest.books.filter((b) => {
            const [m, d] = b.date.split('/').map(Number)
            const now = new Date()
            return now.getFullYear() === saleYear(b, latest.week) && now.getMonth() + 1 === m && now.getDate() === d
          })
          const otherBooks = latest.books.filter((b) => !todayBooks.includes(b))

          return (
            <div className="flex flex-col gap-6">
              {todayBooks.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {todayBooks.map((book) => (
                    <div
                      key={book.url}
                      className={todayBooks.length === 1 ? 'lg:col-span-2' : 'flex'}
                    >
                      <BookCard book={book} year={saleYear(book, latest.week)} />
                    </div>
                  ))}
                </div>
              )}
              {otherBooks.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {otherBooks.map((book) => (
                    <BookCard key={book.url} book={book} year={saleYear(book, latest.week)} />
                  ))}
                </div>
              )}
            </div>
          )
        })()}
      </main>

      {/* Footer */}
      <footer className="relative border-t-4 border-black bg-black mt-16 px-6 py-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-neo-secondary/70 font-medium text-xs tracking-widest uppercase">
            資料每週自動更新 · 評分僅供參考
          </p>
          <div className="flex items-center gap-4 text-xs font-medium">
            <a
              href="https://github.com/eriiic0225/kobo99"
              target="_blank"
              rel="noopener noreferrer"
              className="text-white/60 hover:text-white transition-colors duration-100 uppercase tracking-wide"
            >
              GitHub
            </a>
            <a
              href="https://forms.gle/r7DnX868G9rCagu78"
              target="_blank"
              rel="noopener noreferrer"
              className="text-white/60 hover:text-white transition-colors duration-100 uppercase tracking-wide"
            >
              回報問題
            </a>
            <span className="text-white/30 uppercase tracking-wide">© 2026 Kobo99</span>
          </div>
        </div>
      </footer>
    </div>
    </>
  )
}
