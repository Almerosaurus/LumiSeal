let idSequence = 0;

export function createUniqueId(prefix: string): string {
  idSequence = (idSequence + 1) % 1_000_000;
  return `${prefix}-${Date.now()}-${idSequence}`;
}

export function resetIdSequence(): void {
  idSequence = 0;
}
