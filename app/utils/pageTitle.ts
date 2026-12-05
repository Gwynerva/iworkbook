export function pageTitle(...parts: (string | undefined | null)[]) {
  return parts.map(part => part?.trim()).filter(Boolean).join(' · ')
}
