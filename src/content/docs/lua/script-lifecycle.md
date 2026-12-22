---
title: "Script Lifecycle"
description: "How the game creates, pools, saves, restores, and closes Lua script states, and what that requires of a script."
---

This page describes the lifetime of a Lua script state in the game: what happens to a
script's global variables when the object it belongs to is destroyed, when a tactical battle
starts under a galactic campaign, and when the player saves, loads, or starts a campaign. The
game reuses script states instead of rebuilding them, so a global variable can outlive the
object it was written for. The page uses two terms throughout:

- A value **carries over** when it survives into a later owner or a later game.
- A value is **reset** when the game or the shipped script library clears it.

The behaviour described is that of Forces of Corruption as shipped on Steam (2024 release), and
of its shipped script library under `Data/Scripts/Library`. The counts and library details come
from the vanilla scripts of both games. Statements marked "inferred" follow from the rules on
this page but weren't observed in a running game.

## 1. Lifecycle of One Script State

Every script file attached to a unit, a story plot, an AI player, or an AI plan runs in its own
Lua state. The state lives longer than the object it was created for.

<figure class="diagram">
<!-- Mermaid source, drawn by hand as the SVG below ("--&gt;" is the arrow):
stateDiagram-v2
    direction LR
    [*] --&gt; Fresh : first attach
    Fresh --&gt; Running : main starts
    Running --&gt; Idle : owner destroyed (pooled)
    Idle --&gt; Reused : next attach
    Reused --&gt; Running : main starts
    Running --&gt; Closed : owner destroyed (unpooled)
    Running --&gt; Saved : save
    Saved --&gt; Restored : load
    Restored --&gt; Saved : save
    Restored --&gt; Closed : owner destroyed
    Closed --&gt; [*]
-->
<svg viewBox="0 0 800 300" role="img" aria-labelledby="lc-title">
<title id="lc-title">Script state transitions: Fresh, Running, Idle, Reused, Saved, Restored, Closed</title>
<defs><marker id="lc-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="arrow" d="M0,0 L10,5 L0,10 z"/></marker></defs>
<circle cx="20" cy="150" r="6" style="fill: currentColor"/>
<line class="edge" x1="27" y1="150" x2="110" y2="150" marker-end="url(#lc-arrow)"/>
<text class="label" x="68" y="143" text-anchor="middle">first attach</text>
<rect class="node" x="110" y="130" width="90" height="40" rx="8"/>
<text x="155" y="154" text-anchor="middle">Fresh</text>
<line class="edge" x1="200" y1="150" x2="300" y2="150" marker-end="url(#lc-arrow)"/>
<text class="label" x="250" y="143" text-anchor="middle">main starts</text>
<rect class="node" x="300" y="130" width="100" height="40" rx="8"/>
<text x="350" y="154" text-anchor="middle">Running</text>
<rect class="node" x="300" y="20" width="100" height="40" rx="8"/>
<text x="350" y="44" text-anchor="middle">Reused</text>
<rect class="node" x="520" y="20" width="90" height="40" rx="8"/>
<text x="565" y="44" text-anchor="middle">Idle</text>
<line class="edge" x1="520" y1="40" x2="400" y2="40" marker-end="url(#lc-arrow)"/>
<text class="label" x="460" y="33" text-anchor="middle">next attach</text>
<line class="edge" x1="350" y1="60" x2="350" y2="130" marker-end="url(#lc-arrow)"/>
<text class="label" x="342" y="99" text-anchor="end">main starts</text>
<line class="edge" x1="395" y1="130" x2="530" y2="60" marker-end="url(#lc-arrow)"/>
<text class="label" x="472" y="108" text-anchor="start">owner destroyed (pooled)</text>
<rect class="node" x="660" y="130" width="90" height="40" rx="8"/>
<text x="705" y="154" text-anchor="middle">Closed</text>
<line class="edge" x1="400" y1="150" x2="660" y2="150" marker-end="url(#lc-arrow)"/>
<text class="label" x="530" y="144" text-anchor="middle">owner destroyed (unpooled)</text>
<line class="edge" x1="750" y1="150" x2="772" y2="150" marker-end="url(#lc-arrow)"/>
<circle cx="782" cy="150" r="9" style="fill: none; stroke: currentColor; stroke-width: 1.5"/>
<circle cx="782" cy="150" r="5" style="fill: currentColor"/>
<rect class="node" x="470" y="240" width="90" height="40" rx="8"/>
<text x="515" y="264" text-anchor="middle">Saved</text>
<line class="edge" x1="380" y1="170" x2="480" y2="240" marker-end="url(#lc-arrow)"/>
<text class="label" x="418" y="218" text-anchor="end">save</text>
<rect class="node" x="660" y="240" width="90" height="40" rx="8"/>
<text x="705" y="264" text-anchor="middle">Restored</text>
<line class="edge" x1="560" y1="252" x2="660" y2="252" marker-end="url(#lc-arrow)"/>
<text class="label" x="610" y="246" text-anchor="middle">load</text>
<line class="edge" x1="660" y1="270" x2="560" y2="270" marker-end="url(#lc-arrow)"/>
<text class="label" x="610" y="288" text-anchor="middle">save</text>
<line class="edge" x1="705" y1="240" x2="705" y2="170" marker-end="url(#lc-arrow)"/>
<text class="label" x="698" y="209" text-anchor="end">owner destroyed</text>
</svg>
</figure>

