/**
 * Brand mark component rendering the official UNIVO.AI transparent icon.
 */
export function Mark({ size = 40 }: { size?: number }) {
  return (
    <img
      src="/univo-icon-transparent.png"
      alt="UNIVO.AI"
      width={size}
      height={size}
      style={{ objectFit: 'contain', display: 'block' }}
    />
  )
}

/**
 * Full UNIVO.AI brand wordmark + icon component for sidebars and forms.
 */
export default function Logo({ size = 40 }: { size?: number }) {
  return (
    <div className="logo">
      <Mark size={size} />
      UNIVO.AI
    </div>
  )
}
