
The following sections record the earlier Chunin physical-skill implementation scope.
The later Ninjutsu talent branch is documented separately below.

## 1. Architecture and scope

- Read the existing Mochi architecture, Ninja modules, projectile interfaces, and native second-job talent framework before editing.

- Keep Ninja-specific implementations inside mochi-skills/ninja/.

- Reuse existing native interfaces and generic helpers whenever possible.

- Do not modify native bundles without first reporting the missing interface, proposed generic extension, and justification.

- Preserve existing persistent IDs, first-job talents, skill slots, base skill behavior, and unrelated classes.

- Do not implement Jonin talents as part of the physical-skill scope.

## 2. Chunin talent framework

Follow the existing second-job talent structure where practical.

- Chunin has a separate 50-point talent budget.

- Create two physical branches: Ninjato and Throwing.

- Each branch contains two learnable skills.

- Follow native second-job skill unlock thresholds of 0 and 15 invested points.

- Each skill has two mutually exclusive specialization paths, each containing three intermediate talents and a final specialization talent.

- Final specializations require 45 points invested in their branch.

- The first skill's paths are arranged on the left, the second skill's paths on the
  right, and shared passives between them. The 15-point second skill and 45-point
  final specializations retain their thresholds; intermediate and passive thresholds
  follow their new rows. Existing allocations that no longer meet those thresholds
  are refunded by native save restoration.

- Mutual exclusion applies to the two paths of the same skill. Do not introduce additional global ultimate restrictions without verifying the existing native rules.

- Include approximately seven shared passive talents per branch, generally with five ranks.

- Verify that each specialization is reachable with the available talent budget.

## 3. Phantom Clone — 幻影分身

### Specialization A: Shadow Clone — 影分身

Focus on basic attacks.

Intermediate talents should improve:

- Clone attack speed.

- Clone basic attack damage.

- Clone duration.

Final specialization:

- Unlock autonomous 120-degree clone basic attacks at 50% of the player's basic attack damage; Mikiri is not required.

- Use the player's effective basic attack interval and melee reach. For ranged weapons, use native dagger reach.

- Without this specialization, clones do not perform basic attacks.

- Clone attacks must not trigger additional Mikiri rolls or recursively create clones.

### Specialization B: Phantom Resonance — 幻影共鳴

Focus on Ninjato skills.

Intermediate talents should improve:

- Clone duration.

- Clone damage inheritance.

- Mimicked skill damage.

Final specialization:

- Active clones mimic the player's Haze Slasher and Shadow Slash attacks.

- Resolve attacks using the clone's position.

- Use a configurable fraction of the original skill coefficient.

- Mimicked attacks must not recursively trigger clone effects, additional skill casts, or duplicated resource costs.

- Do not automatically inherit unrelated deity effects unless their compatibility is verified.

### Deity: Autonomous Clone — 自律分身

Clones become mobile combat companions.

- Follow the player when no appropriate enemy is available.

- Automatically approach nearby enemies; attacking requires the Shadow Clone specialization.

- Return to the player when the target dies, becomes unreachable, or moves too far away.

Investigate the existing navigation methods before implementing:

- walk.flowDir()

- walk.lineClear()

- walk.resolve() or the appropriate native movement resolver.

- walk.pathTo()

Reuse the existing player-centered flow field for following the player.

For enemy pursuit, use direct movement when unobstructed and cached paths when obstacles prevent direct movement.

Do not rebuild a full flow field per clone. Do not invoke pathTo every frame.

Reuse the existing mobile companion implementation if suitable.

Investigate animation updates, collision, target selection, path caching, multiplayer synchronization, and lifecycle cleanup.

If safe autonomous movement is not achievable through existing interfaces, report the blocker and leave this deity incomplete rather than introducing unsafe runtime patches.

## 4. Final Strike — 一閃

Preserve the existing HP consumption and damage conversion mechanics.

### Specialization A: Sacrificial Strike — 捨身一閃

Focus on single-target burst damage.

Intermediate talents:

- Increase the damage conversion coefficient of consumed HP.

- Increase Final Strike critical damage.

- Increase damage when the player's HP is low.

Final specialization:

- Consume additional HP to further strengthen Final Strike.

- Use actual HP consumed for damage calculation.

- Preserve the existing minimum surviving HP rule.

### Specialization B: Flash Strike — 瞬身一閃

