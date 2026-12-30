import { showToast, useToast } from '../toast'

export default function Toast() {
  const toast = useToast()
  return (
    <div className="toast-area" role="status">
      {toast && (
        <div className="toast">
          <span>{toast.text}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                showToast(null)
                toast.undo?.()
              }}
            >
              Rückgängig
            </button>
          )}
        </div>
      )}
    </div>
  )
}
