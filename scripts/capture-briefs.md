# Capture Briefs

One brief per capture the manual places, for an agent that takes or retakes it through the VS Code
UI, in both themes. `scripts/captures.json` lists the same ids with their kind and state;
`test/captures.test.ts` keeps the list, the briefs and the pages in step. Each brief stands on its
own after the shared rules below.

## Shared Rules

### Harness

The extension's WebdriverIO harness drives the captures:
`PG.StarWarsGame.LSP.Client.VSCode/aet-eaw-edit/ui-test/` in the language server's repository.
`whats-new/shots.spec.ts` and `whats-new/wdio.conf.ts` are the model to copy: a config that opens one
workspace in a fresh profile, a `frame()` that sizes the page through `Set-WindowSize.ps1` until
`window.innerWidth` x `window.innerHeight` is the frame size, `clearNotifications()` before each
shot, and `browser.saveScreenshot()`. Helpers worth reusing, by module:

- `protocol.ts`: `projectsReady`, `projectOffer`, `clearNotifications`, `command`, `openFile`,
  `hoverAt`, `hoverWhenReady`, `findings`, `quickPick`, `pickQuickItem`, `outputChannels`,
  `copyBugReport`, `setSettings`
- `specs/xmlEditor.ts`: `diagnosticsWhen`, `quickFixes`, `applyQuickFix`, `replaceLine`, `codeLenses`
- `specs/luaEditor.ts`: `hover`, `hoverWhen`, `completions`
- `specs/modBrowser.ts`: `openOutline`, `tableReady`, `railClick`, `railExpand`, `search`,
  `selectRow`, `openRow`
- `specs/storyGraph.ts`: `openStoryGraph`, `graphLoaded`, `storyModes`, `inNewestWebview`, `closeAll`
- `specs/locGrid.ts`: `openTextFile`, `columns`, `filterRows`, `toggleInherited`, `pressTile`,
  `editCell`, `save`
- `specs/preview.ts`: `model`, `openInPreview`, `press`; lens buttons are
  `button.rotary-pos[title^="Model"]`, `"Animation"`, `"Gameplay"` (see `PRV-15.spec.ts`)

Read a helper before using it; the names above are what the modules export today, not a contract.

### Workspace

- Steve's Ewok Mod from the documentation repository: `start` is the tag `showcase-start`,
  `finished` is `HEAD`, both under `showcase/StevesEwokMod`. Export it with
  `git archive --format=zip <ref>:showcase/StevesEwokMod` into a folder outside the user profile
  (the harness uses `C:\temp\aet-vscode\...`), so no user name shows in a path.
- The vanilla Empire at War baseline as the mod's dependency (the `aet-eaw-edit.lsp.schema.*` and
  `aet-eaw-edit.lsp.source.baseline.*` settings of `whats-new/wdio.conf.ts`). Model, particle and
  encyclopedia captures also need the game install for art.
- Wait for `projectsReady(1, ...)` before any step.
- Make a capture's edits in the editor buffer, never on disk, unless the brief says to save. After
  the shot, revert (`revertAndClose`) so the next capture starts from the same files.

### Profile

The settings of `whats-new/wdio.conf.ts` (native title bar, no command center, menu bar hidden,
`chat.disableAIFeatures`, telemetry and updates off), plus:

- `workbench.colorTheme`: `Default Light Modern` for the light run, `Default Dark Modern` for the
  dark run
- `editor.fontSize`: 14, `editor.minimap.enabled`: false, `breadcrumbs.enabled`: true,
  `window.zoomLevel`: 0
- `workbench.secondarySideBar.defaultVisibility`: `hidden`, `workbench.layoutControl.enabled`:
  false, `workbench.startupEditor`: `none`, `workbench.tips.enabled`: false
- No extensions but Empire at War Edit

### Baseline

Every capture starts from a bare workbench and opens only what its brief names. Before each
capture's own steps, and again before saving:

- **Closed:** the secondary side bar and anything in it, every chat or agent view
  (`workbench.action.closeAuxiliaryBar`; chat stays off through `chat.disableAIFeatures`), the
  panel (`workbench.action.closePanel`) unless the brief names Problems, Output, Debug Console or
  Refactor Preview, every editor the brief doesn't name (`closeAll`), welcome and walkthrough pages,
  notifications (`clearNotifications`), peek views, find widgets and quick picks left from an
  earlier step.
- **Side bar:** the view the brief names (Explorer by default), its other sections collapsed;
  Outline and Timeline collapsed in the Explorer; folders collapsed except the one the brief opens.