| Transition | Behaviour |
|---|---|
| First attach, Fresh | The game executes the file, calls `Base_Definitions`, and starts `main` |
| Running to Idle | The owner is destroyed and the script is pooled: `Flush_G` removes tables and engine object references, the game calls `Base_Definitions` again, and plain values remain |
| Idle to Reused | The next object with the same script file takes the idle state. The game doesn't execute the file or call `Base_Definitions`, and starts `main` |
| Running to Closed | The owner is destroyed and the file set `ScriptPoolCount = 0`: the game closes the state and retains nothing |
| Running to Saved | The game writes the whole state, code included |
| Saved to Restored | The game creates a bare state and merges the saved state in. It doesn't execute the file, call `Base_Definitions`, or restart `main`. The script resumes inside the yield it was saved in |
| Restored to Closed | A restored state is never pooled. The owner's destruction closes it |

Pooling is the default. The first time a script file is needed, the game loads it. If the file
sets `ScriptPoolCount`, the game loads that many states at once, even if it doesn't need them
all. The count isn't a limit: when every state is in use, the game loads another one. The game
reads `ScriptPoolCount` after the file and everything it requires have run. The game closes a
script when its owner is destroyed only if the script's file (or a library it requires) sets
`ScriptPoolCount = 0`. The shipped story-mode library does so, which makes story plot scripts
unpooled by default. A state restored from a save game doesn't enter the pool either: when its
owner is destroyed, the game closes it, and the next owner receives a fresh state.

### 1.1 Retained on Release to the Pool

- Every global whose value is a number, string, boolean, or function.
- The values stored in `ThreadValue` and the events queued in `GetEvent`, unless a script calls
  their `Reset()`.
- The loaded module list: reuse doesn't re-execute a `require`.

### 1.2 Removed on Release to the Pool

- Every global whose value is a table. The library's `Flush_G` retains only `_LOADED`,
  `coroutine`, `string`, `table`, `security`, `LuaWrapperMetaTable`, and `_G`.
- Every global that holds an engine object: units, types, players, planets, plots, task
  forces, targets. `Flush_G` deletes every global userdata whose `Is_Pool_Safe()` returns
  false, and keeps engine commands and `Script`. The reference is deleted from the state. The
  object might no longer exist.
- All running threads, including `main`. The next owner starts `main` again.

A script that defines no `Flush_G` isn't an error: the game skips the call without notice, and
the state keeps all its globals.

### 1.3 Consequence

:::caution
The shipped library's `Common_Base_Definitions` sets the globals it knows about to `nil`, and
calls `ThreadValue.Reset()` and `GetEvent.Reset()`. Script-specific globals aren't on that
list. A number, string, or boolean assigned during one owner's lifetime is still assigned when
the next object with the same script file takes the state, which might be a different unit type
or a later battle. The library's `Base_Definitions` calls the script's `Definitions()` at that
moment. So a `Definitions` that assigns its initial values unconditionally restores a defined
starting state for every owner. A value assigned at the file's top level, outside any function,
is assigned once, when the game creates the state, and never again.
:::

