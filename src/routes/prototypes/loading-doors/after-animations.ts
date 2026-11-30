// Calls `done` once every animation inside `element` has finished or been cancelled.
export function afterAnimations(element: Element, done: () => void) {
  let active = true
  const animations = element.getAnimations({ subtree: true })
  void Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
    if (active) done()
  })
  return () => { active = false }
}

