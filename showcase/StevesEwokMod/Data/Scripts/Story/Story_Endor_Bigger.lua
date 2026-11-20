-- Steve's Ewok Mod: script of Battle_Of_Endor_Again.
--
-- Attached by Story_Plots_Endor_Bigger_Land.xml. Waits for the first Ewok_Hunter on the map,
-- reports it, and tells the battle's plot (STORY_AI_NOTIFICATION EWOKS_ENLARGED in
-- Story_Endor_Bigger_Land.xml).
--
-- The states are defined here rather than through StoryModeEvents: the script watches the
-- battle itself instead of waiting for a plot event. The first state defined is the first run.

require("PGStateMachine")
require("PGStoryMode")

function Definitions()
	DebugMessage("%s -- In Definitions", tostring(Script))

	Define_State("Waiting", State_Waiting)
	Define_State("Enlarging", State_Enlarging)
	Define_State("Done", State_Done)
end

-- The map's Ewok_Spawn_House releases its first pack about 20 seconds in.
function State_Waiting(message)
	if message == OnUpdate then
		local ewok = Find_First_Object("Ewok_Hunter")
		if TestValid(ewok) then
			Set_Next_State("Enlarging")
		end
	end
end

-- The enlargement itself is in GroundIndigenous_Ewoks.xml. This state reports it.
function State_Enlarging(message)
	if message == OnEnter then
		Game_Message("TEXT_STORY_ENDOR_BIGGER_EWOKS_ENLARGED")
		Story_Event("EWOKS_ENLARGED")
		Set_Next_State("Done")
	end
end

function State_Done(message)
	if message == OnEnter then
		DebugMessage("%s -- Ewoks enlarged. Nothing further.", tostring(Script))
	end
end