## 2. Game-Level Transitions

Three stores outlive any single script: the states in use, the idle pool, and the
`GlobalValue` store. The save game is a fourth, on disk.

<figure class="diagram">
<!-- Mermaid source, drawn by hand as the SVG below ("--&gt;" is the arrow):
flowchart LR
    Menu[Main menu]
    Skirm[Skirmish, multiplayer,<br/>replay]
    Gal[Galactic campaign]
    Bat[Tactical battle<br/>space or land]
    End((game<br/>ends))
    Save[(Save game)]
    Menu -- 1 --&gt; Gal
    Menu -- 2 --&gt; Skirm
    Gal -- 3 --&gt; Bat
    Bat -- 4 --&gt; Gal
    Gal -- 5 --&gt; End
    End -- 6 --&gt; Menu
    End -- 7 --&gt; Gal
    Gal -- 8 --&gt; Save
    Save -- 9 --&gt; Gal
-->
<svg viewBox="0 0 700 320" role="img" aria-labelledby="gt-title">
<title id="gt-title">Game-level transitions between main menu, galactic campaign, tactical battle, skirmish, game end and save game, numbered 1 to 9</title>
<defs><marker id="gt-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="arrow" d="M0,0 L10,5 L0,10 z"/></marker></defs>
<rect class="node" x="20" y="140" width="110" height="40" rx="8"/>
<text x="75" y="164" text-anchor="middle">Main menu</text>
<rect class="node" x="180" y="20" width="170" height="50" rx="8"/>
<text x="265" y="41" text-anchor="middle">Skirmish, multiplayer,</text>
<text x="265" y="58" text-anchor="middle">replay</text>
<rect class="node" x="240" y="140" width="160" height="40" rx="8"/>
<text x="320" y="164" text-anchor="middle">Galactic campaign</text>
<rect class="node" x="510" y="20" width="140" height="50" rx="8"/>
<text x="580" y="41" text-anchor="middle">Tactical battle</text>
<text x="580" y="58" text-anchor="middle">space or land</text>
<circle class="node" cx="320" cy="272" r="32"/>
<text x="320" y="268" text-anchor="middle">game</text>
<text x="320" y="283" text-anchor="middle">ends</text>
<path class="node" d="M530,145 a50,8 0 0,0 100,0 a50,8 0 0,0 -100,0 M530,145 v50 a50,8 0 0,0 100,0 v-50"/>
<text x="580" y="180" text-anchor="middle">Save game</text>
<line class="edge" x1="130" y1="160" x2="240" y2="160" marker-end="url(#gt-arrow)"/>
<text class="step" x="185" y="153" text-anchor="middle">1</text>
<line class="edge" x1="100" y1="140" x2="200" y2="70" marker-end="url(#gt-arrow)"/>
<text class="step" x="142" y="102" text-anchor="end">2</text>
<line class="edge" x1="360" y1="140" x2="510" y2="50" marker-end="url(#gt-arrow)"/>
<text class="step" x="420" y="96" text-anchor="end">3</text>
<line class="edge" x1="530" y1="70" x2="390" y2="140" marker-end="url(#gt-arrow)"/>
<text class="step" x="474" y="116" text-anchor="start">4</text>
<line class="edge" x1="305" y1="180" x2="305" y2="243" marker-end="url(#gt-arrow)"/>
<text class="step" x="298" y="216" text-anchor="end">5</text>
<line class="edge" x1="288" y1="272" x2="75" y2="180" marker-end="url(#gt-arrow)"/>
<text class="step" x="184" y="243" text-anchor="start">6</text>
<line class="edge" x1="335" y1="243" x2="335" y2="180" marker-end="url(#gt-arrow)"/>
<text class="step" x="342" y="216" text-anchor="start">7</text>
<line class="edge" x1="400" y1="152" x2="530" y2="152" marker-end="url(#gt-arrow)"/>
<text class="step" x="465" y="146" text-anchor="middle">8</text>
<line class="edge" x1="530" y1="172" x2="400" y2="172" marker-end="url(#gt-arrow)"/>
<text class="step" x="465" y="188" text-anchor="middle">9</text>
</svg>
</figure>

