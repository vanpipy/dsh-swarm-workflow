# Orientation — dsh-swarm-workflow

Work item: understand the bundle before changing it.

    The plugin's architecture is mapped: every shipped file is named with its
    owner and its role, the surfaces the plugin adds are listed, and the three
    prompt views are described with the file each one is composed from.
        id: ORI-1
        check: a written map that names all 16 shipped files (index.js,
        client.js, cordis.patch.yml, locale/en.json, locale/zh.json, icon.svg,
        package.json, prompt-overlay.md, runtime-note.md, swarm-prompt.md,
        skills/swarm-engineering/*.md and skills/swarm-engineering/languages/*.md)
        and states which of them are composed into a prompt, which are read as
        a skill, and which are never composed.
        source: the assignment

    The craft guidance under skills/swarm-engineering/ is characterized: each
    file's section list is reported, and each file's registered skill name is
    reported.
        id: ORI-2
        check: one entry per craft file (shared, developer, tester, reviewer,
        python, java, go, typescript, rust) carrying its sections and the
        skill name it registers under, read from the file itself.
        source: the assignment

    The validation record under docs/validation/ is summarized: what each of
    the two test beds demonstrated, what each acceptance report states as its
    boundary, and which findings remain open.
        id: ORI-3
        check: one entry per lab (craft-lab, mixed-lab, swarm-lab) naming its
        verdict, its stated boundary, and every open item; the open Go
        cross-language divergence named explicitly.
        source: the assignment

    The current state of the test suite is reported from an actual run.
        id: ORI-4
        check: the exit status and the per-suite result of `node test/run.mjs`,
        with the command's own output quoted, not a recollection of it.
        source: the assignment
