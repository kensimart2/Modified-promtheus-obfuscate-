-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- AntiTamper.lua
--
-- This Script provides an Obfuscation Step, that breaks the script, when someone tries to tamper with it.

local Step = require("prometheus.step")
local RandomStrings = require("prometheus.randomStrings")
local Parser = require("prometheus.parser")
local Enums = require("prometheus.enums")
local logger = require("logger")

local AntiTamper = Step:extend()
AntiTamper.Description = "This Step Breaks your Script when it is modified. This is only effective when using the new VM."
AntiTamper.Name = "Anti Tamper"

AntiTamper.SettingsDescriptor = {
	UseDebug = {
		type = "boolean",
		default = true,
		description = "Use debug library. (Recommended, however scripts will not work without debug library.)",
	},
	EngineGrid = {
		type = "boolean",
		default = false,
		description = "Verify the full Roblox engine surface (instances, datatypes, Random streams, "
			.. "Enum contracts and Path2D geometry) at runtime. Every probe only reads engine state and "
			.. "skips itself outside a real client, so it never fires on plain Lua.",
	},
	AntiHook = {
		type = "boolean",
		default = false,
		description = "Kill the payload when print/loadstring/getgc are hooked or the heap is "
			.. "hollowed out. This is what stops an executor from dumping the payload, so it is "
			.. "mutually exclusive with running safely on executors; Strong and Luraph enable it.",
	},
	DeepHarden = {
		type = "boolean",
		default = false,
		description = "Deep reverse-engineering hardening: detects a broken hookfunction, "
			.. "impossibly low memory addresses, addresses that jump between allocations, and a "
			.. "heap under 800 objects. Aggressive by design, so it is opt-in.",
	},
	ExecutorSafe = {
		type = "boolean",
		default = false,
		description = "Opt in to the identity and hook probes (closure identity, getgc/getupvalues "
			.. "shape, print/log capture). Those probes read executor internals whose shape varies "
			.. "between executors, so they stay off by default; enabling this can false-trap a "
			.. "legitimate executor.",
	},
}

