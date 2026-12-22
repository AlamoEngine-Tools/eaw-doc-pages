---
title: "Lua Tips"
description: "Lua scripting in Empire at War: script errors, the cinematic camera, AI upgrades, reloading a changed script, and spawning units."
---

[Known issues](/lua/known-issues/) covers three engine problems:
[upvalues](/lua/known-issues/#upvalues) after loading a save,
[`Prevent_AI_Usage`](/lua/known-issues/#prevent_ai_usage-caveat) on a faction without an active AI, and
[`Resume_Hyperspace_In`](/lua/known-issues/#resume_hyperspace_in-problems).

## Tips and Tricks

---

**AI activation in tactical battles:**
In tactical battles, the engine activates the AI only for players that have units on the map at the start of the battle. To activate the AI of a faction that has none, call `Enable_As_Actor` on its player.

:::note[Unverified]
It isn't confirmed that the AI activates only for players with units on the map at the start.
:::

---

**Error handling:**
There are two kinds of script errors. A Lua runtime error (a thrown error inside a thread, for example calling a nil value or using the `error` function) removes only the thread it occurred in. The engine writes the error text and the call stack to the AI log, and keeps running the other threads of the same script. You can catch such errors with `pcall`.

An argument error in an engine function (wrong parameter count or type, a function used in the wrong game mode, or `Prevent_AI_Usage` on an owner whose AI isn't active in the current mode) is different. The engine writes it to the AI log and then ends the whole script at the end of that service tick, the same as calling `ScriptExit()`. A pooled script goes back to the pool, and the unit keeps running without a script. The game process doesn't crash.

Engine functions never throw C++ exceptions into Lua. Lua errors are the only error mechanism. The `error` and `pcall` functions are standard Lua. The engine adds no line number to `error()` messages.

---

**Cinematic camera keys:**
`Set_Cinematic_Camera_Key` places the camera, and `Set_Cinematic_Target_Key` the point it looks at. `Transition_Cinematic_Camera_Key` and `Transition_Cinematic_Target_Key` move them there over time. For all four, the first parameter is a game object whose position is the reference point. For the two transition functions, the second parameter is the time of the transition. The remaining seven parameters are, in this order:

- Three parameters are coordinates that determine the offset from the reference position. By default, they're normal Cartesian x, y, z coordinates (same orientation as in the Map Editor).
- The next parameter takes the value 0 or 1. When it's 1, the game reads the three coordinate parameters as spherical coordinates, with the first one the distance and the last one the angle in the x-y plane.
- The next parameter takes 0 or a game object. If you give a game object, the camera or target position attaches to it and follows its movements (for example, to make the camera follow a moving ship).
- The second-to-last parameter takes 0 or 1. If it's 1, the function evaluates the given coordinate offset in the attached object's coordinate system instead of the map's coordinate system. This works only if the previous parameter attaches the function to a game object.

The last parameter only matters together with an attached object: when it's 1, the key uses the centre of the object's world bounds instead of its position. The parameter doesn't play an animation.

---

**`TestValid`:** Returns whether a game object still exists. Call it before every other use of a game object variable: if the unit died, using the variable crashes the script. A nil check can't replace it, because the variable of a destroyed object isn't nil at once.

---

### AI Scripting

**Upgrade selection:**
The vanilla PurchaseLandUpgradesGeneric script contains entries such as `"E_Secure_Area_Upgrade = 0,10"`. The AI chooses one upgrade at a time, and the second number is its weight. The AI is more likely to choose an upgrade with a higher weight.
According to Locutus, the AI researches everything weighted 10 almost as soon as it's available, everything weighted 5 soon after, and everything weighted 1 sporadically.

---

### Testing

**Reloading scripts:** The game loads story plot scripts and XML story files at the start of a battle or galactic campaign. To reload them, return to the main menu and start again. The game loads evaluator scripts once, at launch, so a change to one needs a restart of the game. All other scripts keep their old code while an idle or used state of them exists.

:::note[Unverified]
If a change doesn't take effect, tell the game to reload the script before you return to the main menu.
:::

The rules, which [Game-level transitions](/lua/script-lifecycle/#2-game-level-transitions) describes in full, are:

- Story plot scripts aren't pooled by default, so every campaign or mission start loads them from the file again.
- A pooled state never loads its file a second time, and returning to the main menu doesn't empty the pool. So an idle state from an earlier game still runs the code it was loaded with. Loading a save game or starting a skirmish, multiplayer, or replay game empties the pool.
- When the game reloads a changed script, it discards the idle states of that script at once. A state that's in use keeps its old code until the object it's attached to is gone.
- A save game contains the scripts' code, so changes to the file don't reach a game loaded from an existing save. Test script changes on a fresh start, not on an old save.

---

### Spawning Units

---

**Collision:** You can spawn units with both `Spawn_Unit` and `Create_Generic_Object`. The former respects collision: if an object is already at the given position, it spawns the unit as close to the position as collision allows. The latter always spawns the object precisely at the given location.

---

**SpawnList:** PGSpawnUnits defines this function, which spawns entire unit lists at once. It calls `Prevent_AI_Usage` on every spawned unit (`Prevent_AI_Usage(true)` when `allow_ai_usage` is false, `Prevent_AI_Usage(false)` otherwise). For a faction without an active AI, that call can end the script (see [`Prevent_AI_Usage` caveat](/lua/known-issues/#prevent_ai_usage-caveat)).

---

**Hyperspacing in:** To bring a unit out of hyperspace at a marker on the map:

```lua
unit = Spawn_Unit(object_type, marker_object, player)[1]
unit.Teleport_And_Face(marker_object)
unit.Cinematic_Hyperspace_In(delay)
```

`Teleport_And_Face` makes sure the unit faces the same direction as the marker. The `[1]` is required because `Spawn_Unit` returns a table with the spawned game object in the first position. `Spawn_Unit` takes the position second and the player third. The engine has no `Hyperspace_In` method on game objects. The method is `Cinematic_Hyperspace_In`. The `delay` is a number of frames, not seconds.

---

**Delayed arrival of the attacking fleet:** In a space battle, set `Reward_Param9` of the `LINK_TACTICAL` reward to `2`. The attacking fleet's units stay hidden, and the arrival cinematic doesn't start, until a script calls `Resume_Hyperspace_In()`.

---
