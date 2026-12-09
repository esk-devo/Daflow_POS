// True on phones and tablets, where focusing a text input opens the on-screen keyboard
export function isCoarsePointer(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
}
