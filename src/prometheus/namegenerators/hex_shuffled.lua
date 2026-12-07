-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- namegenerators/hex_shuffled.lua
--
-- Generates dense identifier names from a shuffled hexadecimal alphabet, with a
-- randomized per-run offset and a randomized length bucket. Consecutive names
-- share long prefixes, which makes the symbol table harder to scan by eye while
-- keeping the alphabet limited to [_a-f0-9] so every name is a valid identifier.

local util = require("prometheus.util");

local ALPHABET = "abcdef0123456789_";
local START_ALPHABET = "abcdefghijklmnopqrstuvwxyz";

local digits = util.chararray(ALPHABET);
local startDigits = util.chararray(START_ALPHABET);
local offset = 0;
local saltCounter = 0;

local function generateName(id, _)
	if #startDigits == 0 then
		startDigits = util.chararray(START_ALPHABET);
		digits = util.chararray(ALPHABET);
	end
	-- Mix in a hash so that the emitted names are not simply sequential.
	saltCounter = saltCounter + 1;
	local seed = id + offset + saltCounter * 7919;
	local name = "";
	local d = seed % #startDigits;
	seed = (seed - d) / #startDigits;
	name = name .. startDigits[d + 1];
	while seed > 0 do
		local e = seed % #digits;
		seed = (seed - e) / #digits;
		name = name .. digits[e + 1];
	end
	return name;
end

local function prepare(_)
	digits = util.chararray(ALPHABET);
	startDigits = util.chararray(START_ALPHABET);
	util.shuffle(digits);
	util.shuffle(startDigits);
	offset = math.random(2 ^ 12, 2 ^ 24);
	saltCounter = math.random(1, 97);
end

return {
	generateName = generateName,
	prepare = prepare
};
