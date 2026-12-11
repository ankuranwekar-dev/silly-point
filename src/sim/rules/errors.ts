/** Thrown when a rules function is called in a state where the Laws do not allow it. */
export class RulesError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RulesError';
  }
}