| # | Transition | Scripts in use | Idle pool | GlobalValue |
|---|---|---|---|---|
| - | Game launch | None. The game executes the AI plan definition files once and releases their states | Pre-filled with those plan states | Empty |
| 1 | Start a campaign from the menu | New: fresh, or reused from the pool when the file has an idle state | Retained | Empty (cleared when the previous game ended) |
| 2 | Start a skirmish, multiplayer, or replay game | New | Freed | Unchanged |
| 3 | A battle starts under the campaign | Galactic scripts retain their state, but the game doesn't service them until the battle ends. A unit in the battle is a new object with its own fresh or reused state, linked to its galactic unit by id only | Retained | Retained, by design |
| 4 | The battle ends | Battle objects destroyed: their states become idle | Grows | Retained |
| 5 | The game ends: quit, victory, defeat, or a story-driven campaign switch | All owners destroyed: pooled states become idle, and the game closes the rest | Retained | Cleared |
| 6 | Return to the menu | None | Retained | Empty |
| 7 | Story-driven campaign switch (`LOAD_CAMPAIGN` reward) | A start as in 1 follows the ended game | Retained | Empty |
| 8 | Save a game | The game writes each script's whole state: globals, functions, tables, suspended threads, queued events | The game closes the idle states of every saved script file | Written. A function value stored in it can't be saved |
| 9 | Load a save game | The previous game ends. The game restores every saved script as it was | Freed | Replaced by the saved store |

The idle pool survives every transition a single-player campaign can perform: a battle, the end
of the game, a new campaign from the menu, and a story-driven campaign switch. Only loading a
save game or starting a skirmish, multiplayer, or replay game empties it. `GlobalValue` behaves
the other way round: it's retained through battles by design, cleared whenever the game ends,
and replaced on load.

The game calls no Lua function when it loads a save game, and no story event signals the load.
A restored script continues inside the `Sleep` or `coroutine.yield` it was saved in, on its
owner's next service tick. The game opens the script file on disk only to confirm that it
exists. The restored state carries its own copy of the code. So an edited file doesn't affect an
existing save, and a function added to the file after the save doesn't exist in the restored
state.

## 3. Script Categories

### 3.1 Unit and Structure Scripts (`Lua_Script` on a Game Object Type)

- **Pooled:** yes by default. Most shipped unit scripts are pooled.
- **Host-assigned globals:** `Object`, on a fresh or reused attach. On a load, the game restores
  it from the save.
- **Service:** once every `ServiceRate` seconds of game time, gated on
  `LastService`. It isn't serviced at all while the galactic game is paused or a battle runs under it. The
  game reads `LastService` and `ServiceRate` from the script, and services it only when the
  current game time minus `LastService` exceeds `ServiceRate`. On the first service, the game
  replaces a `nil` `LastService`. The game never services a script whose `ServiceRate` is nil or
  not a number: its `main` never runs. The shipped state-machine library sets it to 0.2 before
  `Definitions` runs.

:::caution
`LastService` is a plain number and carries over. The library clears it in
`Common_Base_Definitions`. A script that bypasses that call can inherit a stale value and go
without service for a long time after reuse (inferred from the service rule, not observed in a
running game).
:::

### 3.2 Story Plot Scripts (`Lua_Script` on a Story Plot)

- **Pooled:** not by default. The pooling rule is the same as for any script. The story-mode
  library sets `ScriptPoolCount = 0` at its top level, and every shipped plot requires it, so
  the game closes a plot script when its plot is removed. A plot that doesn't require the
  library, or sets the count itself after the require, is pooled like a unit script. The default
  suits plots: a plot normally exists once per campaign and gains nothing from reuse.
- **Host calls:** `Story_Event_Trigger(name)` by name, once per matching event.
- **On load:** the game rebuilds the plot list, discards each fresh state, and replaces it with
  the saved one.
