/** The saved value while we still offer it; null when there is none or storage is blocked. */
export function storedChoice<T extends string>(key: string, allowed: readonly T[]): T | null {
  try {
    const stored = localStorage.getItem(key)
    return allowed.find((value) => value === stored) ?? null
  } catch {
    return null
  }
}

/** Shows the choice on this page and keeps it for the next one when storage allows. */
export function saveChoice(attribute: string, key: string, value: string): void {
  document.documentElement.setAttribute(attribute, value)
  try {
    localStorage.setItem(key, value)
  } catch {
    // storage is blocked or full: the choice lasts for this page
  }
}
