import { P } from './paths'
export default function Icon({ n }: { n: string }) {
  return <svg className="i" viewBox="0 0 24 24"><path d={P[n] || P.file} /></svg>
}
