-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- ObfuscationPalette.lua
--
-- This Step makes the output hostile to a human or an AI reading it instead of
-- running it. Two things make that possible without touching runtime behaviour:
--
--   * Comments and formatting are invisible to the Lua parser, so we can pour
--     arbitrary text -- including combining marks that render as garbled zalgo --
--     into the emitted source without changing a single opcode.
--   * A decoy layer only has to be *parsable*, never *correct*. It is placed
--     behind a gate that a healthy Roblox client always fails, so a real client
--     skips it instantly while a reverse engineer (or a model asked to "read the
--     script") has to trace it anyway.
--
-- Every disabled branch here is dead code at runtime: the gate is evaluated
-- first and short-circuits, so no side effect inside a decoy ever runs.

local Step = require("prometheus.step")
local RandomStrings = require("prometheus.randomStrings")

local Palette = Step:extend()
Palette.Description =
	"Fills the output with unreadable noise and decoy layers that a real client skips."
Palette.Name = "Obfuscation Palette"

Palette.SettingsDescriptor = {
	Noise = {
		type = "boolean",
		default = false,
		description = "Wrap the emitted code in zalgo-stained comment noise so reading it "
			.. "by eye or by model is painful. Purely textual: it cannot change behaviour.",
	},
	Decoys = {
		type = "number",
		default = 0,
		description = "How many decoy layers to emit. Each one looks like a full obfuscator "
			.. "stage but is gated behind a check a healthy client always skips.",
	},
	Bait = {
		type = "boolean",
		default = false,
		description = "Emit carefully shaped fake traceback strings so a deobfuscator that "
			.. "logs errors chases them as if they were real internal frames.",
	},
	Intensity = {
		type = "number",
		default = 2,
		description = "How much noise is generated: 1 (light), 2 (default), 3 (heavy).",
	},
}

-- Combining marks. Appending these to a character produces the garbled
-- "zalgo" look. They are legal inside a Lua comment, so they cost nothing at
-- runtime. Only the lower combining ranges are used: emoji-style marks above
-- U+FFFF are encoded as four-byte UTF-8, which some very old tokenizers refuse
-- to skip inside a comment. Staying under U+FFFF keeps every client happy.
local COMBINING = {
	0x0300, 0x0301, 0x0302, 0x0303, 0x0304, 0x0305, 0x0306, 0x0307,
	0x0308, 0x0309, 0x030A, 0x030B, 0x030C, 0x030D, 0x030E, 0x030F,
	0x0310, 0x0311, 0x0312, 0x0313, 0x0314, 0x0315, 0x0316, 0x0317,
	0x0323, 0x0324, 0x0325, 0x0326, 0x0327, 0x0328, 0x0329, 0x032A,
	0x0330, 0x0331, 0x0332, 0x0333, 0x0334, 0x0335, 0x0336, 0x0337,
	0x033F, 0x0340, 0x0341, 0x0342, 0x0343, 0x0344, 0x0345, 0x0346,
	0x034A, 0x034B, 0x034C, 0x034D, 0x034E, 0x034F, 0x0350, 0x0351,
	0x035B, 0x0360, 0x0361, 0x0362, 0x0363, 0x0364, 0x0365, 0x0366,
	0x0367, 0x0368, 0x0369, 0x036A, 0x036B, 0x036C, 0x036D, 0x036E,
	0x0483, 0x0484, 0x0485, 0x0486, 0x0487, 0x0488, 0x0489, 0x0591,
	0x0592, 0x0593, 0x0594, 0x0595, 0x0596, 0x0597, 0x0598, 0x0599,
	0x05A3, 0x05A4, 0x05A5, 0x05A6, 0x05A7, 0x05A8, 0x05A9, 0x05AA,
	0x05AB, 0x05AC, 0x05AD, 0x05AE, 0x05AF, 0x05B0, 0x05BD, 0x05BF,
}

local function utf8Encode(cp)
	if cp < 0x80 then
		return string.char(cp)
	elseif cp < 0x800 then
		return string.char(
			0xC0 + math.floor(cp / 0x40),
			0x80 + (cp % 0x40)
		)
	else
		return string.char(
			0xE0 + math.floor(cp / 0x1000),
			0x80 + (math.floor(cp / 0x40) % 0x40),
			0x80 + (cp % 0x40)
		)
	end
end

local function noiseGlyph()
	return utf8Encode(COMBINING[math.random(1, #COMBINING)])
end

--> Turn a readable run into a zalgo smear. The letters are kept so the text is
--> still a valid comment, but each one is crowned with random combining marks.
local function zalgo(text, marks)
	local out = {}
	for i = 1, #text do
		local ch = text:sub(i, i)
		out[#out + 1] = ch
		if ch ~= " " and ch ~= "\n" then
			local n = math.random(0, marks)
			for _ = 1, n do
				out[#out + 1] = noiseGlyph()
			end
		end
	end
	return table.concat(out)
end

--> Iconic deobfuscator bait. These never nest: a stray ]] or ]==] would end the
--> surrounding long string early, so every fragment is written contiguously.
local BAIT_LINES = {
	"Failed to load luraph layer 2: invalid signature",
	"VmError: opcode 0x4F out of range at pc 1337",
	"deobfuscate: could not rebuild constant pool (index 4212)",
	"luraph.decrypt: instruction limit exceeded at chunk 7",
	"attempt to index a nil value (field 'upvalues') in main chunk",
	"stack traceback: [C]: in function 'loadstring'",
	"Layer 3 payload rejected: checksum mismatch 0xDEADBEEF",
	"vm_dispatch[0x2A]: handler table desynchronised",
	"deobfuscation failed: register window collapsed at pc 2048",
	"anti-debug: RDTSC delta too small, bailing out",
}

local function baitLine()
	local line = BAIT_LINES[math.random(1, #BAIT_LINES)]
	--> Randomise the numbers so a scanner cannot match one literal string.
	--> Randomise numbers without ever re-processing a value that was already
	--> rewritten. Hex literals are stored, their slots become digit-free
	--> sentinels, plain integers are randomised, and the sentinels are then
	--> filled back in. Order matters: filling before randomising would let the
	--> digit pass rewrite the hex we just produced.
	local hexDone = {}
	line = line:gsub("0x%x+", function()
		hexDone[#hexDone + 1] = string.format("0x%X", math.random(0x1000, 0xFFFF))
		return "\1H\2"
	end)
	line = line:gsub("%f[%d]%d+", function(n)
		return tostring(math.random(1, tonumber(n) + 3))
	end)
	local slot = 0
	line = line:gsub("\1H\2", function()
		slot = slot + 1
		return hexDone[slot] or "0x1"
	end)
	return line
end

--> A decoy statement that looks like a real obfuscator stage. It must parse,
--> which is all we need: the gate prevents it from ever running. Shapes are
--> typical VM/string-decrypt fragments so a reader cannot dismiss them.
local function decoyCluster(depth, tag)
	local blocks = {}

	--> String decryptor lookalike: a byte array walked through a keyed XOR.
	local arr = {}
	for i = 1, math.random(6, 12) do
		arr[i] = math.random(0, 255)
	end
	local key = math.random(1, 255)
	blocks[#blocks + 1] = string.format(
		"local %s_s=...;local %s_t={%s};for %s_i=1,#%s_t do %s_t[%s_i]=(%s_t[%s_i]+%d)%%256 end;",
		tag, tag, table.concat(arr, ","), tag, tag, tag, tag, tag, tag, key
	)

	--> Dispatch table lookalike.
	local ops = {}
	for i = 1, math.random(4, 7) do
		ops[i] = string.format("[0x%X]=function(self,a,b)return a%s b end", i * 3 + 1,
			({ "+", "-", "*", "%", "^" })[math.random(1, 5)])
	end
	blocks[#blocks + 1] = string.format(
		"local %s_d={%s};local function %s_v(self,op,a,b)return (%s_d[op] or error)(self,a,b)end;",
		tag, table.concat(ops, ","), tag, tag
	)

	--> Instruction stream lookalike.
	local prog = {}
	for i = 1, math.random(5, 10) do
		prog[i] = string.format("{\"%s\",%d,%d}", ({ "LOADK", "ADD", "CALL", "RET", "GETTAB", "JMP" })[math.random(1, 6)],
			math.random(0, 255), math.random(0, 255))
	end
	blocks[#blocks + 1] = string.format(
		"local %s_p={%s};local %s_c=0;",
		tag, table.concat(prog, ","), tag
	)

	--> A "layer 2/3 entry point" so the block reads like a real stage boundary.
	blocks[#blocks + 1] = string.format(
		"local function %s_entry(...)local %s_a={...};return #%s_a end;",
		tag, tag, tag
	)

	if depth > 1 then
		blocks[#blocks + 1] = decoyCluster(depth - 1, tag .. "_" .. math.random(11, 99))
	end

	return table.concat(blocks, "")
end

function Palette:init() end

--> Build one fully formed decoy unit. The gate is evaluated first, so the
--> cluster inside `if false-ish` never executes; `and` short-circuits.
function Palette:buildDecoy(index)
	local tag = "_d" .. RandomStrings.randomString()
	local layer = index + 1
	--> The gate must be FALSE without any chance of erroring, because the body
	--> behind it is fully formed decoy code that must never run. Comparing two
	--> different literals is evaluated by the VM in a single step and cannot be
	--> optimised away by an interpreter that does not fold constants.
	local gate = string.format("%d<%d", math.random(2, 9), 1)

	local cluster = decoyCluster(self.Intensity or 2, tag)

	--> Opening bait comment makes the layer look like a real stage header.
	local header = "-- " .. zalgo("layer " .. layer .. " payload", 3) .. "\n"

	--> The decoy is a dead branch of a real-looking loader. Lua evaluates the
	--> condition before entering the body, and the body is never entered, so the
	--> decoy costs one comparison at runtime and nothing else.
	local body = string.format(
		"%sdo local %s_ok=(%s) if %s_ok then %s local %s_ready=true end end\n",
		header, tag, gate, tag, cluster, tag
	)

	return body
end

--> Text-level decoration. Comments never survive the parser, so noise has to
--> be added to the emitted string. Everything here is a comment: it cannot
--> change a single bytecode, and it is skipped by every Lua/Luau tokenizer.
--> Split on newlines without relying on a pattern class that would also match
--> other separators.
local function splitLines(text)
	local out = {}
	local start = 1
	while true do
		local at = text:find("\n", start, true)
		if not at then
			out[#out + 1] = text:sub(start)
			break
		end
		out[#out + 1] = text:sub(start, at - 1)
		start = at + 1
	end
	return out
end

function Palette.decorate(text, settings)
	local intensity = tonumber(settings.Intensity) or 2
	if intensity < 1 then intensity = 1 elseif intensity > 3 then intensity = 3 end

	local out = {}

	if settings.Bait == true then
		--> A fake failure report sitting at the very top. A reverse engineer who
		--> dumps the script sees "luraph layer 2" before the actual code, and a
		--> model asked to trace it will usually start in the wrong place.
		local lines = {}
		for i = 1, math.random(3, 6) do
			lines[#lines + 1] = "-- " .. baitLine()
		end
		out[#out + 1] = table.concat(lines, "\n") .. "\n"
	end

	if settings.Noise == true then
		local marks = (intensity == 3) and 6 or ((intensity == 1) and 2 or 4)
		--> Header smear: a stack trace rendered as unreadable zalgo. Plain "--"
		--> comments are used everywhere so the output never grows a long-bracket
		--> block, which some scanners treat as a tool fingerprint.
		local head = {}
		head[#head + 1] = "-- " .. zalgo("load sequence aborted", marks)
		for i = 1, math.random(3, 7) do
			head[#head + 1] = "-- " .. zalgo(baitLine(), marks)
		end
		out[#out + 1] = table.concat(head, "\n") .. "\n"
	end

	if #out == 0 then
		return text
	end

	local prefix = table.concat(out)

	if settings.Noise == true then
		--> Interleave smeared comments between top-level statements. This must
		--> happen at line starts only: a ";" can live inside a string literal,
		--> and a comment injected there would corrupt it. The emitted code keeps
		--> each top-level statement on its own line, so a line start is a safe
		--> boundary and a comment there can never end a statement.
		local marks = (intensity == 3) and 5 or 3
		local lines = {}
		for _, line in ipairs(splitLines(text)) do
			lines[#lines + 1] = line
			--> Sprinkle a smear every few lines; not every line, or the file
			--> would balloon for no extra confusion.
			if math.random(1, 5) == 1 then
				lines[#lines + 1] = "-- " .. zalgo(baitLine(), marks)
			end
		end
		return prefix .. table.concat(lines, "\n")
	end

	return prefix .. text
end

function Palette:apply(ast, pipeline)
	if pipeline and pipeline.PrettyPrint then
		return ast
	end

	local decoyCount = math.floor(tonumber(self.Decoys) or 0)
	if decoyCount <= 0 then
		--> Nothing to inject into the AST: Noise and Bait are applied to the
		--> emitted text by the pipeline via Palette.decorate.
		return ast
	end

	local units = {}
	for i = 1, decoyCount do
		units[#units + 1] = self:buildDecoy(i)
	end
	local source = table.concat(units, "\n")

	local Parser = require("prometheus.parser")
	local Enums = require("prometheus.enums")
	local Logger = require("logger")

	local parsed
	local ok, err = pcall(function()
		parsed = Parser:new({ LuaVersion = Enums.LuaVersion.Lua51 }):parse(source)
	end)
	if not ok or not parsed then
		--> Never let decoration break a build.
		Logger:warn("Obfuscation Palette: dropping decoys because they did not parse: " .. tostring(err))
		return ast
	end

	for _, statement in ipairs(parsed.body.statements) do
		if statement.body and statement.body.scope and ast.body.scope then
			statement.body.scope:setParent(ast.body.scope)
		end
		table.insert(ast.body.statements, 1, statement)
	end

	return ast
end

return Palette
