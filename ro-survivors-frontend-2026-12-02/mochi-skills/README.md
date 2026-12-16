# Mochi custom content

The forked game engine is not replaced. The existing native initialization points
import engine/bridge.js. Keep that boundary stable and native reads lazy.

## File ownership

- engine/: semantic native bindings, adapter and bridge.
- registry/: content validation, class registration and native compilation helpers.
- thief/, ninja/: authored class definitions, skills, passives, talents and runtime.
- swordsman/, archer/, acolyte/, merchant/: existing native-style class overrides,
  exported by each class's index.js. These retain their native helper contracts;
  they are not yet converted to the authored definition schema.
- content.js and overrides.js: compatibility exports; the latter also retains
  shared talent progression and save migration rules until the rules refactor.
- translations.js, mage-balance.js, auto-equip.js: existing independent modules.

When changing a class, edit that class's own module rather than adding a new
implementation in a compatibility facade. The Thief and Ninja registries run
at their existing native initialization points, with their original metadata,
IDs and skill pool order. Do not add eager native reads or reorder registration.

Run the Node registry/adapter tests from the repository root. For a before/after
comparison, the parity scripts take two checked-out directory paths containing
the front-end source; they do not deploy or change any player data.
