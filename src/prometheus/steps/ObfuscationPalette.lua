local Step = require("prometheus.step")
local RandomStrings = require("prometheus.randomStrings")

local Palette = Step:extend()
Palette.Description =
	"Injects decoy obfuscation layers that a real client skips in a single comparison."
Palette.Name = "Obfuscation Palette"

Palette.SettingsDescriptor = {
	Decoys = {
		type = "number",
		default = 0,
		description = "How many decoy layers to emit. Each one looks like a full obfuscator "
			.. "stage but is gated behind a comparison a healthy client always fails.",
	},
	Intensity = {
		type = "number",
		default = 2,
		description = "How much decoy code is generated: 1 (light), 2 (default), 3 (heavy).",
	},
}

local BAIT_LINES = {
	"Failed to load layer 2: invalid signature",
	"VmError: opcode out of range at pc",
	"decrypt: could not rebuild constant pool",
	"instruction limit exceeded at chunk",
	"attempt to index a nil value field upvalues in main chunk",
	"stack traceback C in function loadstring",
	"Layer 3 payload rejected: checksum mismatch",
	"vm_dispatch: handler table desynchronised",
	"deobfuscation failed: register window collapsed at pc",
	"anti-debug: RDTSC delta too small, bailing out",
}

local function baitText()
	local line = BAIT_LINES[math.random(1, #BAIT_LINES)]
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

local function decoyCluster(depth, tag)
	local blocks = {}

	local arr = {}
	for i = 1, math.random(6, 12) do
		arr[i] = math.random(0, 255)
	end
	local key = math.random(1, 255)
	--> separator must be a comma: the unparser may write ";" between table
	--> items, and a mixed "a,b;c" list would split into the wrong elements.
	blocks[#blocks + 1] = string.format(
		"local %s_s=...;local %s_t={%s};for %s_i=1,#%s_t do %s_t[%s_i]=(%s_t[%s_i]+%d)%%256 end;",
		tag, tag, table.concat(arr, ","), tag, tag, tag, tag, tag, tag, key
	)

	local ops = {}
	for i = 1, math.random(4, 7) do
		ops[i] = string.format("[0x%X]=function(self,a,b)return a%s b end", i * 3 + 1,
			({ "+", "-", "*", "%", "^" })[math.random(1, 5)])
	end
	blocks[#blocks + 1] = string.format(
		"local %s_d={%s};local function %s_v(self,op,a,b)return (%s_d[op] or error)(self,a,b)end;",
		tag, table.concat(ops, ","), tag, tag
	)

	--> The unparser may emit ";" between table items, and inside a list that
	--> terminates the current element instead of separating fields. Building
	--> each instruction as its own indexed table keeps the shape identical
	--> whatever separator the unparser chooses.
	local prog = {}
	for i = 1, math.random(5, 10) do
		prog[i] = string.format("[%d]={[1]=\"%s\",[2]=%d,[3]=%d}", i,
			({ "LOADK", "ADD", "CALL", "RET", "GETTAB", "JMP" })[math.random(1, 6)],
			math.random(0, 255), math.random(0, 255))
	end
	blocks[#blocks + 1] = string.format(
		"local %s_p={%s};local %s_c=0;",
		tag, table.concat(prog, ","), tag
	)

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

function Palette:buildDecoy(index)
	local tag = "_d" .. RandomStrings.randomString()
	local layer = index + 1
	local gate = string.format("%d<%d", math.random(2, 9), 1)
	local cluster = decoyCluster(self.Intensity or 2, tag)

	--> A plain single-quoted literal: the bait text is generated from a fixed
	--> table with no quote characters, so it needs no escaping. string.format
	--> with %q would inject a backslash-newline, which is not valid Lua.
	--> Strip quotes: the note is wrapped in single quotes, so a stray ' inside
	--> the bait text (from "field 'upvalues'") would terminate the literal.
	local safe = baitText():gsub("[%[%]\"']", "")
	local note = "'" .. safe .. " layer " .. layer .. "'"
	local body = string.format(
		"do local %s_ok=(%s) if %s_ok then %s local %s_run=%s local %s_ready=true end end\n",
		tag, gate, tag, cluster, tag, note, tag
	)

	return body
end

function Palette:apply(ast, pipeline)
	if pipeline and pipeline.PrettyPrint then
		return ast
	end

	local decoyCount = math.floor(tonumber(self.Decoys) or 0)
	if decoyCount <= 0 then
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
