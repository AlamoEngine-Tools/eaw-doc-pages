---
title: "Script Categories"
description: "The Forces of Corruption script folders, what each kind of script is for, and the dialog file syntax."
---

Every script should define a function `Base_Definitions`, either directly or in one of its required scripts. The game calls it when it creates a script state, and again each time it releases a pooled state, before it sets the host globals. The [Lua script lifecycle](/lua/script-lifecycle/#5-script-setup) page describes the exact timing and what a save game restores instead.

## `AI`

Contains all galactic AI plans, and the subfolders `LandMode` and `SpaceMode` with the plans for those game modes.
At startup, the game enumerates `*.lua` in its own `Data\Scripts\AI`, `AI\SpaceMode`, `AI\LandMode`, `AI\StoryArc`, and `Data\Scripts\Interventions` directories relative to the game directory, and then in the registered MegaFiles. That enumeration doesn't search a mod folder, so the game doesn't load loose plan files in a mod directory at startup. Plan files packed into a MegaFile that the mod registers are expected to be enumerated (from the archive search, not tested). Scripts referenced by name later still resolve through the normal mod-aware script path.
The game recognises scripts in this folder at startup only if they're in the main game directory (not in a mod folder), or if a loaded `.meg` file contains a script of the same name. In the latter case, the script from this folder overrides the one in the `.meg` file.

## `Evaluators`

Perceptions can invoke the scripts in this folder to run Lua commands that compute something. These scripts contain a function `Evaluate`, which the game calls when a perception invokes the script. The game passes the return value back to the perception.
They also contain a function `Clean_Up` to reset variables that hold pointers. The game calls `Evaluator_Clean_Up`, which PGBaseDefinitions implements and which calls `Clean_Up`.

## `FreeStore`

The scripts in this folder handle the AI free store: they control the units that no active AI plan needs.

## `GameObject`

Contains the unit scripts, which the `Lua_Script` tag attaches to units. Each unit receives its own script state. States are pooled by default: when the unit dies, the game cleans the state with `Flush_G` and `Base_Definitions` and hands it to the next unit with the same script. So a number, string, boolean, or function global that `Base_Definitions` doesn't reset carries over. [Lifecycle of one script state](/lua/script-lifecycle/#1-lifecycle-of-one-script-state) describes pooling, `ScriptPoolCount`, and what `Flush_G` keeps.
The game calls the `main` function when it spawns the unit. Instead of defining their own `main` function, unit scripts usually require PGStateMachine, which implements the `main` function and offers state machine functionality.
Unit and structure scripts must set the variable `ServiceRate` to a number in the setup phase. If it's nil or not a number, the game never services the script at all, and its `main` never runs. The shipped PGStateMachine library sets it to 0.2 before `Definitions` runs.

## `Interventions`

Contains the game's intervention scripts: AI plans that run for the player, built on PGInterventions.

## `Library`

Contains the scripts that other scripts load with `require`. Each library's page lists its functions and globals.

* **PGDebug** ([`PGDebug.lua`](/lua/libraries/PGDebug/)): Debug messages and script errors, off in the release build.
* **PGBase** ([`PGBase.lua`](/lua/libraries/PGBase/)): Requires PGDebug. `Sleep`, `BlockOnCommand`, and `PumpEvents` for threads, `TestValid` for object references, `ScriptExit`, `Flush_G`, and number helpers.
* **PGBaseDefinitions** ([`PGBaseDefinitions.lua`](/lua/libraries/PGBaseDefinitions/)): Requires PGBase. `Base_Definitions`, which resets the shared globals and calls the script's `Definitions`, `Evaluator_Clean_Up`, and two unit list functions.
* **PGCommands** ([`PGCommands.lua`](/lua/libraries/PGCommands/)): Requires PGBaseDefinitions. Callbacks for timers, deaths, attacks, and proximity, and functions for abilities, garrisons, and production.
* **PGAICommands** ([`PGAICommands.lua`](/lua/libraries/PGAICommands/)): Requires PGCommands. A `Base_Definitions` for AI plans, and `Set_Contrast_Values`, which tells the AI how effective each unit category is against the others.
* **PGTaskForce** ([`PGTaskForce.lua`](/lua/libraries/PGTaskForce/)): Requires PGAICommands. Functions that assemble, move, land, launch, reinforce, and release the task forces of AI plans.
* **PGEvents** ([`PGEvents.lua`](/lua/libraries/PGEvents/)): Requires PGTaskForce. The default task force event handlers, such as `Default_Unit_Damaged`, and functions that send units to heal or kite.
* **PGStateMachine** ([`PGStateMachine.lua`](/lua/libraries/PGStateMachine/)): Requires PGCommands. The state machine: `Define_State`, `Set_Next_State`, and the `main` that runs the states.
* **PGStoryMode** ([`PGStoryMode.lua`](/lua/libraries/PGStoryMode/)): Requires PGStateMachine, PGSpawnUnits, and PGMoveUnits. `Story_Event_Trigger`, which enters the state that `StoryModeEvents` assigns to a story event.
* **PGMoveUnits** ([`PGMoveUnits.lua`](/lua/libraries/PGMoveUnits/)): Requires PGBaseDefinitions. Formation move, attack, attack-move, and guard orders for a list of units.
* **PGSpawnUnits** ([`PGSpawnUnits.lua`](/lua/libraries/PGSpawnUnits/)): Requires PGBaseDefinitions. `ReinforceList` and `SpawnList`, which bring in a list of units as reinforcements or spawn them.
* **PGInterventions** ([`PGInterventions.lua`](/lua/libraries/PGInterventions/)): Requires PGBaseDefinitions. The start and end of an intervention, a wait for a flag, and the choice of a reward unit.

## `Miscellaneous`

Contains GameScoring, FleetEvents, and other scripts without a folder of their own.

## `Story`

This folder holds all story scripts, and the `.txt` files that define the story logs.

### Lua Scripts

You can use the scripts in this folder for galactic campaigns or tactical missions by setting them in a story plot `.xml` file.
The game calls `Base_Definitions` for these scripts while it loads the galactic campaign or tactical mission. It calls `main` when the campaign or mission starts. Story plot scripts usually rely on PGStoryMode and PGStateMachine rather than implementing their own `main` functions.
Unlike unit scripts, story plot scripts aren't pooled by default. The game discards them when the game mode ends, so it loads them from the file again when it needs them. [Story plot scripts](/lua/script-lifecycle/#32-story-plot-scripts-lua_script-on-a-story-plot) describes the pooling rule and what a save game restores.
The game passes story events to the script by calling its `Story_Event_Trigger(name)` function (implemented in PGStoryMode).

### Dialog Files

The dialog files in this folder are text files that define the story log entries in galactic campaigns. [The Dialog File](/story/dialogs/#the-dialog-file) describes their format, and [StoryDialogCommand](/xml/enums/StoryDialogCommand/) lists the commands with their arguments.
