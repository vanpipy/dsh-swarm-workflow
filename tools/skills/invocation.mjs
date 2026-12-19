/**
 * The invocation policy a skill's frontmatter carries.
 *
 * The host reads two keys from a skill's frontmatter: `disable-model-invocation`
 * keeps the skill out of the model catalog and out of the loaders, and
 * `user-invocable: false` only removes the `/name` command. The host also
 * refuses three older spellings outright, and refuses a value that is not a
 * boolean.
 *
 * The rules live here because two callers need them and must not disagree: the
 * scanner that reports the project's skills, and the plugin that registers its
 * own skills with the host. One home for the rule, so a skill the tool calls
 * loadable is a skill the host loads.
 *
 * The host's own rules, read from the host's source:
 *
 * - `disableModelInvocation`, `modelInvocable` and `userInvocable` are the
 *   older spellings of the two canonical keys, and the host refuses a skill
 *   that carries one of them. `modelInvocable` is the older spelling of
 *   `disable-model-invocation`, not of a third key: it asks for the same
 *   thing, so it is refused the same way.
 * - A boolean is a YAML boolean (`true` or `false`), the number `1` or `0`,
 *   or the string `1`, `0`, `true`, `false`, `yes`, `no`, `on` or `off`, in
 *   any case. The host compares the value without trimming it, so `" true "`
 *   is not a boolean: the host refuses the skill, and so does this plugin.
 * - The host ignores a frontmatter key it does not know. This plugin refuses
 *   a near-canonical spelling (`disable_model_invocation`, `modelinvocable`,
 *   `user_invocable`, ...) instead, because a skill that asks for a policy the
 *   host will not apply is a skill whose policy nobody can read. The refusal
 *   is deliberate, and it is stricter than the host.
 */

/**
 * The canonical key each spelling names.
 *
 * The spelling is compared without case and without punctuation, so a file
 * cannot hide one of the host's keys behind a spelling of its own.
 * @type {Map<string, string>}
 */
const CANONICAL_BY_SPELLING = new Map([
  ['disablemodelinvocation', 'disable-model-invocation'],
  ['modelinvocable', 'disable-model-invocation'],
  ['userinvocable', 'user-invocable'],
])

/**
 * The older spellings the host refuses, and the canonical key each one means.
 * @type {Map<string, string>}
 */
const REFUSED_SPELLINGS = new Map([
  ['disableModelInvocation', 'disable-model-invocation'],
  ['modelInvocable', 'disable-model-invocation'],
  ['userInvocable', 'user-invocable'],
])

/**
 * The values the host accepts for a boolean frontmatter key.
 *
 * The host reads `true` and `false` in the spellings people actually write:
 * `yes`/`no`, `on`/`off` and `1`/`0`, in any case, and the numbers `1` and
 * `0`. The value is compared without trimming it, so `" true "` is none of
 * them. Anything else is not a boolean, and a skill that carries one is
 * dropped whole.
 * @type {Map<string, boolean>}
 */
const BOOLEAN_VALUES = new Map([
  ['true', true], ['yes', true], ['on', true], ['1', true],
  ['false', false], ['no', false], ['off', false], ['0', false],
])

/**
 * The key a frontmatter field names, when it names one of the two.
 * @param {string} key - the key as the file wrote it.
 * @returns {string | undefined} the canonical key, when the file named one.
 */
function canonicalKeyFor(key) {
  return CANONICAL_BY_SPELLING.get(key.toLowerCase().replace(/[^a-z0-9]/g, ''))
}

/**
 * The invocation policy a skill's frontmatter carries, or the reason the host
 * would drop the skill whole.
 *
 * The policy is the host's own shape: `modelInvocable` says whether the skill
 * is offered to the model, `userInvocable` whether it keeps its `/name`
 * command. A skill that carries no invocation key is offered to the model and
 * keeps its command, which is what the host does with it.
 * @param {Array<{ key: string, value: string }>} frontmatter - the frontmatter fields, in file order.
 * @returns {{ policy: { modelInvocable: boolean, userInvocable: boolean } | null, invalid: string }} the policy, or the reason there is none.
 */
export function readInvocationPolicy(frontmatter) {
  const values = { disableModelInvocation: false, userInvocable: true }
  for (const field of frontmatter ?? []) {
    const key = String(field?.key ?? '')
    const canonical = canonicalKeyFor(key)
    if (canonical === undefined) continue
    // The host refuses these spellings outright, whatever value they carry.
    const refused = REFUSED_SPELLINGS.get(key)
    if (refused !== undefined) {
      return {
        policy: null,
        invalid: `frontmatter field ${JSON.stringify(key)} is unsupported; use ${JSON.stringify(refused)}`,
      }
    }
    // A key the host cannot read is a key the host ignores, and a skill the
    // host reads differently is a skill whose catalog entry cannot be trusted.
    if (key !== canonical) {
      return { policy: null, invalid: `the frontmatter key ${JSON.stringify(key)} is not spelled ${canonical}` }
    }
    // The host reads the value as YAML wrote it and compares it without
    // trimming it: a quoted value keeps the spaces it holds, and a padded
    // value is not a boolean.
    const value = BOOLEAN_VALUES.get(String(field?.value ?? '').toLowerCase())
    if (value === undefined) {
      return {
        policy: null,
        invalid: `the frontmatter value ${JSON.stringify(field?.value ?? '')} for ${canonical} is not a boolean`,
      }
    }
    if (canonical === 'disable-model-invocation') values.disableModelInvocation = value
    else values.userInvocable = value
  }
  return {
    policy: {
      modelInvocable: values.disableModelInvocation !== true,
      userInvocable: values.userInvocable !== false,
    },
    invalid: '',
  }
}
