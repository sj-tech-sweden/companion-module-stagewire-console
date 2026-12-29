# Working in this repository

- **The console decides.** The module sends what key was pressed (`tap`, `key`) or a command, and shows what the console
  says. Rules belong in `sj-tech-sweden/stagewire-console`, in `app/src/engine/`.
- **What comes in** is described in `app/src/engine/feed.js` there and typed in `src/desk.ts` here. Change both together,
  and keep the module working with a console that does not send something new yet.
- **Meanings are the same as on the screen:** yellow is selected, red is in the programmer, green runs, purple is an effect
  (`src/colours.ts`). Plain words, no jargon.
- **Ids are in people's saved buttons.** Never rename an action, feedback, option or variable without an upgrade script
  in `src/main.ts`.
- **`@companion-module/base` stays on 2.0**, so Companion 4.3 and later can use it.
- A code of the console is sent once and never again: it throws the code away after a few wrong ones.
- A press that can't be sent is dropped, never sent later.
- After a change: `yarn prettier -w . && yarn test && yarn package`. Commit messages start with `feat:`, `fix:` and so on.
