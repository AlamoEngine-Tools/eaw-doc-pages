# Steve's Ewok Mod

The showcase mod for the editor manual's tutorials. Every tutorial and capture on the site uses it.

## The original

Steve Tall's Ewok sample mod, shipped with the Empire at War map editor in 2006. The editor's `Mod Tools.doc`
describes it as "a small example mod that makes Ewoks huge and virtually indestructible"; it ran with
`sweaw MODPATH=Mods\StevesEwokMod`.

It was one file, `Data/XML/GroundIndigenous.xml`: a full copy of the game's file with two values changed on
`Ewok_Hunter`, each with a comment.

| Tag               | Game  | Steve | Comment                                  |
|-------------------|-------|-------|------------------------------------------|
| `Scale_Factor`    | 1.5   | 4.0   | `Huge Ewoks for sample mod`              |
| `Tactical_Health` | 15    | 15000 | `Extremely healthy Ewoks for sample mod` |

## This version

No game file is copied. The mod holds new files only and reaches everything else in the game.

- **`Ewok_Hunter`** is redefined in `Data/XML/GroundIndigenous_Ewoks.xml` with Steve's two values and his two
  comments. The game cannot change one tag of a shipped object in place: a second definition of a name replaces the
  object wholesale and inherits nothing, so the file lists every tag the unit needs, with the game's values for the
  rest.
- **Load order decides.** Game object files load in the order `GameObjectFiles.xml` lists them and the first
  definition of a name wins, so the mod's registry lists `GroundIndigenous_Ewoks.xml` ahead of `GroundIndigenous.xml`.
  The shipped `Ewok_Hunter` is never used; its variants (`Ewok_Hunter_B`, `Ewok_Hunter_C`, the death clones) take
  Steve's values from the mod's.
- **Registries are written out in full.** A mod's `GameObjectFiles.xml` or `CampaignFiles.xml` replaces the game's,
  so each repeats the game's list in the game's order with the mod's files added. They are file indexes, not game
  content.
- **The game is reached through the baseline.** `projectReferences` takes paths to other `.pgproj` files, and the
  base game has none in a mod's tree. The extension supplies the shipped game itself: `"game": "eaw"` selects it, and
  the baseline (every vanilla object and text key, downloaded once and cached) is what the mod is checked against.
  `projectReferences` is therefore empty.
- **Empire at War only.** The registries are the base game's. Under Forces of Corruption they would replace the
  expansion's longer lists and drop its files; a Forces of Corruption build needs the expansion's lists.

## Contents

| File                                                | Content                                                                    | State        |
|-----------------------------------------------------|----------------------------------------------------------------------------|--------------|
| `StevesEwokMod.pgproj`                              | Project file for the extension                                             | start        |
| `Data/XML/GameObjectFiles.xml`                      | The game's game object registry plus the mod's files                       | start        |
| `Data/XML/GroundIndigenous_Ewoks.xml`               | `Ewok_Hunter` (Steve's); `Ewok_Hunter_Even_Huger`, `Ewok_Chief_Absolute_Unit` | start, finished |
| `Data/XML/GroundVehicles_Ewoks.xml`                 | `AT_ST_Walker_Ewok_Crewed`                                                 | finished     |
| `Data/XML/GroundCompanies_Ewoks.xml`                | `Endor_Ewok_Enlargement_Party`                                             | finished     |
| `Data/XML/CampaignFiles.xml`                        | The game's campaign registry plus `Campaigns_Endor_Bigger.xml`             | finished     |
| `Data/XML/Campaigns_Endor_Bigger.xml`               | `Campaign_Endor_Bigger` (Rebel, galactic)                                  | finished     |
| `Data/XML/Story_Plots_Endor_Bigger.xml`             | The campaign's plot                                                        | finished     |
| `Data/XML/Story_Endor_Bigger.xml`                   | Galactic events: arrival, the Ewoks, the win flag, the battle, its outcome | finished     |
| `Data/XML/Story_Plots_Endor_Bigger_Land.xml`        | The battle's plot, with its script                                         | finished     |
| `Data/XML/Story_Endor_Bigger_Land.xml`              | The battle's events: the script's notification, the victory flag           | finished     |
| `Data/Scripts/Story/Story_Endor_Bigger.lua`         | Battle script: `Waiting`, `Enlarging`, `Done`                              | finished     |
| `Data/Text/MasterTextFile.csv`                      | Names, encyclopedia entries and messages, English and German               | finished     |
| `Data/Text/Credits_Ewoks.csv`                       | Credits                                                                    | finished     |

`TUTORIALS.md` lists each tutorial's starting state and the edits it makes.

## The two states

| Tag                  | Holds                                                                     |
|----------------------|---------------------------------------------------------------------------|
| `showcase-start`     | The original's override and the project file                              |
| `showcase-finished`  | Everything above                                                          |

Tutorials walk from one to the other; `git checkout showcase-start` or `git checkout showcase-finished` sets the
folder to either.

## Running it

Empire at War only.

1. Copy `StevesEwokMod` into the game's `Mods` folder: `GameData\Mods\StevesEwokMod`.
2. From `GameData`: `sweaw.exe MODPATH=Mods\StevesEwokMod`.
3. For the campaign (`finished`): Galactic Conquest, **Endor, Bigger**, as the Rebel Alliance. The campaign is the
   only member of its campaign set (`Endor_Bigger`): there is no Empire side to pick, and the plot is the Rebels'.

The `start` state needs nothing else. The `finished` state's text is kept as CSV, the extension's source format; the
game reads compiled `MasterTextFile_ENGLISH.dat` and `CreditsText_ENGLISH.dat`, written by **EaWEdit: Export
Localisation to DAT**. A mod's text file replaces the game's whole table, so until the export carries the game's rows
as well, the game's own names show as keys.

## Opening it in VS Code

1. Install **Alamo Engine Tools - Empire at War Edit** (`aet-eaw-edit`).
2. Open the `StevesEwokMod` folder. The `.pgproj` at its root starts the language server.
3. The first start downloads the Empire at War baseline; diagnostics follow once the scan finishes.

## Credits

- Steve Tall - the original enlargement, 2006, shipped with the Empire at War map editor
- Expanded for the Alamo Engine Tools documentation, MIT licence as the rest of this repository

Star Wars and Empire at War belong to their owners. No game files are included.