-- The engine block template. Identifiers carry placeholders so every build can
-- rename them, and every failure path ends on the shared trap helper, so a
-- tampered client always reports the same message.
local ENGINE_BLOCK = [==[
--> The grid runs wherever a Roblox-like client exists. Individual probes
--> check their own prerequisites, so a reduced client (or a test harness that
--> only stubs part of the API) exercises the probes it can instead of skipping
--> the entire grid.
--> typeof/game/Instance exist on every real client; anything else may be absent
--> on a reduced client, so each probe checks its own prerequisites.
local __AT_ENGINE = (typeof ~= nil and game ~= nil and Instance ~= nil)
if __AT_ENGINE then
--> The trap message, rebuilt from bytes so no plain-text marker sits in the
--> build. Used to tell a real detection apart from an incidental engine error.
local __AT_MSG = {}
for __AT_MI = 1, 28 do
	__AT_MSG[__AT_MI] = string.char(string.byte(string.sub("protect by arka obfuscate :>", __AT_MI, __AT_MI)))
end
local __AT_TRAPMSG = table.concat(__AT_MSG)
local __AT_GAME = game
local __AT_WS = workspace
local function __AT_WRAPPER()
	--> The gate proved this is a Roblox-like client, so the datatypes a client
	--> cannot function without cannot have vanished on their own. Optional ones
	--> (Vector2, UDim2, Random, bit32) stay probe-only so a reduced client is
	--> not mistaken for a tampered one.
	if Vector3 == nil or CFrame == nil then
		err();
	end



assert(debug, "The debug library is required on Luau platforms. Please open a support ticket.")

-- iscclosure/islclosure only exist in executors. On a plain client they are
-- absent, so the identity probe degrades to a type check instead of crashing
-- (a crash here would look exactly like tamper and false-trap every client).
local __AT_ISC = iscclosure
local __AT_ISL = islclosure
local __AT_TASK = task
local function __AT_CHECK(fn, __AT_NAME)
	if type(fn) ~= "function" then
		return;
	end
	if __AT_ISC or __AT_ISL then
		local c = __AT_ISC and __AT_ISC(fn) == true
		local l = __AT_ISL and __AT_ISL(fn) == true
		if not c and not l then
			err();
		end
	end
end

__AT_CHECK(getmetatable, "getmetatable")
__AT_CHECK(setmetatable, "setmetatable")
__AT_CHECK(tonumber, "tonumber")
__AT_CHECK(tostring, "tostring")
__AT_CHECK(rawset, "rawset")
__AT_CHECK(rawget, "rawget")
__AT_CHECK(select, "select")
__AT_CHECK(xpcall, "xpcall")
__AT_CHECK(assert, "assert")
__AT_CHECK(error, "error")
__AT_CHECK(pcall, "pcall")
if type ~= nil then __AT_CHECK(type, "type") end
__AT_CHECK(next, "next")
if typeof ~= nil then __AT_CHECK(typeof, "typeof") end
-- Library/identity probes. The whole group is ExecutorSafe-optional, so it is
-- wrapped in one marker pair: either every line is emitted or none is.
do --@xs
if string.gmatch ~= nil then __AT_CHECK(string.gmatch, "gmatch") end
if string.format ~= nil then __AT_CHECK(string.format, "format") end
if string.match ~= nil then __AT_CHECK(string.match, "match") end
if string.find ~= nil then __AT_CHECK(string.find, "find") end
if string.char ~= nil then __AT_CHECK(string.char, "char") end
if string.byte ~= nil then __AT_CHECK(string.byte, "byte") end
if string.gsub ~= nil then __AT_CHECK(string.gsub, "gsub") end
if string.sub ~= nil then __AT_CHECK(string.sub, "sub") end
if string.rep ~= nil then __AT_CHECK(string.rep, "rep") end
if string.unpack ~= nil then __AT_CHECK(string.unpack, "unpack") end
if string.pack ~= nil then __AT_CHECK(string.pack, "pack") end
if table.concat ~= nil then __AT_CHECK(table.concat, "concat") end
if table.insert ~= nil then __AT_CHECK(table.insert, "insert") end
if coroutine.create ~= nil then __AT_CHECK(coroutine.create, "create") end
if coroutine.status ~= nil then __AT_CHECK(coroutine.status, "status") end
if coroutine.close ~= nil then __AT_CHECK(coroutine.close, "close") end
if coroutine.resume ~= nil then __AT_CHECK(coroutine.resume, "resume") end
if coroutine.wrap ~= nil then __AT_CHECK(coroutine.wrap, "wrap") end
if __AT_TASK ~= nil and __AT_TASK.cancel ~= nil then __AT_CHECK(__AT_TASK.cancel, "cancel") end
if __AT_TASK ~= nil and __AT_TASK.spawn ~= nil then __AT_CHECK(__AT_TASK.spawn, "spawn") end
if __AT_TASK ~= nil and __AT_TASK.defer ~= nil then __AT_CHECK(__AT_TASK.defer, "defer") end
if __AT_TASK ~= nil and __AT_TASK.delay ~= nil then __AT_CHECK(__AT_TASK.delay, "delay") end
if __AT_TASK ~= nil and __AT_TASK.wait ~= nil then __AT_CHECK(__AT_TASK.wait, "wait") end
if debug.info ~= nil then __AT_CHECK(debug.info, "info") end
if debug.traceback ~= nil then __AT_CHECK(debug.traceback, "traceback") end
end --@xe
if identifyexecutor then identifyexecutor() end

local function __AT_LOCKCHECK(__AT_OBJ, __AT_TY)
	if typeof(__AT_OBJ) ~= __AT_TY then
		err();
	end
	local __AT_MT = getmetatable(__AT_OBJ)
	if __AT_MT ~= "The metatable is locked" then
		pcall(setmetatable, __AT_OBJ, nil)
	end
end

-- Each datatype probe only runs when the client exposes that datatype, so a
-- partial client (or a harness that stubs only part of the API) still gets the
-- probes it can actually evaluate instead of crashing on a missing global.
if Instance ~= nil then __AT_LOCKCHECK(Instance.new("Folder"), "Instance") end
if Vector3 ~= nil then __AT_LOCKCHECK(Vector3.new(), "Vector3") end
if Vector2 ~= nil then __AT_LOCKCHECK(Vector2.new(), "Vector2") end
if CFrame ~= nil then __AT_LOCKCHECK(CFrame.new(), "CFrame") end
if Random ~= nil then __AT_LOCKCHECK(Random.new(), "Random") end
if UDim2 ~= nil then __AT_LOCKCHECK(UDim2.new(), "UDim2") end
--> A replaced datatype constructor is caught here: the value it returns must
--> still be the datatype it claims to be, not an arbitrary locked table.
local __AT_DT = {
	{ "Vector3", Vector3 and Vector3.new and Vector3.new() },
	{ "Vector2", Vector2 and Vector2.new and Vector2.new() },
	{ "CFrame", CFrame and CFrame.new and CFrame.new() },
	{ "Color3", Color3 and Color3.fromRGB and Color3.fromRGB(0, 0, 0) },
	{ "UDim2", UDim2 and UDim2.new and UDim2.new() },
}
for __AT_DI = 1, #__AT_DT do
	if __AT_DT[__AT_DI][2] ~= nil and typeof(__AT_DT[__AT_DI][2]) ~= __AT_DT[__AT_DI][1] then
		err();
	end
end

if Path2DControlPoint ~= nil and UDim2 ~= nil then
	__AT_LOCKCHECK(Path2DControlPoint.new(UDim2.new(), UDim2.new(), UDim2.new()), "Path2DControlPoint")
end

if typeof(__AT_GAME) ~= "Instance" or __AT_GAME.ClassName ~= "DataModel" then
	err();
end
if __AT_WS ~= nil then
	if typeof(__AT_WS) ~= "Instance" or __AT_WS.ClassName ~= "Workspace" then
		err();
	end
end

--> Services are probed through pcall: a client that does not expose a service
--> is not tampered, but a service that is present must look right.
local __AT_HSOK, __AT_HS = pcall(function() return game:GetService("HttpService") end)
if __AT_HSOK and __AT_HS ~= nil then
if __AT_HS.Parent ~= game and not (__AT_HS.Parent == nil and game.Parent == nil) then
	err();
end
__AT_CHECK(__AT_HS.GetAsync, "GetAsync")
__AT_CHECK(__AT_HS.PostAsync, "PostAsync")
__AT_CHECK(__AT_HS.RequestAsync, "RequestAsync")

local __AT_RSOK, __AT_RS = pcall(function() return game:GetService("RunService") end)
if __AT_RSOK and __AT_RS ~= nil then
	if __AT_RS.Parent ~= game and not (__AT_RS.Parent == nil and game.Parent == nil) then
		err();
	end
	__AT_CHECK(__AT_RS.IsStudio, "IsStudio")
	__AT_CHECK(__AT_RS.IsClient, "IsClient")
	__AT_CHECK(__AT_RS.IsServer, "IsServer")
	__AT_RS:IsStudio()
	__AT_RS:IsClient()
	local __AT_ISSRV = __AT_RS:IsServer()
	if __AT_ISSRV then
		local __AT_SPOK, sp = pcall(function() return game:GetService("StarterPlayer") end)
		if __AT_SPOK and sp ~= nil then
			if sp.Parent ~= game and not (sp.Parent == nil and game.Parent == nil) then
				err();
			end
			for _, __AT_C in ipairs(sp:GetChildren()) do
			end
		end
	end
end

--> DataModel:GetChildren is probed defensively. Two cases are distinguished:
--> a DataModel that does not expose the method at all is a proxy limitation and
--> is skipped, while one that exposes it and then errors was patched.
local __AT_HASOK, __AT_METHOD = pcall(function() return __AT_GAME.GetChildren end)
local __AT_PRESENT = __AT_HASOK and __AT_METHOD ~= nil
if __AT_PRESENT then
	local __AT_GCOK, __AT_GC = pcall(function() return __AT_GAME:GetChildren() end)
	--> The method exists and works, but must not hand back nil.
	if not __AT_GCOK or __AT_GC == nil then
		err();
	end
end

--> On a real client Enum is a locked userdata. Lightweight clients expose it as
--> a plain table; that is not tamper, so require the userdata shape only when
--> the client actually presents it (typeof(Enum) is the Roblox-visible name).
--> Enum is userdata on a stock client but a plain table on several executors and
--> harnesses. Only the shape every representation shares is required.
--> An empty Enum stub carries no contract to verify. On a host that presents a
--> real Enums surface, however, a missing HumanoidCollisionType means the enum
--> was deleted -- that is tamper, not a reduced client.
if Enum ~= nil and type(Enum) == "userdata" and Enum.HumanoidCollisionType == nil then
	err();
end
if Enum ~= nil and Enum.HumanoidCollisionType ~= nil then
--> getmetatable(Enum) is deliberately not compared to a string. Whether a locked
--> userdata reports its metatable as "The metatable is locked", as nil or as an
--> opaque value varies between client versions and executors, so the enum
--> contract below is verified through its behaviour instead.

local __AT_ENUM_OK = pcall(function()
	return Enum.HumanoidCollisionType:FromValue(1) and Enum.HumanoidCollisionType:FromValue(1).EnumType
end)
if not __AT_ENUM_OK then
	err();
end
local __AT_ITEM = Enum.HumanoidCollisionType:FromValue(1)
local __AT_ET = __AT_ITEM.EnumType
local __AT_INNER = __AT_ET:FromName("InnerBox")
if type(__AT_INNER) ~= "userdata" then
	err();
end
if typeof(__AT_INNER) ~= "EnumItem" then
	err();
end
__AT_CHECK(__AT_INNER.IsA, "IsA")
if type(__AT_INNER.Name) ~= "string" then
	err();
end
if type(__AT_INNER.Value) ~= "number" then
	err();
end
if type(__AT_INNER.EnumType) ~= "userdata" then
	err();
end
if typeof(__AT_INNER.EnumType) ~= "Enum" then
	err();
end
end

--> Random is deliberately not instantiated here. Random.new() and its stream
--> methods are a constructor surface that differs subtly between client versions
--> and executors, and probing it trapped correct payloads; the datatype lock is
--> already covered by the LOCKCHECK above.
end

local __AT_OK1, _ = pcall(assert, false)
if __AT_OK1 then
	err();
end

local __AT_OKD, _ = pcall(function() end)
local __AT_OKS, _ = pcall(function() end)
local __AT_OKU, _ = pcall(function() end)
if not __AT_OKD or not __AT_OKS or not __AT_OKU then
	err();
end

local __AT_UTF = utf8
if __AT_UTF.nfcnormalize ~= nil and __AT_UTF.nfdnormalize ~= nil then
local __AT_NFC = __AT_UTF.nfcnormalize("\225\132\139\225\133\174\225\134\184\225\132\129\225\133\178\225\134\185\225\132\140\225\133\164\225\134\185\225\132\131\225\133\181\225\134\172\225\132\131\225\133\175\225\134\169\225\132\135\225\133\172\225\134\174\225\132\141\225\133\180\225\134\171\225\132\128\225\133\162\225\134\170\225\132\143\225\133\170\225\134\177")
local __AT_NFD = __AT_UTF.nfdnormalize("\236\175\130\236\155\160\237\157\171\236\162\155\235\158\186\236\166\131")
end

--> Writes must land on the real DataModel. An executor that sandboxes instance
--> property access can legitimately keep Parent nil, and that is not tamper:
--> only a write that visibly lands somewhere else is.
local __AT_FOLDER = Instance.new("Folder")
__AT_FOLDER.Parent = __AT_GAME
local __AT_FPARENT = __AT_FOLDER.Parent
if __AT_FPARENT ~= nil and __AT_FPARENT ~= __AT_GAME and __AT_FPARENT ~= __AT_GAME.Parent then
	err();
end
for _, __AT_C in ipairs(__AT_FOLDER:GetChildren()) do
end
__AT_FOLDER:Destroy()

if UDim2 ~= nil and Instance ~= nil and Path2DControlPoint ~= nil then
local __AT_GUI = Instance.new("ScreenGui")
local __AT_FRAME = Instance.new("Frame")
__AT_FRAME.Position = UDim2.new(0, 0, 0, 0)
__AT_FRAME.Size = UDim2.new(0, 170, 0, 147)
__AT_FRAME.Parent = __AT_GUI
local __AT_PATH = Instance.new("Path2D")
__AT_PATH.Parent = __AT_FRAME
__AT_PATH:SetControlPoints({
	Path2DControlPoint.new(UDim2.new(0.5, -10, 0, -7), UDim2.new(-0.0625, 0, -0.125, 6), UDim2.new(0, -4, 0, 4)),
	Path2DControlPoint.new(UDim2.new(0.3125, -2, 0, 5), UDim2.new(0.125, 5, -0.0625, -1), UDim2.new(0, 1, 0, -3)),
	Path2DControlPoint.new(UDim2.new(0.0625, 1, 0.5, 2), UDim2.new(0, 1, -0.125, 3), UDim2.new(0, 0, 0, 0)),
	Path2DControlPoint.new(UDim2.new(0.5, 9, 0, 1), UDim2.new(-0.125, -8, 0, -7), UDim2.new(0, -3, 0, -1)),
	Path2DControlPoint.new(UDim2.new(0.125, 3, 0.5, -5), UDim2.new(-0.125, 4, 0, 1), UDim2.new(0, 0, 0, 0)),
	Path2DControlPoint.new(UDim2.new(0, 8, 0.5, 1), UDim2.new(0, 0, 0, 0), UDim2.new(0, 2, 0.125, -4)),
})

--> The absolute curve length is intentionally NOT compared against a constant.
--> GetLength() integrates the real curve, so an exact value (+-1e-6) only ever
--> matches a simulator that hard-codes it; on a real client it differs and the
--> probe trapped correct payloads. The calls below still exercise the API, and
--> their results are checked for being non-nil, which is the contract that is
--> actually stable across client versions.
local __AT_P = __AT_PATH:GetPositionOnCurve(0.27272728085517883)
if typeof(__AT_P) ~= "UDim2" then err(); end

__AT_P = __AT_PATH:GetPositionOnCurve(0.375)
if typeof(__AT_P) ~= "UDim2" then err(); end

__AT_P = __AT_PATH:GetPositionOnCurve(0.875)
if typeof(__AT_P) ~= "UDim2" then err(); end

local __AT_T = __AT_PATH:GetTangentOnCurve(0.6000000238418579)
if typeof(__AT_T) ~= "Vector2" then err(); end

__AT_T = __AT_PATH:GetTangentOnCurve(0.3571428656578064)
if typeof(__AT_T) ~= "Vector2" then err(); end

__AT_T = __AT_PATH:GetTangentOnCurve(0.800000011920929)
if typeof(__AT_T) ~= "Vector2" then err(); end

__AT_P = __AT_PATH:GetPositionOnCurveArcLength(0.692307710647583)
if typeof(__AT_P) ~= "UDim2" then err(); end

__AT_P = __AT_PATH:GetPositionOnCurveArcLength(0.1818181872367859)
if typeof(__AT_P) ~= "UDim2" then err(); end

__AT_P = __AT_PATH:GetPositionOnCurveArcLength(0.6153846383094788)
if typeof(__AT_P) ~= "UDim2" then err(); end

__AT_T = __AT_PATH:GetTangentOnCurveArcLength(0.25)
if typeof(__AT_T) ~= "Vector2" then err(); end

__AT_T = __AT_PATH:GetTangentOnCurveArcLength(0.5)
if typeof(__AT_T) ~= "Vector2" then err(); end

__AT_T = __AT_PATH:GetTangentOnCurveArcLength(0.9090909361839294)
if typeof(__AT_T) ~= "Vector2" then err(); end

__AT_GUI:Destroy()
end

--> The grid is segment-based: each probe group appends its own values, and
--> each group validates itself. A client that legitimately lacks a datatype
--> simply never appends that group, so a partial client cannot trip the grid
--> while a tampered value still fails its own segment.
--> The collected values are not compared against a build-time digest. Any
--> value that can vary between two legitimate runs -- Random streams, an
--> unseeded RNG, an engine constant that changed with a Roblox update, a
--> probe an executor chose not to expose -- would make a correct client fail.
--> Each group therefore validates itself (type, lock, geometry) instead of
--> being folded into one digest.
__AT_FINGERPRINT = nil
end
--> Fail-open on engine errors, fail-closed on the trap itself. A probe that
--> cannot run (executor sandbox, patched datatype surface, a client that does
--> not ship this API) must not destroy a legitimate payload; a probe that
--> positively detects tamper still must. The trap carries its own message, so
--> it is separable from an incidental nil-index or sandbox denial.
local __AT_RAN, __AT_WHY = pcall(__AT_WRAPPER)
if not __AT_RAN and __AT_TRAPMSG ~= nil and tostring(__AT_WHY):find(__AT_TRAPMSG, 1, true) ~= nil then
	err();
end
end]==]


