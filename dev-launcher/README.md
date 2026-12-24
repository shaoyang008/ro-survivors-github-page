# Local Dev Mode — UI lifecycle integration

From the repository root, install the existing project dependencies if needed,
then run:

```powershell
npm install
node dev-launcher\launcher.mjs
```

The launcher uses Playwright Chromium if installed, otherwise a locally installed
Chrome or Edge. Set `MOCHI_DEV_BROWSER_PATH` to an explicit Chromium-compatible
executable if needed. No existing browser profile or player account is used.

The panel's **Exit** button, closing the window, or reloading/navigating away ends
the session. Start the launcher again for a new empty session. The account and
save responses exist only in the launcher process; other API routes, online town,
party connections, external requests and service workers are blocked. The local
server accepts only its own browser's session token and never proxies requests.

The launcher keeps the original character creation and selection screens and
offers both first- and second-job characters in its isolated session.
Dev-only **Base Level** and **Job Level** inputs are inserted into the native
character creation dialog. Job Level defaults to the selected class's maximum;
second-job characters also have the native first-job talent budget.
They receive their base job's ordinary starter equipment instead of the native
test character's legendary equipment.
Their ranges follow the selected registered class;
values are applied immediately before the native creator saves the character,
so normal name validation, starter data, equipment, talent screens and game
entry remain unchanged. There is no separate Dev Panel character creator or
alternate start command.

The skill catalog comes from the live native and Mochi registry. Eligible skills
can be added using the native skill lifecycle and the current class, equipment,
slot checks. The native grant method restores health. Existing weapon rank and
registered effects are displayed. The panel refreshes while it is not being edited.

During normal gameplay a small gear button appears at the HUD's bottom-left
corner. The developer panel starts collapsed, opens from the gear and closes
back to the gear with its × button. Both elements move into the fullscreen
element so they remain available in fullscreen. They are hidden during login,
loading, character selection and results.

The Dev Mode panel uses Traditional Chinese regardless of the game's language setting.
The panel retains uncommitted inputs across refreshes and groups controls into
**Character**, **Skills** and **Monsters**. It automatically binds to a verified native single-player
world, whether started by the ordinary UI or other existing isolated flow. It
provides:

The skill selector includes the current job pool and the registered skills of
its corresponding second-job branches, even before promotion. Equipment and
slot restrictions still apply. The deity selector uses eligible equipped
skills. The monster selector is limited to the selected stage's monster pools.
Automatic spawning is disabled as soon as the native single-player world is
bound and can be enabled explicitly from the Combat controls. Exiting restores
the native spawning method.

The Character tab can temporarily select one first-job and one corresponding
second-job ultimate talent for the current run. It bypasses talent prerequisites
and points, and temporarily replaces the character's original ultimate talents;
applying this picker also replaces the listed choices made in the Skills tab.
Other invested talents remain active. Use **還原原有天賦** to restore the
original loadout. The selection does not automatically equip skills. Native
weapon restrictions still apply to talent effects. These controls do not change
the character's saved talents or the normal skill card pool.

Equipped second-job skills also have their own final-talent picker in the Skills
tab. It replaces only that skill's choice and keeps choices for other skills.
Create the corresponding second-job character to test its class-specific effects.
In isolated Chunin runs the runtime uses the Chunin identity so those effects
are active. Hidden legacy upgrade keys stay in saved skill state but are not
duplicated in the panel; conditional upgrades appear when eligible.

Natural EXP level-ups default to disabled for the disposable run. The Character
tab contains a **Natural leveling** toggle that restores or blocks the native
`gainExp` path. When disabled, drops and chests do not advance the in-run level;
use the Run level control instead. The native method is always restored when
the Dev Mode world ends.

The gameplay panel is organized into **Character**, **Skills** and **Monsters**
tabs. Skill and monster pickers are searchable, skill icons use the
native icon resolver, and selected skill configuration keeps level, upgrades,
pause state, cooldown reset and deity controls together. The selected tab,
search terms and uncommitted values survive refreshes.

The Skills tab mirrors the native skill bar's slot count. An occupied slot
selects that skill and opens its card settings; an empty slot opens the
searchable job-skill picker and fills the slot when equipped. The deity selector
is a compact dropdown with a rank stepper; the two icon buttons below apply and
remove the selected deity.

The splash **Talents** link is allowed to open its same-origin `talents.html`
reference page as a popup without ending the disposable session; all other
popups and external navigation remain blocked.