- **Kept:** the activity bar, the status bar, breadcrumbs, the editor tabs the brief opens.

Check this through the DOM before saving (`.part.auxiliarybar` hidden, no chat view in the page,
the panel hidden unless named, no `.notifications-toasts` toast). A frame that shows something
the brief doesn't name is retaken, not cropped.

### Frame

- Page size 1600x1000 (the docs' frame, not What's New's 1920x1080), at device pixel ratio 1.
- One subject per capture: the caret or the pointer rests on the thing the brief shows.
- No personal paths or user names anywhere in the frame.

### Themes

Every capture is taken twice, once in `Default Light Modern` and once in `Default Dark Modern`, and
the site shows the one matching the reader's theme. Run the brief from its first step for each
theme (switch with `workbench.colorTheme` through `setSettings`, then reload the window), so both
frames show the same state, the same caret and the same pointer position. A capture with only one
theme's files doesn't show on the site.

### Output

Into `src/assets/editor/` of the documentation repository, under the capture's id, per theme
(`light`, `dark`):

- `png`: `<id>.<theme>.png`
- `webm`: `<id>.<theme>.webm` (VP9, 1200x750, scaled from the 1600x1000 frame, muted, the
  capture's `seconds`) and `<id>.<theme>.poster.png`, the recording's last frame. Record the window
  with ffmpeg (`gdigrab` on Windows), as `scripts/capture.mjs record` does; the driver's screenshots
  are too slow for video. Hold the first and last frame about half a second so the loop reads.

Before saving, check the Baseline and the brief's **Check** list against the live UI (DOM or
`executeWorkbench`), not against a screenshot. A capture whose check fails is not saved; report
what differed.

## Captures

### overview/hero

- **Page:** Empire at War Edit overview, first image. Shows the extension at work in one frame.
- **Kind:** png. **State:** finished.
- **Steps:**
  1. Open `Data/XML/GroundIndigenous_Ewoks.xml`.
  2. In the buffer, make three slips: in `Ewok_Hunter_Even_Huger`, `<Scale_Factor>` becomes
     `<Scale_Facter>` (both tags); in `Ewok_Chief_Absolute_Unit`, `<Tactical_Health>150000` becomes
     `<Tactical_Health>a lot`; in `Ewok_Hunter`, `Unit_Ewok_Death` in `Death_SFXEvent_Start_Die`
     becomes `SFX_Ewok_Roar_Louder`.
  3. Open the Problems panel; shrink it to the three findings (`workbench.action.increaseViewHeight`
     on the editor, as `shots.spec.ts` does).
  4. Scroll `Ewok_Hunter`'s `<!-- Movement -->` block to the editor's middle and hover the tag name
     `Max_Speed` with a real pointer move.
- **Check:** the hover card is open on `Max_Speed`; the Problems panel lists exactly three findings,
  each with its `aetswg-` id in the Code column; the Empire at War Edit icon shows in the activity
  bar; the side bar shows the Explorer.
- **Then:** revert.

### setup/project-offer

- **Page:** Setup Tutorial, step 3. The offer to write a project file for a mod without one.
- **Kind:** png. **State:** start, with `StevesEwokMod.pgproj` deleted on disk.
- **Steps:**
  1. Open the folder. The server starts because of `Data/XML`.
  2. Wait for the project offer notification (`projectOffer()`). Don't press either button.
- **Check:** the notification shows **Create project file** and **Not for this folder**; the
  Explorer shows the mod folder with no `.pgproj`; no other notification.
- **Then:** close the notification; restore `StevesEwokMod.pgproj`.

### xml/completion

- **Page:** XML Editing Tutorial, step 2. Completion of a game object name in XML.
- **Kind:** webm, 6 s. **State:** start.
- **Before recording:** in `Data/XML/GroundIndigenous_Ewoks.xml`, below `Ewok_Hunter`'s closing tag,
  insert:

  ```xml
  <Indigenous_Unit Name="Ewok_Hunter_Even_Huger">
  	<Variant_Of_Existing_Type></Variant_Of_Existing_Type>
  </Indigenous_Unit>
  ```

  Put the caret between the tags of `Variant_Of_Existing_Type`.
- **Recording:** type `Ewok_` at a person's pace (about 120 ms a key); the completion list opens
  with the mod's and the game's Ewok objects; move to `Ewok_Hunter` and accept with `Enter`; hold.
- **Check:** the list holds `Ewok_Hunter` and `Ewok_Hunter_B`; after accepting, the line reads
  `<Variant_Of_Existing_Type>Ewok_Hunter</Variant_Of_Existing_Type>`.

### xml/hover

- **Page:** XML Editing Tutorial, step 3. A tag's hover: value type, description, owner.
- **Kind:** png. **State:** start, plus the new unit of `xml/completion` with
  `Variant_Of_Existing_Type` filled.
- **Steps:** below `Variant_Of_Existing_Type`, add `<Scale_Factor></Scale_Factor>`; hover the tag
  name `Scale_Factor`.
- **Check:** the hover names the float type, has a description, and names its owning type.

### xml/definition

- **Page:** XML Editing Tutorial, step 5. Go to definition, then the references.
- **Kind:** webm, 7 s. **State:** start, plus the new unit with `Variant_Of_Existing_Type`
  `Ewok_Hunter` and `<Scale_Factor>8.0</Scale_Factor>` under `<!-- Steve was being cautious -->`.
- **Recording:** `Ctrl+Click` `Ewok_Hunter` in `Variant_Of_Existing_Type`; the editor jumps up to
  `<Indigenous_Unit Name="Ewok_Hunter">`; hold 1 s; `Shift+F12` on the name; the references peek
  lists the mod's and the game's references; hold.
- **Check:** the jump lands in the same file on Steve's `Ewok_Hunter`, not the game's; the peek
  includes references from the game's files (its own Ewok variants).

### xml/effective-object

- **Page:** XML Editing Tutorial, step 6. The merged XML of a variant.
- **Kind:** png. **State:** as `xml/definition` before recording.
- **Steps:** caret inside `Ewok_Hunter_Even_Huger`; run
  `EaWEdit: Show Effective Object (Variant Inheritance)`
  (`aet-eaw-edit.lsp.showEffectiveObject`). Scroll the merged document so `Scale_Factor` shows.
- **Check:** the merged XML opens beside the source; it holds `Ewok_Hunter`'s tags and
  `Scale_Factor` 8.0.

### xml/code-lens

- **Page:** XML Editing Tutorial, step 9. Reference counts above each unit.
- **Kind:** png. **State:** finished.
- **Steps:** open `Data/XML/GroundIndigenous_Ewoks.xml`; collapse `Ewok_Hunter` with the fold
  control so all three `<Indigenous_Unit Name=...>` lines fit; caret on the
  `Ewok_Hunter_Even_Huger` line.
- **Check:** the code lens above `Ewok_Hunter`, `Ewok_Hunter_Even_Huger` and
  `Ewok_Chief_Absolute_Unit` shows a count (`codeLenses()`); `Ewok_Hunter_Even_Huger`'s count
  includes the four entries in `GroundCompanies_Ewoks.xml`'s `Company_Units`.

### xml/rename

- **Page:** XML Editing Tutorial, step 10. Rename across files, previewed.
- **Kind:** webm, 7 s. **State:** finished.
- **Recording:** caret on `Ewok_Hunter_Even_Huger` in its `Name` attribute; `F2`; type
  `Ewok_Hunter_Hugest`; `Shift+Enter` for the preview; the Refactor Preview panel lists edits in
  `GroundIndigenous_Ewoks.xml` and `GroundCompanies_Ewoks.xml`; hold.
- **Check:** the preview lists both files.
- **Then:** discard the preview; nothing is applied.

### xml/fix-all

- **Page:** XML Editing Tutorial, step 12. Fix all on elements left open.
- **Kind:** webm, 6 s. **State:** finished.
- **Before recording:** in the buffer of `GroundIndigenous_Ewoks.xml`, delete the
  `</Indigenous_Unit>` of `Ewok_Hunter_Even_Huger` and of `Ewok_Chief_Absolute_Unit`; wait for the
  error; caret on its line.
- **Recording:** `Ctrl+.`; the lightbulb menu shows
  **Fix all repairable XML structure problems in this file**; select it; both end tags return;
  hold on the repaired lines.
- **Check:** after the fix, the buffer equals the file on disk.

### lua/completion

- **Page:** Lua Editing Tutorial, step 3. Completion of a game object name in a Lua string.
- **Kind:** webm, 6 s. **State:** finished.
- **Before recording:** open `Data/Scripts/Story/Story_Endor_Bigger.lua`; in the buffer, empty the
  string in `Find_First_Object("Ewok_Hunter")`; caret between the quotes.
- **Recording:** type `Ewok`; the list shows `Ewok_Hunter` and the mod's variants; accept
  `Ewok_Hunter`; hold.
- **Check:** the list holds `Ewok_Hunter_Even_Huger` and `Ewok_Chief_Absolute_Unit`; the line
  reads `Find_First_Object("Ewok_Hunter")` afterwards.

### lua/state-machine

- **Page:** Lua Editing Tutorial, step 4. The type of a state handler's message.
- **Kind:** png. **State:** finished.
- **Steps:** in `Story_Endor_Bigger.lua`, hover the parameter `message` in
  `function State_Waiting(message)`.
- **Check:** the hover names the state message type with `OnEnter`, `OnUpdate` and `OnExit`.

### lua/analyzer-hover

- **Page:** Lua Editing Tutorial, step 5. The engine card above the analyzer's answer.
- **Kind:** png. **State:** finished.
- **Steps:** in `State_Waiting`, hover `TestValid` in `if TestValid(ewok) then`.
- **Check:** the hover shows the engine function's card first, then the analyzer's signature.

### lua-debugger/breakpoint

- **Page:** Lua Debugger Tutorial, step 4. A story script stopped at a breakpoint.
- **Kind:** png. **State:** finished. **Maintainer only:** needs the game's debug build; the harness
  can prepare the window but not play the game.
- **Steps:**
  1. Unzip `finished` to a path without spaces. Breakpoint on `Set_Next_State("Enlarging")` in
     `State_Waiting`.
  2. Start the **Empire at War Lua** launch configuration with `program` set to the debug build.
  3. In the game, Galactic Conquest **Endor, Bigger** as the Rebels; move a unit to Endor; wait in
     the land battle for the first Ewok.
  4. In VS Code: Run and Debug view with Call Stack, Variables (expand `Locals`) and **Lua Scripts**
     expanded.
- **Check:** the editor stops on the breakpoint line; the call stack's top frame is
  `State_Waiting`; `ewok` shows in Variables; Lua Scripts lists `Story_Endor_Bigger`.

### lua-debugger/console

- **Page:** Lua Debugger Tutorial, step 5. Evaluating in the stopped script.
- **Kind:** webm, 6 s. **State:** the stop of `lua-debugger/breakpoint`. **Maintainer only.**
- **Recording:** focus the Debug Console; type `tostring(ewok)`; `Enter`; the result line appears;
  hold.
- **Check:** the result is the object's text, not an error.

### suppressions/quick-fix

- **Page:** Suppressions reference, Quick Fixes. The four suppression scopes, then the directive.
- **Kind:** webm, 7 s. **State:** start.
- **Open question:** the diagnostic is chosen when the Suppressions tutorial is written; until then
  this capture is not taken. The brief below holds for any warning inside an element.
- **Before recording:** open the file of the chosen warning; caret on it.
- **Recording:** `Ctrl+.`; the menu shows the four scopes, narrowest first (line, the enclosing
  element, file, project); pick the element scope; the directive comment appears above the element;
  the squiggle goes; hold.
- **Check:** four `Suppress <id> ...` entries; after picking, the finding is gone from Problems.
- **Then:** revert.

### story/campaign-view

- **Page:** Story Mode Tutorial, step 2. The campaign in the Campaign Editor view.
- **Kind:** png. **State:** finished.
- **Steps:** settings `aet-eaw-edit.experimental.storySimulator` and
  `aet-eaw-edit.experimental.storyEditing` on; open the Empire at War Edit container; collapse
  **Mod Browser** and **Localisation Editor** so **Campaign Editor** takes the side bar; expand
  `Campaign_Endor_Bigger`, the Rebel faction, its galactic thread `Story_Endor_Bigger.xml`, and the
  Endor land battle with its plot file and script.
- **Check:** the tree shows `Story_Plots_Endor_Bigger_Land.xml` and `Story_Endor_Bigger.lua` under
  the battle.

### story/graph

- **Page:** Story Mode Tutorial, step 3. The Rebel story graph.
- **Kind:** png. **State:** finished.
- **Steps:** open the Rebel graph of `Campaign_Endor_Bigger` (`openStoryGraph`, `graphLoaded`);
  zoom to fit.
- **Check:** nodes `Rebels_Arrive_Endor`, `Ewoks_Notice`, `Endor_Scoreboard_Zeroed`,
  `Battle_Of_Endor_Again` (with its battle portal), `Battle_Of_Endor_Again_Lost`,
  `Battle_Of_Endor_Again_Won` and `Ewoks_Grow_Further` are all inside the frame.

### story/event

- **Page:** Story Mode Tutorial, step 4. An event's params by name.
- **Kind:** png. **State:** finished.
- **Steps:** in the Rebel graph, zoom in on `Battle_Of_Endor_Again` until its `LINK_TACTICAL`
  reward slots read; hover one slot (the one naming the battle's plot file) until its tooltip shows.
- **Check:** each slot carries its schema label; the tooltip is open on one slot.

### story/simulation

- **Page:** Story Mode Tutorial, steps 5 and 6. The campaign played to the battle and lost.
- **Kind:** webm, 8 s. **State:** finished, simulator setting on.
- **Before recording:** Rebel graph zoomed to fit; switch to Simulation; open the trace panel.
- **Recording:** play; answer `Rebels_Arrive_Endor` as met; the flow runs along the edges to
  `Battle_Of_Endor_Again`, pending on its portal; **Auto-resolve**, lost;
  `Battle_Of_Endor_Again_Lost` then `Ewoks_Grow_Further` fire; hold on the trace. If the run takes
  longer than 8 s, raise the simulation speed rather than cut steps.
- **Check:** the trace ends with `Ewoks_Grow_Further`.

### story/edit-mode

- **Page:** Story Mode Tutorial, step 8. A new event in Edit mode.
- **Kind:** webm, 8 s. **State:** finished, editing setting on.
- **Before recording:** Rebel graph, Edit mode, the won branch (`Battle_Of_Endor_Again_Won`) in the
  frame with free space beside it.
- **Recording:** drag an event from the palette into the free space; drag a prerequisite from
  `Battle_Of_Endor_Again_Won` to it; name it `Ewoks_Celebrate`; save; hold.
- **Check:** after saving, `Story_Endor_Bigger.xml` holds an `Event` named `Ewoks_Celebrate` with
  `Battle_Of_Endor_Again_Won` as its prerequisite.
- **Then:** restore `Story_Endor_Bigger.xml` from the workspace export.

### story/colour-key

- **Page:** Story Mode reference, Colour key. The flyout that keys the graph's styles.
- **Kind:** png. **State:** finished.
- **Steps:** Rebel graph zoomed to fit; open the colour key flyout.
- **Check:** the flyout shows node, border and edge styles, and the graph is visible beside it.

### model-preview/model-lens

- **Page:** Model Preview reference. The Model lens on a capital ship.
- **Kind:** png. **State:** finished; needs the game install.
- **Steps:** `openInPreview(model("EV_StarDestroyer.ALO"))`; Model lens; open the model tree; set a
  LOD level; turn the skeleton on.
- **Check:** the tree, the LOD control and the skeleton over the hull are all visible.

### model-preview/animation-lens

- **Page:** Model Preview reference. The Animation lens.
- **Kind:** png. **State:** finished; needs the game install.
- **Steps:** `openInPreview(model("EV_AT-AT.ALO"))` (the model `animationClips.ts` uses);
  Animation lens; open the clip library; play a walk clip and pause it mid-stride.
- **Check:** the clip library lists families and actions; the transport is visible.

### model-preview/assembled

- **Page:** Model Preview Tutorial, step 2. The walker as the game assembles it.
- **Kind:** webm, 8 s. **State:** finished; needs the game install.
- **Before recording:** run `EaWEdit: Preview Assembled Unit` on `AT_ST_Walker_Ewok_Crewed`
  (`command("aet-eaw-edit.lsp.previewAssembledUnit", "AT_ST_Walker_Ewok_Crewed")`, as
  `PRV-17.spec.ts` does, or the code lens in `GroundVehicles_Ewoks.xml`); wait for the hardpoints.
- **Recording:** turn on the firing arcs; drag the turret's handle through about 90 degrees and
  back halfway; hold.
- **Check:** the hardpoints sit on their bones; the arcs show.

### model-preview/gameplay

- **Page:** Model Preview Tutorial, step 3. Shooting at the walker.
- **Kind:** png. **State:** as `model-preview/assembled`.
- **Steps:** Gameplay lens; pick `AT_AT_Walker` as the attacker and one of its weapons; destroy one
  hardpoint; wait for the smoke; open the damage log.
- **Check:** one hardpoint reads destroyed; smoke rises from it; the log names an armour type per
  hit.

### model-preview/particles

- **Page:** Model Preview reference. A particle system's structure.
- **Kind:** png. **State:** finished; needs the game install.
- **Steps:** `openInPreview(model("P_explosion_big00.alo"))`; open the particle panel with its
  effects, groups and emitters; pause on a frame where the effect fills the view.
- **Check:** the list shows effects, groups and emitters.

### encyclopedia/rebel

- **Page:** Encyclopedia Preview Tutorial, step 4. The unit's card under the Rebel interface.
- **Kind:** png. **State:** finished; needs the game install.
- **Steps:** in `GroundIndigenous_Ewoks.xml`, run `EaWEdit: Preview Encyclopedia Popup` on
  `Ewok_Hunter_Even_Huger` (code lens or `aet-eaw-edit.lsp.showEncyclopedia`); faction Rebel; target
  screen 1920x1080.
- **Check:** the card shows the icon, **Ewok, Even Huger**, the class line, `Now 433% Ewok.` and the
  game's capture-ability line below it.

### encyclopedia/empire

- **Page:** Encyclopedia Preview Tutorial, step 4. The same card under the Empire interface.
- **Kind:** png. **State:** as `encyclopedia/rebel`.
- **Steps:** switch the faction to Empire; nothing else changes.
- **Check:** as `encyclopedia/rebel`, in the Empire's frame.

### mod-browser/schema

- **Page:** Mod Browser Tutorial, step 2. An enum value and the objects using it.
- **Kind:** png. **State:** finished.
- **Steps:** `EaWEdit: Open Mod Browser`; under Schema, open the enum `ArmorType`; select
  `Armor_Infantry`.
- **Check:** the users list shows objects from the game and `Ewok_Hunter` from the mod.

### mod-browser/list

- **Page:** Mod Browser Tutorial, step 3. A filtered game objects list with origins.
- **Kind:** png. **State:** finished.
- **Steps:** under Game Data, open the game objects list (`railClick("Game Objects")`,
  `tableReady`); type `Ewok` in the name filter (`search`).
- **Check:** each object shows once; `Ewok_Hunter`'s origin is the mod, the game's Ewok objects show
  `Game`; the origin column is in the frame.

### mod-browser/entry

- **Page:** Mod Browser Tutorial, step 4. An entry's tiles.
- **Kind:** png. **State:** as `mod-browser/list`.
- **Steps:** double-click `Ewok_Hunter` (`openRow`); wait for the entry's actions
  (`nav.preview-actions`).
- **Check:** the header names the mod as origin and the game's definition it overrides; the
  problems, encyclopedia card and references tiles are in the frame.

### localisation/grid

- **Page:** Localisation Editor Tutorial, step 3. A text file in the grid.
- **Kind:** png. **State:** finished.
- **Steps:** open `Data/Text/MasterTextFile.csv` in the Localisation Editor (`openTextFile`); type
  `EWOK` in the filter (`filterRows`); turn **Inherited** on (`toggleInherited`).
- **Check:** columns `ENGLISH` and `GERMAN` (`columns()`); the filter holds `EWOK`; Inherited is on.

### localisation/fill

- **Page:** Localisation Editor Tutorial, step 3. A second language, typed in.
- **Kind:** webm, 7 s. **State:** finished, with the `GERMAN` column removed from
  `Data/Text/MasterTextFile.csv` on disk (keep the original to restore).
- **Before recording:** open the file in the grid; filter to `EWOK_EVEN_HUGER` so two rows show.
- **Recording:** **Add language**, pick German; the column appears; type `Ewok, noch riesiger` and
  `Jetzt 433% Ewok.` into the two cells; the **Save** button counts the staged edits; hold. Don't
  save.
- **Check:** the Save button shows a count of 2 or more.
- **Then:** discard; restore the original file.

### localisation/credits

- **Page:** Localisation Editor Tutorial, step 5. The credits crawl preview.
- **Kind:** webm, 8 s. **State:** finished.
- **Before recording:** open `Data/Text/Credits_Ewoks.csv` in the grid.
- **Recording:** run `EaWEdit: Open Credits Preview to the Side`; the crawl plays beside the grid:
  the `Ewok Enlargement Programme` header, then its names; hold while it rolls.
- **Check:** the preview opens beside the grid, not over it.

### troubleshooting/output

- **Page:** Troubleshooting reference, Bug Reports. Server output and bug report info.
- **Kind:** png. **State:** finished.
- **Steps:** show the language server's output channel in the Output panel (`outputChannels()` for
  its name); run `EaWEdit: Copy Bug Report Info` (`copyBugReport()`); paste the clipboard into an
  untitled editor above the panel.
- **Check:** the visible output lines and the report hold no path under `C:\Users` and no user
  name; scroll the output to the server's start-up lines if later ones show such a path.
