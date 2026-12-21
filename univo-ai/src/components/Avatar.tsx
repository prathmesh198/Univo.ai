/**
 * Avatar badge component showing user initials inside a circular monochrome badge.
 */
export default function Avatar({ name, cls = '' }: { name: string; cls?: string }) {
  const initials = (name || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')
  return <div className={`av ${cls}`}>{initials || 'U'}</div>
}
