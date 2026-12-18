import { TransitionLink } from "@/components/transition-link"
import type { PostSummary } from "@/lib/blog"
import { formatDate } from "@/lib/utils"

interface PostListProps {
  readonly posts: readonly PostSummary[]
}

/** Displays complete post titles and stable publication dates in their supplied order. */
export function PostList({ posts }: PostListProps) {
  if (posts.length === 0) {
    return <p className="empty-writing">Nothing published yet.</p>
  }

  return (
    <ul className="post-list">
      {posts.map((post) => (
        <li key={post.slug}>
          <TransitionLink href={`/blog/${post.slug}`} className="post-link">
            <span className="post-title"><span className="post-title-text">{post.title}</span></span>
            {post.slug === "slop-bots" && (
              <svg className="arena-preview" viewBox="0 0 100 36" aria-hidden="true">
                <path stroke="currentColor" d="M0 31h100M5 33h6m78 0h6" />
                {[false, true].map((right) => (
                  <g key={String(right)} transform={right ? "translate(100 0) scale(-1 1)" : undefined}>
                    <g className="fighter" fill={right ? "#f35948" : "#36b4dc"}>
                      <path d="M9 12h4V6h10v6h3v5h6v-3h5v9H26v2h-2v3h4v3h-8v-6h-6v3h2v3H7v-4h3v-5H6v-8h3z" />
                      <path fill="#121212" d="M16 8h7v2h-7zm-3 7h9v5h-9z" />
                      <path fill="#fff" d="M20 8h2v2h-2z" />
                    </g>
                  </g>
                ))}
                <path className="impact" stroke="#ffb454" d="M50 3v7m0 15v5M42 7l4 5m12-5-4 5" />
              </svg>
            )}
            <time dateTime={post.date} className="post-date">{formatDate(post.date, "short")}</time>
          </TransitionLink>
        </li>
      ))}
    </ul>
  )
}
