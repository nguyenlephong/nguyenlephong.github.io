/** Move focus to the heading the reader jumped to, without a second scroll. */
export function focusHeading(id: string) {
  window.requestAnimationFrame(() => {
    const heading = document.getElementById(id)
    if (!heading) return
    if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1')
    heading.focus({ preventScroll: true })
  })
}