Focus on mobility and circular area damage.

Intermediate talents:

- Increase the circular attack radius.

- Increase Final Strike skill haste.

- Strengthen its interaction with Mikiri.

Final specialization:

- Teleport the player to a valid position near the selected enemy.

- Perform one circular 360-degree attack centered on the destination.

- Do not deal damage along the teleport path.

- Use native walkability and collision validation.

- Mikiri activation reduces the remaining cooldown of Final Strike.

- Preserve the normal HP consumption and damage conversion mechanics.

Important upgrade restriction:

- Flash Strike must not receive additional-target upgrade cards.

- Filter these cards from the eligible upgrade pool rather than allowing ineffective upgrades.

- Additional targets must never cause multiple teleports or multiple circular attacks.

### Deity: Blood Aegis — 血之護身

- Convert 50% of actual HP consumed by Final Strike into a temporary damage-absorbing shield.

- Duration: 4 seconds.

- Absorb ordinary incoming melee and ranged damage.

- Recasting retains the larger of the remaining shield capacity or the new shield capacity and refreshes its duration.

- Shield capacities do not accumulate.

- The shield must not absorb Final Strike's own HP consumption.

- Use the existing Mochi hurt hook or a verified native shield interface.

- Do not reuse Endure-specific Bastion effects such as explosions, automatic skill casts, or damage reflection.

- Provide a native-style buff icon and duration timer if supported.

- The deity must support both Final Strike specializations.

## 5. Throw Huuma Shuriken — 風魔手裏劍

Preserve normal straight outbound flight and return flight.

### Specialization A: Phantom Huuma Formation — 影風魔陣

Intermediate talents:

- Increase Phantom Huuma damage.

- Increase its stationary attack radius.

- Increase its stationary duration in seconds.

Final specialization:

- The original Huuma returns normally.

- The phantom Huuma remains at the destination and continuously rotates, damaging nearby enemies before disappearing.

- Use a bounded damage tick interval.

- Do not produce damage every rendering frame.

### Specialization B: Cross Return — 交叉迴旋

Intermediate talents:

- Increase return-phase damage.

- Increase Huuma critical damage.

- Increase skill haste.

Final specialization:

- Outbound flight remains straight.

- During the return phase, the original Huuma and phantom Huuma follow different curved trajectories, approaching the player from opposite sides.

- Both return toward the player's current position.

- Returning projectiles can damage enemies again even if those enemies were hit during the outbound phase.

- Track outbound and return hit history separately.

- Keep hit counts bounded.

- Do not implement additional flight-distance talents.

### Deity: Rending Huuma — 裂空風魔

Surround the rotating Huuma with an extended cutting wind edge.

- The inner blade collision area retains normal damage.

- Enemies outside the direct blade radius but inside the extended wind radius receive partial damage.

- Initial balancing proposal: outer radius equals 150% of the normal blade radius; outer damage equals 50% of normal damage.

- Inner and outer collision areas must be mutually exclusive for each damage event.

- An enemy must not receive both inner and outer damage from the same collision event.

- Inner hits retain priority when both areas overlap.

- Apply the effect to the original Huuma and phantom Huuma, including stationary and returning variants.

- Preserve their existing hit frequency, hit history, and damage coefficients.

- Existing area upgrades should scale both collision radii.

Provide a visual controller interface for the future cutting-wind effect. Temporary visuals are sufficient for now.

## 6. Throw Coins — 金錢投擲

Preserve the existing run-local Zeny economy. Never consume account currency.

### Specialization A: Bounty Hunter — 懸賞獵人

Focus on chest and equipment acquisition.

Intermediate talents:

- Improve ranged physical damage.

- Improve Throw Coins damage.

- Windfall: normal enemies killed by Throw Coins have a chance to drop an additional chest. Critical kills have a higher chance.

Final specialization:

- Elite enemies hit by Throw Coins become bounty targets.

- Killing a marked elite may reward an additional free chest.

- The final blow does not have to come from Throw Coins.

- Reward each enemy at most once.

- Reuse existing chest creation, loot selection, and free-opening interfaces.

- Do not create a separate chest or pickup system.

Exclude scripted enemies and enemies that are not eligible for normal loot.

### Specialization B: Greedy Blade — 貪婪之刃

Focus on critical hits and resource growth.

Intermediate talents:

