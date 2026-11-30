import { useEffect } from "react"

const MAX_DATA_WAIT_MS = 5000
let revealed = false
let routeReady = false
let pending = 0
let deadline: ReturnType<typeof setTimeout> | undefined

function remove() {
  if (revealed) return
  revealed = true
  clearTimeout(deadline)
  const splash = document.getElementById("splash")
  if (!splash) return
  splash.classList.add("is-leaving")
  // A timer rather than transitionend: transitions don't run in a background
  // tab, which would strand the splash on screen.
  setTimeout(() => splash.remove(), 250)
}

function settle() {
  // Deferred to a task: a widget's cleanup runs before its siblings have
  // registered, so a synchronous check would see a premature zero.
  setTimeout(() => {
    if (routeReady && pending === 0) remove()
  }, 0)
}

// Once the route is mounted, background requests have a limited time to
// finish before their own loading states take over.
export function revealRoute() {
  if (routeReady) return
  routeReady = true
  deadline = setTimeout(remove, MAX_DATA_WAIT_MS)
  settle()
}

// Hold the splash while `loading` is true, so it stays up until this widget has
// its data. Unmounting settles the count too, which is what keeps it correct
// under StrictMode's mount/unmount/mount and on route changes.
export function useSplashTask(loading: boolean) {
  useEffect(() => {
    if (!loading || revealed) return
    pending++
    return () => {
      pending--
      settle()
    }
  }, [loading])
}