- **Carries over:** nothing between plots or campaigns.

### 3.3 AI Free-Store Scripts (One per AI Player)

- **Pooled:** yes by default.
- **Host-assigned globals:** `FreeStore`, `PlayerObject`, and the service timers (`LastService`
  among them), on every attach, load included.
- **Host calls:** `Base_Definitions`, `main`, `On_Unit_Added`.
- **Carries over:** plain-value globals as in any pooled state. `LastService` is unaffected
  because the host assigns it.

### 3.4 AI Plan Scripts (One per Attached Plan)

- **Pooled:** yes by default.
- **Host-assigned globals:** `Target`, `AITarget`, `Budget`, `PlayerObject`, and one global per
  task force, all assigned after `Base_Definitions`.
- **Carries over:** plain-value globals between plan instances of the same file. `GetEvent`
  holds the task-force events, so a queue that isn't reset delivers a previous plan's events.

### 3.5 Evaluator Scripts (`Data/Scripts/Evaluators`)

- **Lifetime:** one state per file for the whole session, loaded at launch.
- **Host calls:** `Evaluate` per request, with `PlayerObject` and `Target` assigned.
  `Evaluator_Clean_Up` is optional.
- **Carries over:** every global, between evaluations and between games, by design.

### 3.6 Game Scoring Script (`Game_Scoring_Script_Name` in GameConstants)

- **Lifetime:** one state, re-attached at every player-list reset.
- **Pooled:** yes, unless the file opts out, so a reset can return the same state with its
  values intact.

<!-- vale AET.Headings = NO -->
## 4. The `GlobalValue` Store
<!-- vale AET.Headings = YES -->

### 4.1 Semantics

- One store for the whole game session, shared by every script of every category.
- `GlobalValue.Set(name, value)` stores a copy. It accepts numbers, strings, and booleans,
  deep-copies a table, and rejects an engine object (unit, player, planet, the script itself)
  with an error.
- `GlobalValue.Get(name)` returns a fresh copy, or `nil` when the key is absent. Two scripts
  never share a table through it.
- The store accepts a function value at run time, but can't save it.

### 4.2 Lifetime

- Empty at launch and after every game end.
- Retained through every battle under a campaign. The shipped AI scripts count attacks in it
  for this reason.
- Written into a save game, and replaced when the game loads one.
- Cleared by a story-driven campaign switch, because the running game ends before the next one
  starts.

## 5. Script Setup

A unit or structure script follows the shipped pattern: `require("PGStateMachine")`, a
`Definitions()` that registers states, sets the service rate, and assigns the script's globals,
and a `main` that the library provides. The library's `Base_Definitions` calls
`Common_Base_Definitions()`, rebuilds the state-machine tables, and then calls the script's
`Definitions()`. The game calls `Base_Definitions` on the first load of a state, and again every
time it releases a state to the pool. So `Definitions` is the one function that runs for every
owner.

When `Base_Definitions` runs, the host-assigned globals (`Object`, `PlayerObject`, `Target`,
`AITarget`, `Budget`, `FreeStore`) aren't set yet. The game assigns them afterward, so
`Definitions()` can't use them. A script without `Base_Definitions` isn't an error: the game
skips the call without notice.

### 5.1 Required Practice

- Assign every initial value in `Definitions()`, unconditionally. It runs for the first owner
  and again at every release, so each owner starts from the same values.
- Keep per-owner data in tables created in `Definitions()`. Those tables are rebuilt for every
  owner.
- Give the state machine a setup state that handles `OnEnter` only, acquires what the script
  needs, and transitions to the first operational state. It runs for every fresh or reused
  owner because the game restarts `main` for each.
- Begin the setup state with a game-mode check, and call `ScriptExit()` when the mode isn't the
  intended one. The same script file is attached to the unit in galactic, space, and land mode
  alike. The shipped hero scripts exit this way before any mode-specific call.
- Acquire engine objects (units, players, planets, plots) in a state's `OnEnter`, and validate
  them with `TestValid()` before use.