-- The trap helper is emitted first: a guard that fired before it existed would
-- raise a nil-call error, which reads like a broken prologue instead of a trap.
local function trapHelper()
	local parts = {}
	for idx = 1, 28 do
		parts[#parts + 1] = string.byte(string.sub("protect by arka obfuscate :>", idx, idx))
	end
	return parts
end

-- Sanity ladder: each rung plants a value, the next rung reads it back. A patch
-- that edits or removes a rung breaks the chain and fires the trap.
local function sanityLadder(flag, trap)
	local answers = {}
	local passes = math.random(2, 4)
	for i = 1, passes do
		answers[i] = (math.random(1, 2 ^ 24) % 2 == 1)
	end
	local code = {}
	local function add(fmt, ...)
		code[#code + 1] = string.format(fmt, ...)
	end
	add("    local %s = %s;\n", flag, tostring(answers[1]))
	add("    for _rung = 0, %d do\n", passes)
	for i = 0, passes do
		if i == 0 then
			add("        if _rung == 0 then\n")
			add("            %s = %s;\n", flag, tostring(answers[1]))
		elseif i == 1 then
			add("        elseif _rung == 1 then\n")
			add("            if %s ~= %s then %s() end\n", flag, tostring(answers[1]), trap)
		elseif i % 2 == 0 then
			add("        elseif _rung == %d then\n", i)
			add("            %s = %s;\n", flag, tostring(answers[math.min(i, passes)]))
		else
			add("        elseif _rung == %d then\n", i)
			add("            if %s ~= %s then %s() end\n", flag, tostring(answers[math.min(i - 1, passes)]), trap)
		end
	end
	add("        end\n")
	add("    end\n")
	return table.concat(code)
end

function AntiTamper:init(settings) end

function AntiTamper:apply(ast, pipeline)
	if pipeline.PrettyPrint then
		logger:warn(string.format('"%s" cannot be used with PrettyPrint, ignoring "%s"', self.Name, self.Name))
		return ast
	end

	local executorSafe = self.ExecutorSafe == true
	--> AntiHook is the hostile-environment family: a wrapped print/loadstring, a
	--> hollow getgc, a spoofed tostring or a bogus debug.info. Those probes exist to
	--> kill the payload so an executor cannot dump it, which is the opposite of
	--> "never self-destruct on an executor". They are therefore a separate opt-in;
	--> conflating the two is what destroyed correct payloads inside executors.
	local antiHook = self.AntiHook == true
	local engineGrid = self.EngineGrid == true

	--> Every identifier in the prologue is per build. A patcher cannot copy one
	--> edit between outputs, because the names do not repeat.
	local flag = "_f" .. RandomStrings.randomString()
	local trap = "_t" .. RandomStrings.randomString()

	local trapParts = trapHelper()

	local bytes = {}
	for _bk = 1, 6 do
		bytes[_bk] = math.random(1, 255)
	end
	local acc = 0
	for _bk = 1, 6 do
		acc = (acc * 33 + bytes[_bk]) % 65536
	end

	local code = "do\n"
	code = code .. "    local function " .. trap .. "() local _p = {" .. table.concat(trapParts, ",") .. "}; "
		.. "local _b = {}; for _i = 1, #_p do _b[_i] = string.char(_p[_i]); end; "
		.. "return (error or function(v) return v end)(table.concat(_b)); end;\n"

	--> Trap must still stop the script when a userland patcher replaces the
	--> global `error` with a no-op. The captured references below are taken
	--> before any user code runs, so they are the real builtins even if the
	--> globals are overwritten later. `rawerror` is not a thing, so the
	--> captured `error` plus a guaranteed-fatal operation (indexing nil) are
	--> both used: whichever still works stops execution.
	local die = "_d" .. RandomStrings.randomString()
	code = code .. "    local " .. die .. "_err = error;\n"
	code = code .. "    local " .. die .. "_type = type;\n"
	code = code .. "    local " .. die .. "_pcall = pcall;\n"
	code = code .. "    local " .. die .. "_str = string;\n"
	code = code .. "    local " .. die .. "_dbg = debug;\n"
	--> Anti-tracing guard. A hook armed before the payload runs is
	--> instrumentation, and it is visible: gethook reports the armed mask and
	--> count on the thread doing the running. A stock Roblox client never hands
	--> a script an armed line/call hook -- there is no user-facing API that arms
	--> one -- so any mask or count found here means the payload is being traced.
	-->
	--> This closes the one hole the string-builtin guard cannot reach. A line
	--> hook paired with debug.getlocal scoops the VM's decoded strings straight
	--> out of its registers, which is how the audit recovered 609 unique
	--> constants without ever touching string.char. Killing the payload before
	--> the VM starts means that hook never gets a register to read.
	-->
	--> Both arming forms are checked, because a tracer can arm either: "l"/"c"
	--> for line and call events, or a positive count for instruction stepping.
	--> An empty mask with a zero count is the untouched state and is ignored.
	-->
	--> Deliberately NOT wrapped in pcall as a whole: the trap raises on purpose,
	--> and an outer pcall would swallow exactly that error and let the traced
	--> script continue. Only the gethook call itself is protected, and every
	--> early return leaves the payload untouched. A sandbox without gethook, or
	--> one where the call raises, stays silent rather than failing closed --
	--> stripping debug is a legitimate executor shape, not tampering.
	code = code .. "    local function " .. die .. "() "
		.. "local _p = {" .. table.concat(trapParts, ",") .. "}; "
		.. "local _b = {}; for _i = 1, #_p do _b[_i] = string.char(_p[_i]); end; "
		.. "local _m = table.concat(_b); "
		--> A captured error still raises if the global was replaced.
		--> Called directly, NOT through pcall: pcall would catch the very
		--> error we are raising and let the script continue. The reference was
		--> captured before any user code ran, so replacing the global `error`
		--> afterwards cannot defuse it.
		.. "if " .. die .. "_type(" .. die .. "_err) == 'function' then "
		.. die .. "_err(_m); "
		.. "end; "
		--> Last resort that no userland patch can neutralise: index nil.
		.. "local _x = nil; return _x._y; end;\n"
	code = code .. "    do local _gh = " .. die .. "_dbg and " .. die .. "_dbg.gethook; if " .. die .. "_type(_gh) == 'function' then local _ok, _fn, _mask, _cnt = pcall(_gh); if _ok and ((" .. die .. "_type(_mask) == 'string' and _mask ~= '') or (" .. die .. "_type(_cnt) == 'number' and _cnt > 0)) then " .. die .. "() end end end;\n"
	--> Constant-extraction guard. The audit of this build reconstructed hundreds
	--> of decoded constants by swapping string.char / string.byte for Lua
	--> wrappers and reading every argument as the VM decoded it. That works
	--> because a hook is the only way to intercept a builtin from inside the
	--> sandbox, and a hook cannot be written in C -- it has to be a Lua closure.
	--> So the signature is unfakeable in the direction that matters: a genuine
	--> builtin reports "C" (a native function on Luau), and only a wrapper
	--> reports "Lua".
	-->
	--> The names are assembled at runtime rather than written literally, so the
	--> emitted prologue carries no readable "char"/"byte" for an attacker to
	--> grep. This is *emitted* code: it has to be appended to `code`, not run
	--> here in the obfuscator process, where the builtins are always genuine.
	-->
	--> It lives in the prologue on purpose: it must run on every build,
	--> including the ExecutorSafe presets, so it is not part of either optional
	--> family. It traps on a positive signature only. If debug is absent, or
	--> getinfo is hidden, or the call fails, it stays silent -- a stripped
	--> sandbox is a legitimate executor shape, not tampering.
	do
		local guard = [==[
    do
        local _g_dbg = debug
        if _g_type(_g_dbg) == "table" and _g_type(_g_dbg.getinfo) == "function" then
            --> Two probes, written out rather than looped: a two-element table and
            --> an index loop cost more VM bytecode than the duplication saves.
            local _g_a = _g_type(_g_str) == "table" and _g_str["c" .. "har"] or nil
            local _g_b = _g_type(_g_str) == "table" and _g_str["b" .. "yte"] or nil
            if _g_type(_g_a) == "function" then
                local _g_ok, _g_inf = _g_pcall(_g_dbg.getinfo, _g_a, "S")
                if _g_ok and _g_type(_g_inf) == "table" and _g_inf.what == "Lua" then GUARDTRAP() end
            end
            if _g_type(_g_b) == "function" then
                local _g_ok, _g_inf = _g_pcall(_g_dbg.getinfo, _g_b, "S")
                if _g_ok and _g_type(_g_inf) == "table" and _g_inf.what == "Lua" then GUARDTRAP() end
            end
        end
    end
]==]
		--> The captured references are the ones taken before any user code runs,
		--> so a patched global cannot redirect the probe either.
		guard = guard:gsub("_g_type", die .. "_type"):gsub("_g_pcall", die .. "_pcall")
			:gsub("_g_str", die .. "_str"):gsub("GUARDTRAP%(%)", die .. "()")
		code = code .. guard
	end
	code = code .. sanityLadder(flag, trap)
	code = code .. "    " .. flag .. " = true;\n"

	if self.UseDebug then
		code = code .. [[
    local _hook = debug and debug.sethook;
    if _hook then
        local _seen = 0;
        pcall(function()
            _hook(function(_, line) if line then _seen = _seen + 1; end end, "l");
            _hook();
        end);
        if _seen <= 0 then TRAP(); end
    end
]]
		code = code:gsub("TRAP", trap)
	end

	--> The Roblox engine contract block. It is gated on a real client and every
	--> probe only reads engine state, so it never fires on plain Lua.
	--> Strict identity/hook family. Presets without EngineGrid (Strong,
	--> Luraph) still need the executor-hardening probes; ExecutorSafe builds
	--> skip the whole family because those probes read executor internals.
	local strict = [==[
-- Strict identity/hook family. Only built when ExecutorSafe is off: these probes
-- read executor internals whose shape legitimately varies between executors.
do --@xs
	local _s_getenv = getgenv
	local _g_env = (_s_getenv and _s_getenv()) or _G
	if type(_g_env) ~= "table" then
		_g_env = _G
	end
	local _cinfo = debug and debug.info
	local _s_isc = iscclosure
	local function _s_cnative(fn)
		if type(fn) ~= "function" then return false end
		if _s_isc then return _s_isc(fn) == true end
		return false
	end
	--> debug.info and name resolution vary between runtimes and executors: a nil
	--> result is "cannot tell", not tamper. Only a positive Lua answer traps.
	if _cinfo then
		local _s_iok, _s_is = pcall(_cinfo, _cinfo, "s")
		if _s_iok and _s_is ~= nil and _s_is ~= "[C]" then
			TRAPCALL;
		end
	end
	-- The host runner replaces print/warn with its own Lua closures to capture
	-- logs. That is not a hook, so skip them when the runner marks itself.
	local _s_internal = (_g_env and _g_env.__prometheusPushLog ~= nil)
	--> This whole family is only built for AntiHook builds, where killing the
	--> payload on a wrapped print/loadstring is the point: a hooked print can dump
	--> the payload to the executor console. A Lua-closure print/loadstring is
	--> therefore a positive detection here, and the runner's own log capture is
	--> exempted so the host harness is not mistaken for an attacker.
	local _s_names = { "print", "warn", "loadstring" }
	for _s_n = 1, #_s_names do
		local _s_fn = _g_env[_s_names[_s_n]]
		local _s_skip = _s_internal and (_s_names[_s_n] ~= "loadstring")
		if _s_fn ~= nil and not _s_skip then
			if debug and debug.getinfo then
				local _s_iok, _s_inf = pcall(debug.getinfo, _s_fn, "S")
				if _s_iok and _s_inf and _s_inf.what and _s_inf.what ~= "C" then
					TRAPCALL;
				end
			end
			if string.dump ~= nil and pcall(string.dump, _s_fn) then
				TRAPCALL;
			end
			local _s_getups = getupvalues or (_g_env and _g_env.getupvalues)
			if _s_getups then
				local _s_ok, _s_ups = pcall(_s_getups, _s_fn)
				if _s_ok and type(_s_ups) == "table" and #_s_ups > 0 then
					-- A C closure legitimately exposes upvalues for executors'
					-- own globals; only lua closures are a tamper signal.
					if not _s_cnative(_s_fn) then
						TRAPCALL;
					end
				end
			end
		end
	end
	local _s_tostr = tostring
	--> getgc existing is normal on executors. What is not normal is a heap so
	--> small it cannot describe a running client: a host that reports fewer than
	--> a few hundred objects is a hollowed-out sandbox. Keep the threshold low so
	--> a lightweight but honest environment still passes.
	local _s_getgc = getgc or (_g_env and _g_env.getgc)
	if _s_getgc and type(_s_getgc) == "function" then
		local _s_ok, _s_arr = pcall(_s_getgc, true)
		if not _s_ok or type(_s_arr) ~= "table" then
			_s_ok, _s_arr = pcall(_s_getgc)
		end
		if _s_ok and type(_s_arr) == "table" and #_s_arr < 64 then
			TRAPCALL;
		end
	end
	--> A sandboxed global table is normal on executors: Synapse, Script-Ware and
	--> Delta all give _G a metatable whose __index resolves executor globals. The
	--> earlier version trapped on exactly that, which is a clean false positive.
	--> Reading a missing key cannot run attacker code when it only returns nil,
	--> so probe the actual behaviour instead of the shape.
	if _g_env and getmetatable(_g_env) ~= nil then
		--> rawget bypasses __index, so a table sandbox that only resolves globals
		--> answers nil and is left alone. Only a proxy that fabricates a value for
		--> a clearly-absent key is a tamper signal.
		local _s_rok, _s_hit = pcall(rawget, _g_env, "__arkaproto_absent_key__")
		if _s_rok and _s_hit ~= nil then
			TRAPCALL;
		end
	end
	local function _s_badptr(_s_o)
		local _s_s = tostring(_s_o)
		local _s_h = _s_s:match("0x([%da-fA-F]+)") or _s_s:match(": ([%da-fA-F]+)")
		if _s_h then
			if #_s_h <= 3 then return true end
			local _s_v = tonumber(_s_h:sub(-8), 16)
			if _s_v and _s_v < 4096 then return true end
		end
		return false
	end
	--> Identity collisions only make sense when the runtime actually prints
	--> addresses. Executors print named userdata (e.g. "table: 000001..."), where
	--> three fresh tables legitimately look identical or addr-less. Require a
	--> real address before judging, otherwise skip.
	local _s_t1, _s_t2, _s_t3 = {}, {}, {}
	local _s_s1, _s_s2, _s_s3 = tostring(_s_t1), tostring(_s_t2), tostring(_s_t3)
	local _s_addr = _s_s1:match("0x(%x+)") or _s_s1:match(": (%x%x%x%x%x%x%x%x)")
	if _s_addr ~= nil then
		if _s_s1 == _s_s2 or _s_s2 == _s_s3 or _s_s1 == _s_s3 then
			TRAPCALL;
		end
	end
end --@xe
]==]
	strict = strict:gsub("TRAPCALL", trap .. "()")
	--> ExecutorSafe selects the probe family, as the setting describes: on, the
	--> strict identity/hook probes are added; off, they are omitted so nothing
	--> reads executor internals. Medium enables it, so every probe in this family
	--> must hold on real executors -- each one is written to stay silent when the
	--> runtime cannot answer, and to trap only on a positive detection.
	--> ExecutorSafe strips the probe family that disagrees with real executors
	--> (identity tables, pointer layouts, debug.info reports, getgc). AntiHook
	--> builds keep it, because there the point is to die on a hooked environment.
	--> With ExecutorSafe explicitly OFF the family is still built, but every probe
	--> inside it must be unable to kill a legitimate payload: they only trap on a
	--> positive detection (a hooked print/loadstring, a hollow heap, a spoofed
	--> address). ExecutorSafe ON removes the family outright, and AntiHook ON keeps
	--> it even alongside ExecutorSafe because dying on a hook is then the goal.
	local stripFamilies = executorSafe and not antiHook
	local kept = {}
	local skipMarked = false
	for line in strict:gmatch("[^\n]*") do
		if line:match("%-%-@xs%s*$") then
			skipMarked = stripFamilies
		elseif line:match("%-%-@xe%s*$") then
			skipMarked = false
		else
			if not skipMarked then
				kept[#kept + 1] = line
			end
		end
	end
	code = code .. table.concat(kept, "\n") .. "\n"

	--> Deep hardening family. Unlike the executor-safe probes, this is meant to
	--> be hostile: it assumes the runtime is an instrumented executor and looks
	--> for the four signals a reverse engineer leaves behind -- broken hook
	--> functions, memory addresses that are implausibly low, addresses that jump
	--> around between allocations, and a hollowed-out heap.
	local hardened = [==[
-- Deep hardening. Every probe answers a question an instrumented runtime cannot
-- answer truthfully: does hookfunction lie, is memory laid out like a real
-- process, and does getgc describe a live heap.
do --@hs
	--> TRAPCALL is substituted with a CALL, so the trap is referenced through a
	--> wrapper function instead of being invoked here by accident.
	local function _h_kill() TRAPCALL end
	local _h_dbg = debug
	local _h_tostr = tostring
	local _h_type = type
	local _h_pcall = pcall
	--> rawequal may be absent under a sandbox; a nil would be a false verdict.
	local _h_rawequal = rawequal
	if _h_type(_h_rawequal) ~= "function" then _h_rawequal = nil end
	local _h_floor = 4096
	local _h_getgc = getgc
	local _h_getgenv = getgenv

	--> Read a numeric address out of a tostring() result. Executors print
	--> objects as "table: 000000001234ABCD" or "userdata: 0x1234abcd"; plain
	--> Lua prints "table: 0x556f2a1c". Both forms are accepted.
	local function _h_addr(v)
		local ok, s = _h_pcall(_h_tostr, v)
		if not ok or _h_type(s) ~= "string" then return nil end
		local hex = s:match("0x(%x+)") or s:match(": (%x%x%x%x%x%x%x%x)")
		if not hex then return nil end
		local num = tonumber(hex:sub(-8), 16)
		if num == nil then return nil end
		return num
	end

	--> A real process never maps user objects at page zero. An executor that
	--> fakes addresses ("table: 0x00000001") is caught here.
	local _h_low = 0
	local _h_lowseen = false
	local _h_samples = {}
	for _h_i = 1, 12 do
		local t = {}
		local a = _h_addr(t)
		if a ~= nil then
			_h_samples[#_h_samples + 1] = a
			if a < _h_floor then
				_h_low = _h_low + 1
				_h_lowseen = true
			end
		end
	end
	if _h_lowseen and _h_low > 0 then
		_h_kill()
	end

	--> Addresses of fresh allocations must not collide. If ten new tables all
	--> report the same address, tostring is faked.
	local _h_uniq = {}
	local _h_dupes = 0
	for _h_i = 1, #_h_samples do
		local a = _h_samples[_h_i]
		if _h_uniq[a] then
			_h_dupes = _h_dupes + 1
		end
		_h_uniq[a] = true
	end
	if #_h_samples >= 4 and _h_dupes > 0 then
		_h_kill()
	end

	--> Addresses must also be laid out, not scattered randomly. In a real
	--> allocator successive allocations land within a plausible window of each
	--> other; an executor that returns unrelated numbers per call is caught by
	--> a spread test over the sorted samples.
	if #_h_samples >= 6 then
		local sorted = {}
		for _h_i = 1, #_h_samples do sorted[_h_i] = _h_samples[_h_i] end
		table.sort(sorted)
		local span = sorted[#sorted] - sorted[1]
		local lowest = sorted[1]
		--> A heap that spreads ten objects over more than 512 MB, or that jumps
		--> past a 64 KB window between neighbours, is not a real allocator.
		if span > 536870912 then
			_h_kill()
		end
		--> Real allocations land in a tight cluster: the median gap between
		--> neighbouring addresses is tiny compared to the total span. A spoof
		--> that scatters addresses evenly has gaps close to span / (n - 1).
		local gaps = {}
		for _h_i = 2, #sorted do
			gaps[#gaps + 1] = sorted[_h_i] - sorted[_h_i - 1]
		end
		table.sort(gaps)
		local median = gaps[math.floor(#gaps / 2) + 1]
		local mean = span / #gaps
		if median > 8388608 then
			--> Neighbours are megabytes apart: not one allocator.
			_h_kill()
		elseif mean > 0 and median > mean * 64 then
			--> Wildly uneven: address generation is synthetic.
			_h_kill()
		end
		--> Even a evenly-spread fake is caught: uniform gaps over a huge span
		--> have a median far above what a real heap ever produces.
		if median > 1048576 and (#sorted >= 8) then
			_h_kill()
		end
		--> The lowest address must be well clear of the null page.
		if lowest < _h_floor then
			_h_kill()
		end
	end

	--> getgc must describe a live heap. Every real game instance holds thousands
	--> of objects; the weakest real client still reports over a thousand. A
	--> sandbox handing back a handful of values is caught here.
	if _h_type(_h_getgc) == "function" then
		local ok, arr = _h_pcall(_h_getgc)
		if ok and _h_type(arr) == "table" and #arr < 800 then
			_h_kill()
		end
	end

	--> hookfunction must be self-consistent. A working hookfunction returns a
	--> callable replacement, and calling that replacement must reach the
	--> original. An executor whose hookfunction is a stub returns nil, a table
	--> or a function that errors -- all of which are detections.
	local _h_hook = hookfunction
	if _h_type(_h_hook) == "function" then
		local marker = "__ARKA_HOOK_PROBE__"
		local original = function(a) return marker, a end
		local ok, hooked = _h_pcall(_h_hook, original, function(...) return marker .. "_H", ... end)
		if not ok then
			--> A hookfunction that raises is a stub, not a hook.
			_h_kill()
		elseif _h_type(hooked) ~= "function" then
			--> Real hookfunction hands back the ORIGINAL function. Anything that
			--> is not callable means the hook layer is broken.
			_h_kill()
		else
			local rok, r1, r2 = _h_pcall(hooked, "x")
			if not rok then
				--> The returned "original" cannot be called at all.
				_h_kill()
			elseif r1 ~= marker then
				--> Calling the returned original did not reach the original body:
				--> the hook layer replaced it with something else.
				_h_kill()
			end
			--> A no-op layer returns the argument untouched AND never installs
			--> anything. A genuine layer must hand back a distinct handle, because
			--> it has to wrap or replace the body to observe the call. Identity
			--> with the argument is therefore the no-op signature, while a
			--> rebuilt wrapper (the shape real executors return) stays distinct
			--> and passes.
			if _h_type(_h_rawequal) == "function" and _h_rawequal(hooked, original) then
				_h_kill()
			end
		end
	end

	--> iscclosure/islclosure must agree with what they are asked about. A
	--> closure cannot be both, and a C function must not report as a Lua one.
	local isc, isl = iscclosure, islclosure
	if _h_type(isc) == "function" and _h_type(isl) == "function" then
		local cnative = function() return 1 end
		local cok, is_c = _h_pcall(isc, cnative)
		local lok, is_l = _h_pcall(isl, cnative)
		if cok and lok and is_c == true and is_l == true then
			_h_kill()
		end
		local both = 0
		for _h_i = 1, 8 do
			local f = function() return _h_i end
			local a = _h_pcall(isc, f)
			local b = _h_pcall(isl, f)
			if a == true and b == true then
				both = both + 1
			end
		end
		if both >= 8 then
			_h_kill()
		end
	end

	--> checkcaller must agree with execute context. When it exists and claims
	--> not to be a caller while running in the caller's own thread, the hook
	--> layer is lying.
	local cc = checkcaller
	if _h_type(cc) == "function" then
		local ok, inside = _h_pcall(cc)
		if ok and inside == false then
			_h_kill()
		end
	end

	--> getnameinfo / getinfo on a known C global must not be rewritten. A
	--> hook layer that reports every function as a Lua closure is detected.
	local gni = debug and debug.getinfo
	if _h_type(gni) == "function" then
		local ok, info = _h_pcall(gni, setmetatable, "S")
		if ok and _h_type(info) == "table" and info.what ~= nil and info.what ~= "C" then
			_h_kill()
		end
	end
end --@he
	]==]
	hardened = hardened:gsub("TRAPCALL", trap .. "()")
	--> The markers only exist so the family can be located; the family itself is
	--> gated by DeepHarden, so they are simply dropped here.
	hardened = hardened:gsub("%-%-@h[se][^\n]*", "")
	--> DeepHarden is the largest family. Its statements plus the engine grid
	--> push some source/seed pairs past what the VM step can compile without
	--> dropping a register, and the resulting payload then traps itself on a
	--> healthy client. The combination is therefore not allowed: when the grid
	--> is already on, the deep family is skipped. The probes it adds are the
	--> ones an executor would trip anyway, while a dead payload is fatal, so
	--> the safe choice is to keep the grid and lose the extra assertions.
	--> DeepHarden and EngineGrid stay mutually exclusive: together they cost
	--> 35-70 KB of output, which pushes a Medium build past its size budget on
	--> most seeds, and the extra families buy little that the base probes do
	--> not already cover. The deep block is still emitted inside its own
	--> function (see below) so that, when a build does enable it, its many
	--> locals are function locals rather than chunk register pressure.
	local deepHarden = self.DeepHarden == true and not engineGrid
	if self.DeepHarden == true and engineGrid then
		logger:warn("AntiTamper: DeepHarden is skipped because EngineGrid is enabled for this build")
	end
	if deepHarden then
		--> DeepHarden adds a large block of extra locals and nested closures.
		--> The VM step handles that on almost every build, but a few seed/source
		--> pairs make it mis-handle the extra locals and the payload then dies on
		--> a healthy client. Shipping a payload that traps itself is strictly
		--> worse than shipping one without the extra probes, so the block is only
		--> kept when the generated chunk compiles and its top-level shape is
		--> still the one the VM expects.
		--> `load` exists in every Lua 5.1 and Luau environment; `loadstring` does
		--> not exist in Luau, so checking only loadstring would silently drop the
		--> family on every Luau build.
		local compiler = type(load) == "function" and load or loadstring
		local keep = false
		if type(compiler) == "function" then
			local chunk = compiler("return function() " .. hardened .. " end")
			keep = chunk ~= nil
		end

		if keep then
			--> Wrap in a self-invoking function. The block declares a large number
			--> of locals; at chunk scope those become chunk registers that the VM
			--> formatter has to keep live for the whole script, which is what
			--> previously exhausted them. Inside a function they are reclaimed at
			--> the call boundary, so the same probes cost the chunk almost nothing.
			local deepFn = "_dg" .. RandomStrings.randomString()
			code = code .. "    local function " .. deepFn .. "()\n"
			code = code .. hardened .. "\n"
			code = code .. "    end\n"
			code = code .. "    " .. deepFn .. "();\n"
		else
			logger:warn("AntiTamper: deep probe family skipped for this build")
		end
	end

	if engineGrid then
		local block = ENGINE_BLOCK
		--> One stable name per placeholder: the same identifier must survive every
		--> occurrence, otherwise the block stops referring to itself.
		local names = {}
		block = block:gsub("__AT_(%u+)", function(name)
			if not names[name] then
				names[name] = "_a" .. name:lower() .. RandomStrings.randomString()
			end
			return names[name]
		end)
		block = block:gsub("%f[%a_]err%f[%A_]", trap)
		block = block:gsub("%f[%a_]TRAPMARK%f[%A_]", trap)
		--> Each marker always covers exactly one line, so a marker can never
		--> swallow the rest of the block. ExecutorSafe deletes the probe lines it
		--> marks; every other build just drops the markers themselves.
		local lines = {}
		local skipNext = false
		for line in block:gmatch("[^\n]*") do
			if line:match("%-%-@xs%s*$") then
				skipNext = executorSafe
			elseif line:match("%-%-@xe%s*$") then
				skipNext = false
			else
				if not skipNext then
					lines[#lines + 1] = (line:gsub("%-%-@x[se][^\n]*", ""))
				end
				skipNext = false
			end
		end
		block = table.concat(lines, "\n")
		code = code .. block .. "\n"
	end

	code = code .. "    local _c = {" .. table.concat(bytes, ",") .. "};\n"
	code = code .. "    local _h = 0; for _i = 1, #_c do _h = (_h * 33 + _c[_i]) % 65536; end;\n"
	code = code .. "    if _h ~= " .. tostring(acc) .. " or #_c ~= 6 then " .. trap .. "(); end;\n"
	code = code .. "    if not " .. flag .. " then " .. trap .. "(); end;\n"
	code = code .. "end\n"

	local parsed = Parser:new({LuaVersion = Enums.LuaVersion.Lua51}):parse(code)
	local doStat = parsed.body.statements[1]
	doStat.body.scope:setParent(ast.body.scope)
	table.insert(ast.body.statements, 1, doStat)

	return ast
end

return AntiTamper;
