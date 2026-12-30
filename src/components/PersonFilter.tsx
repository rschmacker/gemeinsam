import { useStore } from '../store'

// "Alle" shows everything; a name shows that person's own and shared tasks
export default function PersonFilter({
  value,
  onChange,
}: {
  value: string | null
  onChange: (personId: string | null) => void
}) {
  const { people } = useStore()
  if (people.length < 2) return null
  const options = [{ id: null, name: 'Alle' }, ...people]
  return (
    <div className="segmented" role="group" aria-label="Aufgaben von">
      {options.map((o) => (
        <button
          key={o.id ?? 'all'}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
        >
          {o.name}
        </button>
      ))}
    </div>
  )
}
