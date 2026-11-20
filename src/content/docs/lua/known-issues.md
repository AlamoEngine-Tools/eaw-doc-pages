---
title: "Known issues and quirks"
description: "Engine behaviour of the Lua runtime that works against a script author, with what to do instead."
comments: true
---

## Upvalues

:::danger[Upvalues crash the game on load]
A function that uses a local variable declared outside it (an upvalue) loses that binding when the game loads a save. The save stores the function's code and the number of upvalues, not their values, and the game restores the function with undefined upvalue slots. After a load, the next use of such a variable reads or writes through an invalid pointer, which crashes the game or corrupts memory without warning. Functions that use only globals, their parameters, and their own locals are unaffected. Treat any upvalue in a script that the game can save as a defect.

An example of an upvalue:

```lua
local a = 10
function wait()
  Sleep(a)
end
```
:::

---

## `Prevent_AI_Usage` caveat

:::danger[Script ends on factions without an active AI]
Calling `Prevent_AI_Usage` on a unit whose owner has no active AI in the current game mode is an argument error. The engine writes an argument error in an engine function (wrong parameter count or type, a function used in the wrong game mode, or this case) to the AI log. It then ends the whole script at the end of that service tick, the same as calling `ScriptExit()`. A pooled script goes back to the pool, and the unit keeps running without a script. The game process doesn't crash. If the owner has no AI player at all, the call only writes a warning and returns nil. So SpawnList, which calls `Prevent_AI_Usage` on every spawned unit, can end the script of the calling unit in this situation.

This differs from a Lua runtime error (a thrown error inside a thread), which removes only that thread. The script's other threads keep running.
:::

## `Resume_Hyperspace_In` problems

:::danger[Only usable while the fleet is held in hyperspace]
`Resume_Hyperspace_In` exists. It releases an attacking fleet that `LINK_TACTICAL` reward parameter 9 set to `2` holds in hyperspace, and it acts only in space battles. Older documentation states (unverified) that you can effectively use it only for the duration of the intro cinematic, because fighter icons appear on the map and the fleet spawns if the player uses cinematic mode.
:::
