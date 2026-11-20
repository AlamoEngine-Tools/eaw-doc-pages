---
title: "Script Categories"
description: "The Forces of Corruption script folders, what each kind of script is for, and the dialog file syntax."
---

Every script should define a function `Base_Definitions`, either directly or in one of its required scripts. The game calls it when it creates a script state, and again each time it releases a pooled state, before it sets the host globals. The [Lua script lifecycle](/lua/script-lifecycle/#5-script-setup) page describes the exact timing and what a save game restores instead.

## `AI`
Contains all galactic AI plans, and the subfolders `LandMode` and `SpaceMode` with the plans for those game modes.
At startup, the game enumerates `*.lua` in its own `Data\Scripts\AI`, `AI\SpaceMode`, `AI\LandMode`, `AI\StoryArc`, and `Data\Scripts\Interventions` directories relative to the game directory, and then in the registered MegaFiles. That enumeration doesn't search a mod folder, so the game doesn't load loose plan files in a mod directory at startup. Plan files packed into a MegaFile that the mod registers are expected to be enumerated (from the archive search, not tested). Scripts referenced by name later still resolve through the normal mod-aware script path.
The game recognizes scripts in this folder at startup only if they're in the main game directory (not in a mod folder), or if a loaded `.meg` file contains a script of the same name. In the latter case, the script from this folder overrides the one in the `.meg` file.

## `Evaluators`
Perceptions can invoke the scripts in this folder to run Lua commands that compute something. These scripts contain a function `Evaluate`, which the game calls when a perception invokes the script. The game passes its return value back to the perception.
They also contain a function `Clean_Up` to reset variables that hold pointers. The game calls `Evaluator_Clean_Up`, which PGBaseDefinitions implements and which calls `Clean_Up`.

## `FreeStore`
The scripts in this folder handle the AI free store: they control the units that no active AI plan needs.

## `GameObject`
Contains the unit scripts, which the `Lua_Script` tag attaches to units. Each unit receives its own script state. States are pooled by default: when the unit dies, the game cleans the state with `Flush_G` and `Base_Definitions` and hands it to the next unit with the same script. So a number, string, boolean, or function global that `Base_Definitions` doesn't reset carries over. [Lifecycle of one script state](/lua/script-lifecycle/#1-lifecycle-of-one-script-state) describes pooling, `ScriptPoolCount`, and what `Flush_G` keeps.
The game calls the `main` function when it spawns the unit. Instead of defining their own, unit scripts usually require PGStateMachine, which implements the `main` function and offers state machine functionality.
Unit and structure scripts must set the variable `ServiceRate` to a number in the setup phase. If it's nil or not a number, the game never services the script at all, and its `main` never runs. The shipped PGStateMachine library sets it to 0.2 before `Definitions` runs.

## `Interventions`
This folder defines the base game intervention scripts. They're AI plans for the player that use some specific logic.

## `Library`
This folder contains library scripts that don't have a specific purpose on their own, but provide common base functionality for other scripts.

Each library has its own page under Libraries, generated from the language server's Lua stubs,
with every function, its parameters, and its globals. The one-line summaries that this page used
to repeat now live in those stubs.

* **PGDebug** ([`PGDebug.lua`](/lua/libraries/PGDebug/)): Contains debugging commands that are off in the release build.
* **PGBase** ([`PGBase.lua`](/lua/libraries/PGBase/)): Requires PGDebug. Defines some basic functionality.
* **PGBaseDefinitions** ([`PGBaseDefinitions.lua`](/lua/libraries/PGBaseDefinitions/)): Requires PGBase. Mainly defines or resets commonly used variables, and defines some additional functions.
* **PGCommands** ([`PGCommands.lua`](/lua/libraries/PGCommands/)): Requires PGBaseDefinitions. Contains functions to set callbacks for certain events, and some advanced unit and taskforce functionality.
* **PGAICommands** ([`PGAICommands.lua`](/lua/libraries/PGAICommands/)): Requires PGCommands. Overrides `Base_Definitions` and sets values used in AI scripts. Also defines unit category contrast values for the AI.
* **PGTaskForce** ([`PGTaskForce.lua`](/lua/libraries/PGTaskForce/)): Requires PGAICommands. Defines taskforce functions for AI scripts.
* **PGEvents** ([`PGEvents.lua`](/lua/libraries/PGEvents/)): Requires PGTaskForce. Defines default event handlers for taskforces, and some helper functions.
* **PGStateMachine** ([`PGStateMachine.lua`](/lua/libraries/PGStateMachine/)): Requires PGCommands. Implements a state machine.
* **PGStoryMode** ([`PGStoryMode.lua`](/lua/libraries/PGStoryMode/)): Requires PGStateMachine. Uses the state machine to handle story events.
* **PGMoveUnits** ([`PGMoveUnits.lua`](/lua/libraries/PGMoveUnits/)): Requires PGBaseDefinitions. Defines functions to use movement commands for unit lists.
* **PGSpawnUnits** ([`PGSpawnUnits.lua`](/lua/libraries/PGSpawnUnits/)): Requires PGBaseDefinitions. Defines functions to reinforce and to spawn a list of units.
* **PGInterventions** ([`PGInterventions.lua`](/lua/libraries/PGInterventions/)): Requires PGBaseDefinitions. Basic setup and helper functions for interventions.

## `Miscellaneous`
GameScoring, FleetEvents, and other scripts without a folder of their own.

## `Story`
This folder holds all story scripts, and the `.txt` files that define the story logs.

### Lua Scripts
You can use the scripts in here for galactic campaigns or tactical missions by setting them in a story plot `.xml` file.
The game calls `Base_Definitions` for these scripts while it loads the galactic campaign or tactical mission. It calls `main` when the respective game starts. Story plot scripts usually rely on PGStoryMode and PGStateMachine rather than implementing their own `main` functions.
Unlike unit scripts, story plot scripts aren't pooled by default. The game discards them when the game mode ends, so it loads them from the file again when it needs them. [Story plot scripts](/lua/script-lifecycle/#32-story-plot-scripts-lua_script-on-a-story-plot) describes the pooling rule and what a save game restores.
The game passes story events to the script by calling its `Story_Event_Trigger(name)` function (implemented in PGStoryMode).

### Dialog Files
The dialog files in this folder are text files with a specific syntax that define the story log entries in galactic campaigns. The first entry starts with `[CHAPTER 0]`, and comments start with `#`.

| Command | Arguments | Description |
|---|---|---|
| `TITLE` | Text file string | The title shown directly over the main text body, not the one shown in the list of log entries. |
| `MOVIE` | `Movies.xml` entry | |
| `WAIT` | Number (or `SPEECH`?) | |
| `SFX` | SFX event XML name | Play SFX. |
| `TEXTCOLOR` | Four numbers 0-255 | Set the text color of any text entries after this command, in RGBA color format. |
| `TEXT` | Text file string | Display a text file entry. |
| `NEWLINE` | Number | Add the given number of empty lines. |
| `EXTRA_TEXT` | - | |
| `DIALOG` | `SpeechEvent` XML name | |
| `MOVIE_ONCE` | ? | |
| `MUSIC` | ? | |
| `ANIM` | ? | |
| `CLEARTEXT` | ? | |
| `IMAGE` | ? | |
| `CLEARIMAGE` | ? | |
| `PAUSE` | ? | |
| `LOADCINEMATIC` | ? | |
| `HIDECINEMATIC` | ? | |
| `STOPMOVIE` | ? | |
| `WAIT_SPEECH` | ? | |