- Keep the data a resumed script needs in globals, and write each state so that resuming in
  the middle of a `Sleep` has no side effects.
- Use `GlobalValue` for values that cross scripts or battles. Prefix keys with the mod's name,
  and store plain values or small tables.
- Verify behaviour in a second battle as well as the first, and after saving in the middle of a
  state and loading that save.
- Monitor the script log during tests. The game removes a thread that raises a Lua error, and
  the rest of the script continues. The game logs an argument error in an engine function
  (wrong parameter count or type, a function used in the wrong game mode, `Prevent_AI_Usage` on
  an owner whose AI isn't active) and ends the whole script at the end of that service tick,
  like `ScriptExit()`. A pooled script returns to the pool, and the unit runs on without a
  script.

### 5.2 Practices to Avoid

- Don't use `nil` as a first-run marker for a number, string, boolean, or function global.
  Assign it in `Definitions()`.
- Don't assign a script global at the file's top level. That statement runs once, when the
  game creates the state, and never for a later owner.
- Don't retain engine objects in globals beyond the state that acquired them. They're removed
  at release, and invalid once the object is gone.
- Don't define `Base_Definitions` in a script that requires the library. It replaces the
  library's version, which is what calls `Common_Base_Definitions()` (the `LastService`,
  `ThreadValue`, and `GetEvent` resets) and the script's `Definitions()`. If you can't avoid
  it, call both.
- Don't set `ScriptPoolCount = 0` on a common unit script as a workaround for reset problems.
  It costs a file parse per attach. Correct `Definitions()` instead.
- Don't use upvalues in any script that can be in a save game. The game saves a function that
  captures a local declared outside it as its code plus the number of captured variables, and
  restores it with undefined bindings. So its next use of such a variable after a load crashes
  the game or corrupts memory. Functions that use only globals, their parameters, and their
  own locals are safe. Independently of that, an edit to a script file doesn't reach an
  existing save, which carries its own copy of the code. So a loaded game can run the saved
  version of a script next to the new version in states created later.
- Don't wait for a load event or restart `main` logic manually. No such event exists, and a
  restored script continues where it was.
- Don't expect a galactic unit's script to run during a battle or a galactic pause, and don't
  measure time by wall clock.
- Don't store functions or engine objects in `GlobalValue`.
- Don't place machine-local values in globals. In multiplayer, every pooled state is part of
  the synchronisation check.

### 5.3 Reference Skeleton

:::tip[Reference Skeleton]
```lua
require("PGStateMachine")

-- No assignments at file level: the file is executed once per state, not once per owner.

function Definitions()
    DebugMessage("%s -- In Definitions", tostring(Script))
    ServiceRate = 1.0           -- the library assigned 0.2 immediately before this call
    Define_State("State_Init", State_Init)
    Define_State("State_Patrol", State_Patrol)

    kills_this_life = 0         -- every global the script reads, assigned here on every call
    patrol_index = 1
    escorts = {}                -- per-owner table, rebuilt for each owner
    my_player = nil             -- engine objects: declared here, acquired once in State_Init
    station = nil
end

-- State_Init is the setup state: OnEnter only, then a transition. It runs for every
-- owner because main is restarted per owner. It does not run after a load, and need not:
-- the objects it acquired are restored from the save.
function State_Init(message)
    if message == OnEnter then
        if Get_Game_Mode() ~= "Space" then   -- "Galactic", "Space" or "Land"
            ScriptExit()                     -- not the intended mode: terminate the script
        end

        -- Acquired once per owner. Both are nil again when the next owner receives this
        -- state: Flush_G removed the objects, Definitions assigned nil to the names.
        my_player = Object.Get_Owner()
        station = Find_First_Object("Empire_Star_Base_2")

        Set_Next_State("State_Patrol")
    end
end

function State_Patrol(message)
    if message == OnUpdate then
        -- A reference acquired once is not valid indefinitely: the station can be destroyed.
        if not TestValid(station) then
            station = Find_First_Object("Empire_Star_Base_2")
            if not TestValid(station) then
                return                       -- no station exists; nothing to do this tick
            end
        end
        -- operate on station and my_player
    end
end
```
:::
