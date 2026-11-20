---
title: "Lua tips"
description: "Practical notes on Lua scripting: error handling, cameras, AI scripting, testing, and spawning units."
---

The [known issues](/lua/known-issues/) page is the reference for engine bugs. The following entries summarise them.

:::caution[Upvalues]
A function that uses a local variable declared outside it (an upvalue) loses that binding when the game loads a save. The save stores the function's code and the number of upvalues, not their values, and the game restores the function with undefined upvalue slots. After a load, the next use of such a variable reads or writes through an invalid pointer, which crashes the game or corrupts memory without warning. Functions that use only globals, their parameters, and their own locals are unaffected. Treat any upvalue in a script that the game can save as a defect.
:::

---

**`Prevent_AI_Usage` caveat:** Ends the whole script (the game doesn't crash) when the unit's owner has no active AI in the current mode. This also affects SpawnList in that situation. See [`Prevent_AI_Usage` caveat](/lua/known-issues/#prevent_ai_usage-caveat).

---

**`Resume_Hyperspace_In`:** The function exists. It releases an attacking fleet that `LINK_TACTICAL` reward parameter 9 set to `2` holds in hyperspace, and it acts only in space battles. See [`Resume_Hyperspace_In` problems](/lua/known-issues/#resume_hyperspace_in-problems).

---

## Tips and tricks

---

**AI activation in tactical battles:**
In tactical battles, the engine activates the AI only for players that have units on the map at the start of the battle. To activate the AI for a faction that has no units at the beginning, use the `Enable_As_Actor` command. This is the way to give a faction an AI presence in a battle.

:::note[Unverified]
The claim that the AI activates only for factions with units at battle start isn't confirmed, and neither is the reason (performance).
:::

---

**Error handling:**
There are two kinds of script errors. A Lua runtime error (a thrown error inside a thread, for example calling a nil value or using the `error` function) removes only the thread it occurred in. The engine writes the error text and the call stack to the AI log, and keeps running the other threads of the same script. You can catch such errors with `pcall`.

An argument error in an engine function (wrong parameter count or type, a function used in the wrong game mode, or `Prevent_AI_Usage` on an owner whose AI isn't active in the current mode) is different. The engine writes it to the AI log and then ends the whole script at the end of that service tick, the same as calling `ScriptExit()`. A pooled script goes back to the pool, and the unit keeps running without a script. The game process doesn't crash.

Engine functions never throw C++ exceptions into Lua. Lua errors are the only error mechanism. The `error` and `pcall` functions are standard Lua. The engine adds no line number to `error()` messages.

---

**Set/Transition Cinematic Camera/Target Key:**
These four commands make almost any camera shot possible. For all four, the first parameter is a game object whose position serves as a reference point for the camera setting. For the transition functions, the second parameter is the time they take to perform the transition to the new position. The remaining seven parameters, in this order, do the following:

- Three parameters are coordinates that determine the offset from the reference position. By default, they're normal Cartesian x, y, z coordinates (same orientation as in the Map Editor).
- The next parameter takes the value 0 or 1. When it's 1, the game reads the three coordinate parameters as spherical coordinates, with the first one the distance and the last one the angle in the x-y plane.
- The next parameter takes 0 or a game object. If you give a game object, the camera or target position attaches to it and follows its movements (for example, to make the camera follow a moving ship).
- The second-to-last parameter takes 0 or 1. If it's 1, the function evaluates the given coordinate offset in the attached object's coordinate system instead of the map's coordinate system. This works only if the previous parameter attaches the function to a game object.

The last parameter only matters together with an attached object: when it's 1, the key uses the centre of the object's world bounds instead of its position. It doesn't play an animation.

---

**`TestValid`:** Use this function to check whether a game object is still valid, that is, alive. You always need it before you use a game object variable for anything else, because otherwise the script crashes if the unit died. A nil check isn't equivalent to it and can't replace it. An invalid game object variable can persist for a while before it gets deleted.

---

### AI scripting
**Upgrade selection:**
The vanilla PurchaseLandUpgradesGeneric script contains entries such as `"E_Secure_Area_Upgrade = 0,10"`. Even though the AI can choose only one upgrade, it has a higher chance of choosing an upgrade from a list with a higher number.
According to Locutus, the AI researches everything weighted 10 almost as soon as it's available, everything weighted 5 soon after, and everything weighted 1 sporadically.

---

### Testing
**Reloading scripts:** A change to a Lua script usually doesn't require a restart of the game. The game loads story plot scripts only at the start of a battle or galactic campaign, so returning to the main menu is always enough to reload them (this also applies to XML story files). Other scripts, such as library scripts, are harder to reload, but in general you can reload them as well, except for evaluator scripts.

:::note[Unverified]
Sometimes, it helps to make the changes and tell the game to reload the script before you return to the main menu and restart the scenario.
:::

The rules behind this, described in full under [Game-level transitions](/lua/script-lifecycle/#2-game-level-transitions):

- Story plot scripts aren't pooled by default, so every campaign or mission start loads them from the file again.
- A pooled state never loads its file a second time, and returning to the main menu doesn't empty the pool. So an idle state from an earlier game still runs the code it was loaded with. Loading a save game or starting a skirmish, multiplayer, or replay game empties the pool.
- When the game reloads a changed script, it discards the idle states of that script at once. A state that's in use keeps its old code until the object it's attached to is gone.
- A save game contains the scripts' code, so changes to the file don't reach a game loaded from an existing save. Test script changes on a fresh start, not on an old save.

---

### Spawning units

---

**Collision:** You can spawn units with both `Spawn_Unit` and `Create_Generic_Object`. The former respects collision: if an object is already at the given position, it spawns the unit as close to the position as collision allows. The latter always spawns the object precisely at the given location.

---

**SpawnList:** PGSpawnUnits defines this function, which spawns entire unit lists at once. It calls `Prevent_AI_Usage` on every spawned unit (`Prevent_AI_Usage(true)` when `allow_ai_usage` is false, `Prevent_AI_Usage(false)` otherwise). This can cause problems when you spawn units for a faction with no AI (see [`Prevent_AI_Usage` caveat](/lua/known-issues/#prevent_ai_usage-caveat)).

---

**Hyperspacing in:** To spawn a unit from hyperspace at a pre-placed marker with a script, you usually use this set of commands:
```lua
unit = Spawn_Unit(object_type, marker_object, player)[1]
unit.Teleport_And_Face(marker_object)
unit.Cinematic_Hyperspace_In(delay)
```
`Teleport_And_Face` makes sure the unit faces the same direction as the marker. The `[1]` is required because `Spawn_Unit` returns a table with the spawned game object in the first position. `Spawn_Unit` takes the position second and the player third. The engine has no `Hyperspace_In` method on game objects. The method is `Cinematic_Hyperspace_In`. The `delay` is a number of frames, not seconds.

---

**Delayed hyperspace exit for tactical missions:** In tactical missions, you sometimes want to delay the arrival of the attacking fleet. Older documentation states that you can do this by setting `Reward_Param9` of the corresponding `LINK_TACTICAL` to `2`, which would prevent the attackers from arriving until a script calls `Resume_Hyperspace_In()` from Lua.

This is how it works: with `Reward_Param9` set to `2`, the attacking fleet's units stay hidden and the arrival cinematic doesn't start until a script calls `Resume_Hyperspace_In()`. The function acts only in space battles.

---
