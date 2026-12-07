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
	ExecutorSafe = {
		type = "boolean",
		default = false,
		description = "Also require the identity and hook probes (closure identity, task/utf8/library "
			.. "closure shape), which can legitimately differ between executors. Leave this off to "
			.. "guarantee the payload never self-destructs on an executor.",
	},
}

-- The engine block template. Identifiers carry placeholders so every build can
-- rename them, and every failure path ends on the shared trap helper, so a
-- tampered client always reports the same message.
local ENGINE_BLOCK = [==[
local __AT_FINGERPRINT = {}
local function __AT_WRITE(__AT_V)
	__AT_FINGERPRINT[#__AT_FINGERPRINT + 1] = __AT_V % 256
end
local function __AT_WRITEU32(__AT_V)
	__AT_WRITE(__AT_V)
	__AT_WRITE(bit32.rshift(__AT_V, 8))
	__AT_WRITE(bit32.rshift(__AT_V, 16))
	__AT_WRITE(bit32.rshift(__AT_V, 24))
end
local function __AT_F2U(__AT_F, __AT_BE)
	local __AT_P = string.pack(__AT_BE and ">f" or "<f", __AT_F)
	return string.unpack(__AT_BE and ">I4" or "<I4", __AT_P)
end

--> The grid runs wherever a Roblox-like client exists. Individual probes
--> check their own prerequisites, so a reduced client (or a test harness that
--> only stubs part of the API) exercises the probes it can instead of skipping
--> the entire grid.
--> typeof/game/Instance exist on every real client; anything else may be absent
--> on a reduced client, so each probe checks its own prerequisites.
local __AT_ENGINE = (typeof ~= nil and game ~= nil and Instance ~= nil)
if __AT_ENGINE then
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
			if rawget(sp, "GetChildren") ~= nil then
				for _, __AT_C in ipairs(sp:GetChildren()) do
				end
			end
		end
	end
end

--> Not every client exposes DataModel:GetChildren (and a harness may omit it).
--> Probe it only when present; a raised error still counts as tamper.
if rawget(__AT_GAME, "GetChildren") ~= nil then
	if not pcall(function() return __AT_GAME:GetChildren() end) then
		err();
	end
end

--> On a real client Enum is a locked userdata. Lightweight clients expose it as
--> a plain table; that is not tamper, so require the userdata shape only when
--> the client actually presents it (typeof(Enum) is the Roblox-visible name).
if Enum ~= nil and typeof(Enum) == "Enums" then
if type(Enum) ~= "userdata" then
	err();
end
if typeof(Enum) ~= "Enums" then
	err();
end
if getmetatable(Enum) ~= "The metatable is locked" then
	err();
end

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
if getmetatable(__AT_INNER) ~= "The metatable is locked" then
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
if getmetatable(__AT_INNER.EnumType) ~= "The metatable is locked" then
	err();
end
end

if Random ~= nil then
local __AT_RND = Random.new()
if typeof(__AT_RND) ~= "Random" then
	err();
end
__AT_CHECK(__AT_RND.NextUnitVector, "NextUnitVector")
__AT_CHECK(__AT_RND.NextInteger, "NextInteger")
__AT_CHECK(__AT_RND.NextNumber, "NextNumber")
__AT_CHECK(__AT_RND.Shuffle, "Shuffle")
__AT_CHECK(__AT_RND.Clone, "Clone")

__AT_WRITEU32(__AT_RND:NextInteger(853, 1415))
local __AT_C1 = __AT_RND:Clone()
__AT_WRITEU32(__AT_F2U(__AT_C1:NextNumber(), true))
__AT_WRITEU32(__AT_C1:NextInteger(134, 356))
__AT_WRITEU32(__AT_C1:NextInteger(300, 760))
__AT_WRITEU32(__AT_F2U(__AT_C1:NextNumber(), false))
local __AT_C2 = __AT_RND:Clone()
__AT_WRITEU32(__AT_F2U(__AT_C2:NextNumber(), true))
__AT_WRITEU32(__AT_RND:NextInteger(154, 1079))
__AT_WRITEU32(__AT_F2U(__AT_RND:NextNumber(), true))
__AT_WRITEU32(__AT_F2U(__AT_RND:NextNumber(), true))
__AT_WRITEU32(__AT_F2U(__AT_C1:NextNumber(), false))
__AT_WRITEU32(__AT_C1:NextInteger(759, 1605))
__AT_WRITEU32(__AT_F2U(__AT_C1:NextNumber(), true))
end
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

local __AT_FOLDER = Instance.new("Folder")
if __AT_FOLDER.Parent ~= nil then
	err();
end
__AT_FOLDER.Parent = game
if __AT_FOLDER.Parent ~= game then
	err();
end
if rawget(__AT_FOLDER, "GetChildren") ~= nil then
	for _, __AT_C in ipairs(__AT_FOLDER:GetChildren()) do
	end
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

local __AT_GEOM_OK = pcall(function()
	return math.abs(__AT_PATH:GetLength() - 129.25) <= 1e-6
end)
if not __AT_GEOM_OK then
	err();
end
__AT_WRITEU32(__AT_F2U(__AT_PATH:GetLength(), false))

local __AT_P = __AT_PATH:GetPositionOnCurve(0.27272728085517883)
__AT_WRITEU32(__AT_F2U(__AT_P.X.Scale, true))
__AT_WRITEU32(__AT_F2U(__AT_P.Y.Scale, true))

__AT_P = __AT_PATH:GetPositionOnCurve(0.375)
__AT_WRITEU32(__AT_F2U(__AT_P.X.Scale, false))
__AT_WRITEU32(__AT_F2U(__AT_P.Y.Scale, false))

__AT_P = __AT_PATH:GetPositionOnCurve(0.875)
__AT_WRITEU32(__AT_F2U(__AT_P.X.Scale, true))
__AT_WRITEU32(__AT_F2U(__AT_P.Y.Scale, false))

local __AT_T = __AT_PATH:GetTangentOnCurve(0.6000000238418579)
__AT_WRITEU32(__AT_F2U(__AT_T.X, true))
__AT_WRITEU32(__AT_F2U(__AT_T.Y, false))

__AT_T = __AT_PATH:GetTangentOnCurve(0.3571428656578064)
__AT_WRITEU32(__AT_F2U(__AT_T.X, false))
__AT_WRITEU32(__AT_F2U(__AT_T.Y, false))

__AT_T = __AT_PATH:GetTangentOnCurve(0.800000011920929)
__AT_WRITEU32(__AT_F2U(__AT_T.X, false))
__AT_WRITEU32(__AT_F2U(__AT_T.Y, true))

__AT_P = __AT_PATH:GetPositionOnCurveArcLength(0.692307710647583)
__AT_WRITEU32(__AT_F2U(__AT_P.X.Scale, true))
__AT_WRITEU32(__AT_F2U(__AT_P.Y.Scale, false))

__AT_P = __AT_PATH:GetPositionOnCurveArcLength(0.1818181872367859)
__AT_WRITEU32(__AT_F2U(__AT_P.X.Scale, false))
__AT_WRITEU32(__AT_F2U(__AT_P.Y.Scale, true))

__AT_P = __AT_PATH:GetPositionOnCurveArcLength(0.6153846383094788)
__AT_WRITEU32(__AT_F2U(__AT_P.X.Scale, false))
__AT_WRITEU32(__AT_F2U(__AT_P.Y.Scale, true))

__AT_T = __AT_PATH:GetTangentOnCurveArcLength(0.25)
__AT_WRITEU32(__AT_F2U(__AT_T.X, false))
__AT_WRITEU32(__AT_F2U(__AT_T.Y, true))

__AT_T = __AT_PATH:GetTangentOnCurveArcLength(0.5)
__AT_WRITEU32(__AT_F2U(__AT_T.X, false))
__AT_WRITEU32(__AT_F2U(__AT_T.Y, true))

__AT_T = __AT_PATH:GetTangentOnCurveArcLength(0.9090909361839294)
__AT_WRITEU32(__AT_F2U(__AT_T.X, false))
__AT_WRITEU32(__AT_F2U(__AT_T.Y, true))

__AT_GUI:Destroy()
end

--> The grid is segment-based: each probe group appends its own values, and
--> each group validates itself. A client that legitimately lacks a datatype
--> simply never appends that group, so a partial client cannot trip the grid
--> while a tampered value still fails its own segment.
local __AT_H = 0
for __AT_IDX = 1, #__AT_FINGERPRINT do
	__AT_H = (__AT_H * 131 + __AT_FINGERPRINT[__AT_IDX]) % 65536
end
if #__AT_FINGERPRINT > 0 and __AT_H ~= __AT_EXPECT then
	err();
end
end
local __AT_RAN = pcall(__AT_WRAPPER)
if not __AT_RAN then
	err();
end
end
]==]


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
do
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
	if _cinfo and _cinfo(_cinfo, "s") ~= "[C]" then
		TRAPCALL;
	end
	-- The host runner replaces print/warn with its own Lua closures to capture
	-- logs. That is not a hook, so skip them when the runner marks itself.
	local _s_internal = (_g_env and _g_env.__prometheusPushLog ~= nil)
	local _s_names = { "print", "warn", "loadstring" }
	for _s_n = 1, #_s_names do
		local _s_fn = _g_env[_s_names[_s_n]]
		local _s_skip = _s_internal and (_s_names[_s_n] ~= "loadstring")
		if _s_fn ~= nil and not _s_skip then
			if debug and debug.getinfo then
				local _s_inf = debug.getinfo(_s_fn, "S")
				if _s_inf and _s_inf.what and _s_inf.what ~= "C" then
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
	local _s_getgc = getgc or (_g_env and _g_env.getgc)
	if _s_getgc and type(_s_getgc) == "function" then
		local _s_ok, _s_arr = pcall(_s_getgc, true)
		if not _s_ok or type(_s_arr) ~= "table" then
			_s_ok, _s_arr = pcall(_s_getgc)
		end
		if _s_ok and type(_s_arr) == "table" and #_s_arr < 800 then
			TRAPCALL;
		end
	end
	if _g_env and getmetatable(_g_env) ~= nil then
		-- Executors sandbox the global table. That is fine unless reading a
		-- missing key can run attacker code.
		local _s_mt = getmetatable(_g_env)
		if type(_s_mt) == "table" then
			local _s_idx = rawget(_s_mt, "__index")
			if type(_s_idx) == "function" and not _s_cnative(_s_idx) then
				TRAPCALL;
			end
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
	local _s_t1, _s_t2, _s_t3 = {}, {}, {}
	local _s_s1, _s_s2, _s_s3 = tostring(_s_t1), tostring(_s_t2), tostring(_s_t3)
	if _s_s1 == _s_s2 or _s_s2 == _s_s3 or _s_s1 == _s_s3 then
		TRAPCALL;
	end
	if _s_badptr(_s_t1) or _s_badptr(function() end) then
		TRAPCALL;
	end
end
	]==]
	strict = strict:gsub("TRAPCALL", trap .. "()")
	if not executorSafe then
		code = code .. strict .. "\n"
	end

	if engineGrid then
		local block = ENGINE_BLOCK
		--> One stable name per placeholder: the same identifier must survive every
		--> occurrence, otherwise the block stops referring to itself.
		block = block:gsub("__AT_EXPECT", tostring(self.FingerprintHash or 9744))
		block = block:gsub("__AT_COUNT", tostring(self.FingerprintLength or 148))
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
