// Tells if a value from outside the Plugin is a text that is not empty.
export const isText = (value: unknown): value is string =>
  typeof value === 'string' && value !== '';
