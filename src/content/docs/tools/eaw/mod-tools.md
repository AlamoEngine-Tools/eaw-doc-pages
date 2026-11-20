---
title: "Mod Tools"
description: "The 2006 mod information sheet: the Max2Alamo plug-in, shader files, reference source files and the Ewok sample mod."
---

The information sheet that came with the Empire at War map editor, listing the modding components shipped alongside it.

Source: Star Wars: Empire at War Mod Information (Mod Tools.doc), LucasArts and Petroglyph Games, May 2006, shipped with the map editor (EditorDocs). Reproduced as written.

![The EAW Terrain Editor with the file Funtown.ted open: the Add Object list with AT-AT walker entries and a preview on the left, and a forest map with an Imperial structure and walkers in the view.](../../../../assets/tools/mod-tools/terrain-editor-funtown-map.jpg)

LucasArts and Petroglyph are providing these tools and assets for your enjoyment; no end user support of any kind is provided or implied. Technical Support staff will not be able to offer assistance with these tools or assets, or in situations that may arise from use of new or modified assets generated with these tools. For more information regarding the use of this software please read the End User License Agreement.

In addition to the map editor tool, the following components are also provided in this distribution. Note that the game must be patched to at least version 1.04 to make use of these components.

## Max2Alamo plug-in for 3D Studio Max Version 6

This allows the export of models created in 3DS Max 6 to the Alamo file format understood by Petroglyph's game engine. The Max2Alamo plug-in is installed into a folder called `GameData\MaxPlugin` under the main game installation folder. To use the plug-in with Max, copy the `max2alamo.dle` file into your Max plugins folder.

## A set of fx files for use with the Max2Alamo plugin

These can be found under `GameData\Mods\Source\Data\Art\Shaders`. These are the same fx files used in the game and can be applied to models exported with the Max2Alamo plug-in.

## A reference set of XML and LUA source files

These can be found in the following locations

* `GameData\Mods\Source\Data\XML`
* `GameData\Mods\Source\Data\Scripts`

It is recommended that mods be created using new files or copies of these files, leaving the original files intact as a reference.

## A small sample mod, to show how mods may be invoked in the game

`GameData\Mods\StevesEwokMod` is a small example mod that makes Ewoks huge and virtually indestructible.

To invoke this mod, use the `MODPATH=` command line option when running the game. An example of its use is provided in the batch file `PlayStevesEwokMod.bat` in the `GameData` folder.

## Notes

The sample mod is the basis of this site's showcase mod, which the [editor manual](/editor/) uses for its tutorials; it is kept in the repository as `showcase/StevesEwokMod`.

The 3DS Max exporters and the Max versions they work with are covered on [3DS Max 6, 8 and 9](/tools/modelling/autodesk/).
