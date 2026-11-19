---@meta

---@alias Faction "EMPIRE"|"REBEL"

---@alias AbilityType "AFTERBURNER"|"AREA_EFFECT_HEAL"

---@class Player
---@field name string The player's name.
Player = {}

---@param message string
---@aetref XmlObject:Nowhere
function ScriptMessage(message) end

--- Called once when the script state is created.
function Base_Definitions() end
