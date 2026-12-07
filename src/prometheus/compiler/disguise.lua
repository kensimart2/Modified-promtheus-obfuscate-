-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- disguise.lua
--
-- Per-build randomization helpers for the container function. Every build
-- derives its own constants from the compiler seed so two runs never emit the
-- same dispatch layout or constant pool encoding.

local Disguise = {};

-- Constant pool offsets used by the dispatch comparisons. These values are
-- repeated by every comparison, so they are kept tiny: a large value here
-- would be expanded into long numeric expressions by later steps and would
-- inflate the output without adding any strength.
function Disguise.offsetPool(nextRandom)
	local pool = {};
	for i = 1, 3 do
		pool[i] = 3 + 2 * nextRandom(4);
	end
	return pool;
end

return Disguise;