- Increase global critical chance.

- Increase Throw Coins critical damage.

- Thrifty: every third successful cast reduces its Zeny cost by one while retaining the corresponding damage.

Final specialization:

- Enemies hit by Throw Coins become marked.

- When a marked enemy is killed by a player's critical hit, increase its normal Zeny and experience rewards.

- The reward multiplier scales with the player's effective critical chance.

- Initial maximum proposal: reward multiplier = 1 + critical chance, capped at 2.0.

- Apply the reward multiplier once per enemy.

- Do not create extra pickup types.

- Do not multiply fixed quest rewards, account currency, or scripted rewards.

Verify that the native damage and death interfaces reliably expose critical-hit and kill attribution.

Do not infer critical kills from displayed damage numbers.

### Deity: All or Nothing — 孤注一擲

- Each successful Throw Coins cast has a 20% chance to consume twice the planned Zeny investment and deal three times its normal damage.

- Roll once per cast, not once per target or damage event.

- When the player cannot afford the doubled cost, perform the normal cast instead.

- Calculate the normal investment damage before applying the deity multiplier.

- Do not apply the additional-investment damage bonus again to the doubled payment.

- Preserve the existing normal investment cap of three Zeny.

- The deity may therefore require up to six Zeny for a triggered cast.

- Use the native deterministic combat RNG.

- Preserve the existing Endless Tower currency exception, but do not generate real Zeny or refund virtual currency.

- The previous One Good Investment deity is replaced by All or Nothing.

## 7. Shared passive talents

Use meaningful attribute differences between the two physical branches.

Suggested Ninjato passive talents:

- Flat maximum HP.

- Armor.

- Melee ATK.

- Global critical chance.

- Evasion.

- Basic attack speed.

- Damage reduction.

Suggested Throwing passive talents:

- Ranged ATK.

- Global critical chance.

- Critical damage.

- Skill haste.

- Movement speed.

- Projectile skill damage.

- Damage against bosses.

Follow existing second-job attribute budgets.

Skill haste must be expressed as numeric haste points, not percentage cooldown reduction.

Duration increases should be expressed in seconds.

Critical chance bonuses must be global attributes. Skill-specific critical damage is acceptable.

## 9. Implementation status and native blockers

The current Ninja modules implement the Ninjato and Throwing branches, clone and
Final Strike specializations, Phantom Huuma Formation and Cross Return, Throw Coins
Windfall/Bounty Hunter, and All or Nothing. Balance values not fixed above remain
centralized in `ninja/chunin-balance.js`. The existing Chunin Ninjutsu branch and
Jonin content are not changed.

Rending Huuma now replaces the former Fractured Huuma side-return deity behavior
under the existing Huuma deity identity. Its optional native collision profile
classifies inner and outer hits before hit history or damage is changed.

Greedy Blade now uses the optional native lethal-hit context and normal reward
multiplier. It only changes ordinary in-run Zeny and experience gems for a marked target
killed by a player's critical hit; scripted, account, and Endless Tower rewards are
not changed.

The native party-decoy payload currently synchronizes one clone, so additional local
clones are not fully represented to remote party members. Multiplayer clone
synchronization remains unchanged.

Avoid introducing redundant or excessively powerful multipliers.

### Final implementation review

Blood Aegis fully replaces Double Flash under the existing `final_strike` deity
identity. It only grants a shield equal to 50% of HP spent for 4 seconds; refreshes
keep the greater remaining capacity. Normal and Sacrificial Strike retain native
target-count behavior, while Flash Strike filters that aspect and performs one
teleport plus one arrival-area pass.

Autonomous clone movement is installed only while the Autonomous Clone deity is
owned. Following uses the existing player-centered flow field; enemy pursuit moves
directly when line-clear and uses cached native paths when blocked. Each clone caches
its own path for 0.5 seconds and never rebuilds a flow field. No multiplayer payload
change is included.

Huuma keeps one hit set per projectile and flight phase. Native turnaround clears
the outbound set; every Cross Return projectile then tracks its own return hits.
This permits the original and phantom to each hit an enemy once on return while
preventing repeated hits from the same projectile. Native return steering continues
to follow the player's current position.

