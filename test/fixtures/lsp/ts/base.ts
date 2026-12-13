/** A greeter says hello to a name. */
export interface Greeter {
  /** greet says hello to the name. */
  greet(name: string): string
}

/** greet says hello to the name. */
export function greet(name: string): string {
  return `Hello, ${name}`
}
