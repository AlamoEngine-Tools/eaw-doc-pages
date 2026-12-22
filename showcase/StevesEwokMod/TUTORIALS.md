# Tutorials on the Ewok mod

One tutorial per feature page of the editor manual, in the design's order. Each starts from a tagged state, makes
the edits listed, and ends where stated. `start` is `showcase-start`, `finished` is `showcase-finished`. A tutorial
that rebuilds part of `finished` starts from `finished` with that part removed, so its end state is `finished` again.

The exercises (a misspelt tag, a value the game refuses, an unknown sound event, an element left open) are never
committed. The XML editing tutorial makes each one and fixes it.

## Set-up

- **Starts from:** `start`, with `StevesEwokMod.pgproj` deleted.
- **Edits:** open the folder; accept **Create project file**; compare what it writes with the committed
  `StevesEwokMod.pgproj` (`game`, `directories`, `localisation`); read the first diagnostics in the Problems panel.
- **Ends at:** `start`.

## XML editing

- **Starts from:** `start`.
- **Edits:**
  1. In `GroundIndigenous_Ewoks.xml`, add `Ewok_Hunter_Even_Huger` by variant: `Variant_Of_Existing_Type` completed to
     `Ewok_Hunter`, hover on `Scale_Factor`, set 8.0 with the comment `Steve was being cautious`, go to definition on
     the parent, **Show Effective Object**.
  2. Add `Ewok_Chief_Absolute_Unit` the same way: `Tactical_Health` 150000, comment `For when 15000 is not enough`.
  3. Rename one of them with `F2` and back, to show the references move with it.
  4. Add `GroundVehicles_Ewoks.xml` with `AT_ST_Walker_Ewok_Crewed` (variant of `AT_ST_Walker_Captured`, `Max_Speed`
     0.6 under the dashboard comment) and `GroundCompanies_Ewoks.xml` with `Endor_Ewok_Enlargement_Party`; register
     both in `GameObjectFiles.xml` (vehicles after `GroundVehicles.xml`, companies after
     `GroundCompaniesIndigenous.xml`). References across files: `Company_Units`, `Required_Special_Structures`.
  5. Exercises, one at a time, each read in the Problems panel and fixed with its quick fix:
     `<Scale_Facter>` for `<Scale_Factor>`; `<Tactical_Health>a lot</Tactical_Health>`;
     `<Death_SFXEvent_Start_Die>SFX_Ewok_Roar_Louder</Death_SFXEvent_Start_Die>`; an element left open. Then all four
     at once and **Fix all**.
- **Ends at:** the XML of `finished` (without text, campaign and script).

## Lua editing

- **Starts from:** `finished` without `Data/Scripts/Story/Story_Endor_Bigger.lua`.
- **Edits:** create the script: `require("PGStateMachine")`, `require("PGStoryMode")`; `Define_State` for
  `Waiting`, `Enlarging`, `Done`; string-argument completion in `Find_First_Object("Ewok_Hunter")`; hover on
  `Story_Event`; `Story_Event("EWOKS_ENLARGED")` and go to definition into the `STORY_AI_NOTIFICATION` of
  `Story_Endor_Bigger_Land.xml`; `Game_Message` with the key from the text file.
- **Ends at:** `finished`.

## Lua debugger

- **Starts from:** `finished`.
- **Edits:** none. Attach to the debug build, start `Campaign_Endor_Bigger`, break in `State_Waiting` when the first
  Ewok appears. Maintainer capture.
- **Ends at:** `finished`.

## Suppressions

- **Starts from:** `start`.
- **Edits:** target diagnostic chosen after the mod is opened in VS Code. Suppress it for the object with a
  `reason::`, then the same across the project (`.aetswg/suppressions.json`).
- **Ends at:** `start` plus the suppression; reverted afterwards.

## Story mode

- **Starts from:** `finished`.
- **Edits:** open `Campaign_Endor_Bigger` in the Campaign Editor view; follow `Rebels_Arrive_Endor` ->
  `Ewoks_Notice` -> `Endor_Scoreboard_Zeroed` (sets `ENDOR_BIGGER_WON` to 0) -> `Battle_Of_Endor_Again` and the
  battle portal into `Story_Endor_Bigger_Land.xml`; simulate to the battle's decision and lose it, so
  `Battle_Of_Endor_Again_Lost` fires `Ewoks_Grow_Further` (won, the battle's `Endor_Bigger_Victory` increments
  `ENDOR_BIGGER_WON` and `Battle_Of_Endor_Again_Won` hears the flag); in Edit mode, drop one event on the won branch
  and save.
- **Ends at:** `finished` plus the new event; reverted afterwards.

## Model preview

- **Starts from:** `finished`.
- **Edits:** none. **Preview Assembled Unit** on `AT_ST_Walker_Ewok_Crewed`: hardpoints and turret (the captured
  walker's), then the Gameplay lens: destroy one and read the damage log.
- **Ends at:** `finished`.

## Encyclopedia preview

- **Starts from:** `finished` without the `TEXT_TOOLTIP_EWOK_EVEN_HUGER` row.
- **Edits:** **Preview Encyclopedia Popup** on `Ewok_Hunter_Even_Huger`; write the entry ("Now 433% Ewok.") and check
  the wrap against the second key, `TEXT_TOOLTIP_UNIT_CAPTURE_ABILITY`, which comes from the game.
- **Ends at:** `finished`.

## Mod Browser

- **Starts from:** `finished`.
- **Edits:** none. Search for every object using `Armor_Infantry`; open `Ewok_Hunter` (origin: the mod, overriding
  `Game`); go to its definition.
- **Ends at:** `finished`.

## Localisation editor

- **Starts from:** `finished` without `Data/Text`.
- **Edits:** create `MasterTextFile.csv` with the unit keys (`TEXT_UNIT_EWOK_EVEN_HUGER`: "Ewok, Even Huger"); add
  German and type it: **Fill language** copies the game's translations for keys the game has, and none of the mod's
  keys are the game's; create `Credits_Ewoks.csv` from the tiles and **Open Credits Preview to the Side**.
- **Ends at:** `finished`.
