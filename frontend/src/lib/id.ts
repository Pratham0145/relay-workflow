/** Short random id for list rows. Call from handlers or factories, never at module scope. */
export function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}
