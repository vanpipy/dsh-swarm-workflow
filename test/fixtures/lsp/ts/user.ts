import { greet } from './base'

/** use says hello through the base module. */
export function use(name: string): string {
  return greet(name)
}
