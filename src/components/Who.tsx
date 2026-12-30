import { useStore } from '../store'

// Who is responsible: one initial, or both overlapping
export default function Who({ personId }: { personId: string | null }) {
  const { people } = useStore()
  const shown = people.filter((p) => personId === null || p.id === personId)
  const label = shown.map((p) => p.name).join(' und ')
  return (
    <span className="who" role="img" aria-label={`Für ${label}`}>
      {shown.map((p) => (
        <span key={p.id} className="avatar" data-person={people.indexOf(p) + 1}>
          {p.name.charAt(0).toUpperCase()}
        </span>
      ))}
    </span>
  )
}