Manual monster spawning uses the selected stage's normal wave pool, including
Normal and Elite variants, plus that stage's registered Boss/MVP definitions.
The generated enemy controls can independently stop movement and attacks for
all currently tracked manual monsters and future manual spawns. On cleanup,
their native speed and boss AI state are restored before the monsters are
removed.

Dev Mode is a build-configurator rather than a progression simulator. Inside
the isolated run it can add and remove job-compatible skills without waiting for
level-up choices. Active skills are created and removed with native
`grantSkills`, `addWeapon`, `clearScene` and `destroy` paths. Passive skills use
the same native grant/recompute maps as a normal passive choice. The basic
attack cannot be removed. Active rank and registered upgrade/effect values can
be changed through the native `saveState`/`loadState` state boundary; values are
bounded by the registered aspect caps and effect definitions, then native
derived stats are recalculated. Deities are selected with `setSkillDeity`;
their rank override is applied inside a temporary wrapper around native
`syncSkillDeity`, restored when the run ends.

Cooldown reset is available for any installed active skill with the verified
native finite timer lifecycle, including Mochi-created active skills, while it
is not casting. It is a one-time reset; there is no permanent zero cooldown.
Operations blocked by current equipment, full slots, a casting skill or absence
of an eligible active deity display the native reason. Random level-up offer
controls are intentionally absent. A skill can be lowered or removed, but
previously created projectiles/effects are not cancelled by skill removal.

- Native player damage immunity and full healing. Turning immunity off restores
  the preceding native setting; scripted instant-defeat events bypass it.
- A switch for the native automatic spawn loop. It also delays scheduled boss
  and horde spawns; existing monsters, their summons and manual spawns continue.
- Manual spawning from the live monster registry, limited to 1–20 at a time
  and 100 tracked monsters. Bosses, special tier monsters and monsters without
  available sprites are shown but disabled. Cleanup uses the native vanish
  method only for tracked monsters; loot or summons already produced remain.
- In-run level 1–200 (a launcher safety limit), using native EXP thresholds and
  stat recalculation. Partial in-run EXP is reset; no new level-up offers are
  generated and permanent character level is not changed. Finish any pending
  upgrade choices first. Native deity rank follows the recalculated run level.
- A one-time cooldown reset for the selected skill only when it uses the native
  base cooldown loop and is not casting or waiting. Special cooldown systems
  are disabled rather than guessed. Normal cooldowns resume immediately.

The skill bar can pause and resume each active skill, including the basic attack,
with the same session-local mechanism. Pausing wraps only that skill instance's
native `update` entry point: its timer, cast progress, rank and upgrades are
preserved, while cooldown advancement and new casts stop. Resuming continues from
the exact stored state without replaying missed time. The shared **Pause All
Skills** and **Resume All Skills** actions apply the same wrappers to every active
skill currently in the run. Paused icons are dimmed and display a pause mark.

Projectiles, chains, damage-over-time, world schedules and other callbacks that
already exist are not wrapped or cancelled; they continue through the native
world and finish normally. A cast already in progress is suspended with the skill
and continues from its stored progress when resumed. Passive skills are shown as
unsupported on click because their effects are stat or hook based and have no
skill-instance update lifecycle. Effects triggered outside a skill instance by
native hooks are likewise not paused independently. All wrappers and pause
states are restored on run destruction, exit, reload or navigation.

Damage statistics are not included.

The response-only bridge is pinned to the current main and engine bundle hashes
and checks bootstrap and native-operation anchors. A bundle update requires reviewing and updating
`bundle.mjs` and `panel.js`; it deliberately refuses to start on an unreviewed version.
Run the bounded smoke checks with `node dev-launcher\smoke.mjs` and
`node dev-launcher\skills-smoke.mjs`.

## Knight rework v0.4 validation

Both pinned bundle hashes in bundle.mjs now match the cumulative Knight v0.3 game
bundles distributed with this package. No validation checks or session isolation
restrictions were removed. The Knight smoke checks for multi-target Bash, Lance
Dance and Skirmish reflect the current gameplay rules.

Before playing, run these commands from the parent repository directory:

```
node --test dev-launcher/bundle.test.mjs
node dev-launcher/knight-smoke.mjs
```

The bundle test was run using the actual two game bundles and minimal
account/HTML fixtures. It validates hashes, native anchors, generated script
syntax, CRLF handling, and rejection of tampered bundles. The real browser smoke
test still requires the full game including its account/bootstrap files, assets
and all modules; it has not been run for this package.
