/** A student input the standard does not allow (shown to the user, never thrown past the orchestrators). */
export class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InputError';
  }
}

export class ProfileUnavailableError extends Error {
  constructor(label: string) {
    super(`${label} cannot be used yet.`);
    this.name = 'ProfileUnavailableError';
  }
}