The native projectile loop now supports an optional pre-hit collision profile. It
expands broadphase only for opt-in projectiles, classifies each candidate before
hit-set mutation, and applies one damage multiplier before the existing damage
settlement. Unconfigured projectiles retain their native collision and history
behavior. Rending Huuma uses a 1.5x outer radius and 0.5x outer damage; stationary
Phantom Huuma applies the same mutually exclusive classification locally.

Native `damageEnemy` now passes a backward-compatible third kill-hook argument with
source, skill ID, attacker, critical, lethal, and resolved damage. A kill hook may
set `normalRewardMultiplier`; native death settlement reads it after kill hooks and
applies it only to already-calculated ordinary run Zeny and experience gems. Character
Base/Job experience is unaffected. The
existing killed guard and replica check prevent duplicate rewards; old two-argument
kill hooks continue to work.

All or Nothing makes at most one deterministic combat RNG check per valid cast.
Normal planned damage is calculated first, the deity doubles payment and triples
that damage, then Thrifty discounts the final payment. If the resulting deity payment
is unaffordable, the cast falls back to the normal investment and damage. Additional
Stake damage is based only on the planned amount. Windfall is restricted to ordinary
mobs and Bounty Hunter to eligible elites, so those talent rewards cannot both apply
to the same enemy. Both remain disabled in Endless Tower. There, Throw Coins uses its
Additional Stake expenditure limit as a virtual investment without reading or changing
`game.zeny`; All or Nothing still affects damage. Normal kill Zeny rewards and Greedy
Blade's modifier are unavailable in that mode.

Fourfold Thunder is the Lightning Jolt core talent; Lightning Armor is its deity.
Each Blaze Shield field deals damage independently, and Inferno Pillars selects
one distinct target per deity rank. Each Watery Evasion field likewise has its own
0.5-second damage timer. Whirlpool replaces that field's damage with mutually
exclusive inner and outer damage zones. Deepwater Pressure is tracked per enemy
across overlapping water fields, clears outside all fields, and adds capped water
slow and outgoing damage reduction; only its additional slow is halved for bosses.

## Ninjutsu talent branch

The Chunin Ninjutsu branch shares the 50-point Chunin budget with the other branches.
Its capacity is 65 points: three independent 10-point elemental routes and 35 shared
points. The Learn nodes add Blaze Shield, Watery Evasion and Lightning Jolt to the
run's card pool rather than granting starting skills. Each elemental route requires
the preceding node at maximum rank; its core requires 45 branch points. The existing
core IDs are unchanged. Old core allocations that do not meet the new requirements
are refunded by native save restoration.

| Branch points | Fire | Water | Lightning | Shared |
| --- | --- | --- | --- | --- |
| 0 | Learn Blaze Shield | Learn Watery Evasion | Learn Lightning Jolt | Ninjutsu Mastery, Rapid Hand Seals |
| 10 | Fire Mastery | Water Mastery | Lightning Mastery | Spell Expansion, Breath Control |
| 20 | Blazing Expansion | Extended Waters | Thunder Amplification | Mind's Eye, Sustained Ninjutsu |
| 30 | Scorching Inferno | Water Resistance | Lightning Speed | Ninjutsu Expertise |
| 45 | Blazing Burn | Deepwater Pressure | Fourfold Thunder | — |

Elemental masteries add 4% magic damage per rank without affecting physical
elemental hits. Scorching Inferno increases only the field's direct hit; its burn
inherits resolved damage. Field duration bonuses stack additively with cards.
Per the final design clarification, Ninjutsu Mastery grants 3% magic damage per rank
instead of MATK, while Spell Expansion and Ninjutsu Expertise grant global area and
critical damage, including physical skills.

## 8. Implementation and verification

First inspect the actual current implementation of all four skills.

Use centralized, configurable balancing constants for values that have not been finalized. Report these provisional values explicitly.

Keep English terminology consistent with the existing localization and iRO skill naming conventions.

Do not produce final artwork or sound effects in this phase.

Perform syntax checks, git diff --check, and only the minimal focused behavior checks necessary to establish correctness.

Do not run the full test suite or a lengthy browser test campaign.

At completion, report:

- Modified files.

- Implemented talent paths and deity effects.

- Final and provisional balance values.

- Native interface feasibility, especially clone navigation, chest rewards, critical-kill attribution, and projectile collision.

- Any unsupported operations or remaining blockers.

- Whether native bundles were modified.

Do not commit, push, switch branches, or modify the deployment pipeline.
