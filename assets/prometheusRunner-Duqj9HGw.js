var e=Object.create,t=Object.defineProperty,n=Object.getOwnPropertyDescriptor,r=Object.getOwnPropertyNames,i=Object.getPrototypeOf,a=Object.prototype.hasOwnProperty,o=(e,t)=>()=>(t||(e((t={exports:{}}).exports,t,t.exports),e=null),t.exports),s=(e,i,o,s)=>{if(i&&typeof i==`object`||typeof i==`function`)for(let c of r(i))!a.call(e,c)&&c!==o&&(s=n(i,c),t(e,c,{get:s&&s.get&&!s.configurable?s.get:()=>i[c],enumerable:!s||s.enumerable}));return e},c=(n,r,o)=>(o=n==null?{}:e(i(n)),s(r||!n||!n.__esModule||!a.call(n,`default`)?t(o,`default`,{value:n,enumerable:!0}):o,n)),l=new URL(`glue-Dlydm7r2.wasm`,import.meta.url).href,u={cli:`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- cli.lua
--
-- This Script contains the Code for the Prometheus CLI.

-- Configure package.path for requiring Prometheus.
local function script_path()
	local str = debug.getinfo(2, "S").source:sub(2)
	return str:match("(.*[/%\\\\])")
end
package.path = script_path() .. "?.lua;" .. package.path

local INSTALL_SCRIPT_URL = "https://raw.githubusercontent.com/prometheus-lua/Prometheus/master/install.sh"

local function run_shell(command)
	local ok = os.execute(command)
	if type(ok) == "number" then
		return ok == 0
	end
	if type(ok) == "boolean" then
		return ok
	end
	return false
end

local function get_version()
	local version = os.getenv("PROMETHEUS_LUA_VERSION")
	if version and version ~= "" then
		return version
	end
	return "dev"
end

local function print_help()
	print("Prometheus Lua CLI")
	print("Usage: prometheus-lua [command] [options] <input.lua>")
	print("")
	print("Commands:")
	print("  update                 Install latest release via installer script")
	print("  --version, -v          Print CLI version")
	print("")
	print("Obfuscation options:")
	print("  --preset, --p <name>   Use preset (e.g. Minify, Medium, High)")
	print("  --config, --c <file>   Use custom config Lua file")
	print("  --out, --o <file>      Set output path")
	print("  --Lua51                Force Lua 5.1 target")
	print("  --LuaU                 Force LuaU target")
	print("  --pretty               Pretty print output")
	print("  --nocolors             Disable colored logs")
	print("  --saveerrors           Persist parser errors to file")
end

local function run_update()
	local command
	if run_shell("command -v curl >/dev/null 2>&1") then
		command = string.format("curl -fsSL '%s' | sh", INSTALL_SCRIPT_URL)
	elseif run_shell("command -v wget >/dev/null 2>&1") then
		command = string.format("wget -qO- '%s' | sh", INSTALL_SCRIPT_URL)
	else
		io.stderr:write("Neither curl nor wget was found. Please install one of them and retry.\\n")
		os.exit(1)
	end

	print("Updating prometheus-lua using official installer")
	if not run_shell(command) then
		io.stderr:write("Update failed\\n")
		os.exit(1)
	end

	print("Update completed")
end

if arg[1] == "update" then
	run_update()
	os.exit(0)
end

if arg[1] == "--version" or arg[1] == "-v" then
	print(get_version())
	os.exit(0)
end

if arg[1] == "--help" or arg[1] == "-h" or arg[1] == "help" then
	print_help()
	os.exit(0)
end

---@diagnostic disable-next-line: different-requires
local Prometheus = require("prometheus")
Prometheus.Logger.logLevel = Prometheus.Logger.LogLevel.Info
Prometheus.Logger.errorCallback = function(...)
	local args = { ... }
	local message = table.concat(args, " ")
	io.stderr:write(Prometheus.colors(Prometheus.Config.NameUpper .. ": " .. message, "red") .. "\\n")
	os.exit(1)
end

-- Check if the file exists
local function file_exists(file)
	local f = io.open(file, "rb")
	if f then
		f:close()
	end
	return f ~= nil
end

string.split = function(str, sep)
	local fields = {}
	local pattern = string.format("([^%s]+)", sep)
	str:gsub(pattern, function(c)
		fields[#fields + 1] = c
	end)
	return fields
end

-- get all lines from a file, returns an empty
-- list/table if the file does not exist
local function lines_from(file)
	if not file_exists(file) then
		return {}
	end
	local lines = {}
	for line in io.lines(file) do
		lines[#lines + 1] = line
	end
	return lines
end

local function load_chunk(content, chunkName, environment)
	if type(loadstring) == "function" then
		local func, err = loadstring(content, chunkName)
		if not func then
			return nil, err
		end
		if environment and type(setfenv) == "function" then
			setfenv(func, environment)
		elseif environment and type(load) == "function" then
			return load(content, chunkName, "t", environment)
		end
		return func
	end

	if type(load) ~= "function" then
		return nil, "No load function available"
	end

	return load(content, chunkName, "t", environment)
end

local function run_cli()
	-- CLI
	local config, sourceFile, outFile, luaVersion, prettyPrint

	Prometheus.colors.enabled = true

	-- Parse Arguments
	local i = 1
	while i <= #arg do
		local curr = arg[i]
		if curr:sub(1, 2) == "--" then
			if curr == "--preset" or curr == "--p" then
				if config then
					Prometheus.Logger:warn("The config was set multiple times")
				end

				i = i + 1
				local preset = Prometheus.Presets[arg[i]]
				if not preset then
					Prometheus.Logger:error(string.format('A Preset with the name "%s" was not found!', tostring(arg[i])))
				end

				config = preset
			elseif curr == "--config" or curr == "--c" then
				i = i + 1
				local filename = tostring(arg[i])
				if not file_exists(filename) then
					Prometheus.Logger:error(string.format('The config file "%s" was not found!', filename))
				end

				local content = table.concat(lines_from(filename), "\\n")
				-- Load Config from File
				local func, err = load_chunk(content, "@" .. filename, {})
				if not func then
					Prometheus.Logger:error(string.format('Failed to parse config file "%s": %s', filename, tostring(err)))
				end
				config = func()
			elseif curr == "--out" or curr == "--o" then
				i = i + 1
				if outFile then
					Prometheus.Logger:warn("The output file was specified multiple times!")
				end
				outFile = arg[i]
			elseif curr == "--nocolors" then
				Prometheus.colors.enabled = false
			elseif curr == "--Lua51" then
				luaVersion = "Lua51"
			elseif curr == "--LuaU" then
				luaVersion = "LuaU"
			elseif curr == "--pretty" then
				prettyPrint = true
			elseif curr == "--saveerrors" then
				-- Override error callback
				Prometheus.Logger.errorCallback = function(...)
					local args = { ... }
					local message = table.concat(args, " ")
					io.stderr:write(Prometheus.colors(Prometheus.Config.NameUpper .. ": " .. message, "red") .. "\\n")

					local fileName = sourceFile:sub(-4) == ".lua" and sourceFile:sub(0, -5) .. ".error.txt"
						or sourceFile .. ".error.txt"
					local handle = io.open(fileName, "w")
					handle:write(message)
					handle:close()

					os.exit(1)
				end
			else
				Prometheus.Logger:warn(string.format('The option "%s" is not valid and therefore ignored', curr))
			end
		else
			if sourceFile then
				Prometheus.Logger:error(string.format('Unexpected argument "%s"', arg[i]))
			end
			sourceFile = tostring(arg[i])
		end
		i = i + 1
	end

	if not sourceFile then
		Prometheus.Logger:error("No input file was specified!")
	end

	if not config then
		Prometheus.Logger:warn("No config was specified, falling back to Minify preset")
		config = Prometheus.Presets.Minify
	end

	-- Add Option to override Lua Version
	config.LuaVersion = luaVersion or config.LuaVersion
	config.PrettyPrint = prettyPrint ~= nil and prettyPrint or config.PrettyPrint

	if not file_exists(sourceFile) then
		Prometheus.Logger:error(string.format('The File "%s" was not found!', sourceFile))
	end

	if not outFile then
		if sourceFile:sub(-4) == ".lua" then
			outFile = sourceFile:sub(0, -5) .. ".obfuscated.lua"
		else
			outFile = sourceFile .. ".obfuscated.lua"
		end
	end

	local source = table.concat(lines_from(sourceFile), "\\n")
	local pipeline = Prometheus.Pipeline:fromConfig(config)
	local out = pipeline:apply(source, sourceFile)
	Prometheus.Logger:info(string.format('Writing output to "%s"', outFile))

	-- Write Output
	local handle = io.open(outFile, "w")
	handle:write(out)
	handle:close()
end

local ok, err = xpcall(run_cli, function(e)
	return tostring(e)
end)
if not ok then
	local message = tostring(err):gsub("^.-:%d+:%s*", "")
	io.stderr:write(Prometheus.colors(Prometheus.Config.NameUpper .. ": " .. message, "red") .. "\\n")
	os.exit(1)
end
`,colors:`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- colors.lua
--
-- This Script provides a simple method for syntax highlighting of Lua code

local keys = {
	reset = 0,
	bright = 1,
	dim = 2,
	underline = 4,
	blink = 5,
	reverse = 7,
	hidden = 8,
	black = 30,
	pink = 91,
	red = 31,
	green = 32,
	yellow = 33,
	blue = 34,
	magenta = 35,
	cyan = 36,
	grey = 37,
	gray = 37,
	white = 97,
	blackbg = 40,
	redbg = 41,
	greenbg = 42,
	yellowbg = 43,
	bluebg = 44,
	magentabg = 45,
	cyanbg = 46,
	greybg = 47,
	graybg = 47,
	whitebg = 107,
}

local escapeString = string.char(27) .. "[%dm"
local function escapeNumber(number)
	return escapeString:format(number)
end

local settings = {
	enabled = true,
}

local function colors(str, ...)
	if not settings.enabled then
		return str
	end
	str = tostring(str or "")

	local escapes = {}
	for _, name in ipairs({ ... }) do
		table.insert(escapes, escapeNumber(keys[name]))
	end

	return escapeNumber(keys.reset) .. table.concat(escapes) .. str .. escapeNumber(keys.reset)
end

return setmetatable(settings, {
	__call = function(_, ...)
		return colors(...)
	end,
})
`,config:`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- config.lua
--
-- In this Script, some Global config Variables are defined

local NAME = "Prometheus";
local REVISION = "Alpha";
local VERSION = "v0.3";
local BY = "levno-710";

-- \`arg\` is not always available (for example when Prometheus is embedded in a
-- WASM runtime), so guard the access instead of assuming it exists.
for _, currArg in pairs(arg or {}) do
	if currArg == "--CI" then
		local releaseName = string.gsub(string.format("%s %s %s", NAME, REVISION, VERSION), "%s", "-")
		print(releaseName)
	end

	if currArg == "--FullVersion" then
		print(VERSION)
	end
end

-- Config Starts here
return {
	Name = NAME,
	NameUpper = string.upper(NAME),
	NameAndVersion = string.format("%s %s", NAME, VERSION),
	Version = VERSION;
	Revision = REVISION;
	-- The Prefix used for Identifiers generated by PROMETHEUS. NOTE: There should be no identifiers
	-- in the script to be obfuscated starting with that prefix, because that can lead to weird bugs
	IdentPrefix = "__prometheus_";

	SPACE = " "; -- The Whitespace to be used by the unparser
	TAB = "\\t"; -- The Tab Whitespace to be used by the unparser for pretty printing
}
`,highlightlua:`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- highlightlua.lua
--
-- This Script provides a simple Method for Syntax Highlighting of Lua code

local Tokenizer = require("prometheus.tokenizer");
local colors = require("colors");
local TokenKind = Tokenizer.TokenKind;
local lookupify = require("prometheus.util").lookupify;

return function(code, luaVersion)
    local out = "";
    local tokenizer = Tokenizer:new({
        LuaVersion = luaVersion,
    });

    tokenizer:append(code);
    local tokens = tokenizer:scanAll();

    local nonColorSymbols = lookupify{
        ",", ";", "(", ")", "{", "}", ".", ":", "[", "]"
    }

    local defaultGlobals = lookupify{
        "string", "table", "bit32", "bit"
    }

    local currentPos = 1;
    for _, token in ipairs(tokens) do
        if token.startPos >= currentPos then
            out = out .. string.sub(code, currentPos, token.startPos);
        end
        if token.kind == TokenKind.Ident then
            if defaultGlobals[token.source] then
                out = out .. colors(token.source, "red");
            else
                out = out .. token.source;
            end
        elseif token.kind == TokenKind.Keyword then
            if token.source == "nil" then
                out = out .. colors(token.source, "yellow");
            else
                out = out .. colors(token.source, "yellow");
            end
        elseif token.kind == TokenKind.Symbol then
            if nonColorSymbols[token.source] then
                out = out .. token.source;
            else
                out = out .. colors(token.source, "yellow");
            end
        elseif token.kind == TokenKind.String then
            out = out .. colors(token.source, "green")
        elseif token.kind == TokenKind.Number then
            out = out .. colors(token.source, "red")
        else
            out = out .. token.source;
        end

        currentPos = token.endPos + 1;
    end
    return out;
end`,logger:`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- logger.lua
--
-- This Script provides a Logger for Prometheus.

local logger = {}
local hasConfig, config = pcall(require, "config");
if not hasConfig or type(config) ~= "table" then
	config = {
		Name = "Prometheus",
		NameUpper = "PROMETHEUS",
		Version = "2.1.0"
	}
end

local hasColors, colors = pcall(require, "colors");
if not hasColors or type(colors) ~= "function" then
	colors = function(str) return str end
end

logger.LogLevel = {
	Error = 0,
	Warn = 1,
	Log = 2,
	Info = 2,
	Debug = 3,
}

logger.logLevel = logger.LogLevel.Log;

logger.debugCallback = function(...)
	print(colors(config.NameUpper .. ": " ..  ..., "grey"));
end;
function logger:debug(...)
	if self.logLevel >= self.LogLevel.Debug then
		self.debugCallback(...);
	end
end

logger.logCallback = function(...)
	print(colors(config.NameUpper .. ": ", "magenta") .. ...);
end;
function logger:log(...)
	if self.logLevel >= self.LogLevel.Log then
		self.logCallback(...);
	end
end

function logger:info(...)
	if self.logLevel >= self.LogLevel.Log then
		self.logCallback(...);
	end
end

logger.warnCallback = function(...)
	print(colors(config.NameUpper .. ": " .. ..., "yellow"));
end;
function logger:warn(...)
	if self.logLevel >= self.LogLevel.Warn then
		self.warnCallback(...);
	end
end

logger.errorCallback = function(...)
	print(colors(config.NameUpper .. ": " .. ..., "red"))
	error(...);
end;
function logger:error(...)
	self.errorCallback(...);
	error(config.NameUpper .. ": logger.errorCallback did not throw an Error!");
end


return logger;`,presets:`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- presets.lua
--
-- This Script provides the predefined obfuscation presets for Prometheus

return {
	-- Minifies your code. Does not obfuscate it. No performance loss.
	["Minify"] = {
		LuaVersion = "Lua51",
		VarNamePrefix = "",
		NameGenerator = "MangledShuffled",
		PrettyPrint = false,
		Seed = 0,
		Steps = {},
	},

	-- Weak obfuscation. Very readable, low performance loss.
	["Weak"] = {
		LuaVersion = "Lua51",
		VarNamePrefix = "",
		NameGenerator = "MangledShuffled",
		PrettyPrint = false,
		Seed = 0,
		Steps = {
			{ Name = "Vmify", Settings = {} },
			{
				Name = "ConstantArray",
				Settings = {
					Threshold = 1,
					StringsOnly = true
				},
			},
			{ Name = "WrapInFunction", Settings = {} },
		},
	},

	-- This is here for the tests.lua file.
	-- It helps isolate any problems with the Vmify step.
	-- It is not recommended to use this preset for obfuscation.
	-- Use the Weak, Medium, or Strong for obfuscation instead.
	["Vmify"] = {
		LuaVersion = "Lua51",
		VarNamePrefix = "",
		NameGenerator = "MangledShuffled",
		PrettyPrint = false,
		Seed = 0,
		Steps = {
			{ Name = "Vmify", Settings = {} },
		},
	},

	-- Luraph v15-style ultra-compact polymorphic stager
	["Luraph"] = {
		LuaVersion = "LuaU",
		VarNamePrefix = "",
		NameGenerator = "MangledShuffled",
		PrettyPrint = false,
		Seed = 0,
		Steps = {
			{
				Name = "NumbersToExpressions",
				Settings = {
					Threshold = 0.5,
					NumberRepresentationMutation = true,
				},
			},
			{ Name = "EncryptStrings", Settings = {} },
			{
				Name = "AntiTamper",
				Settings = {
					UseDebug = false,
					AntiHook = true,
				},
			},
			{ Name = "Vmify", Settings = {} },
			{
				Name = "ConstantArray",
				Settings = {
					Threshold = 1,
					StringsOnly = true,
					Shuffle = true,
					Rotate = true,
					Encoding = "mixed",
					LocalWrapperThreshold = 0.7,
					LocalWrapperCount = 1,
					LocalWrapperArgCount = 4,
					MaxWrapperOffset = 256,
				},
			},
			{ Name = "LuraphStager", Settings = { Compress = true } },
		},
	},

	-- Medium obfuscation. Hardened VM pipeline tuned for LuaU: per-build opcode
	-- and dispatch randomization, string encryption, anti-tamper and a compact
	-- constant pool, with no textual signature in the output.
	["Medium"] = {
		LuaVersion = "LuaU",
		VarNamePrefix = "",
		NameGenerator = "HexShuffled",
		PrettyPrint = false,
		Seed = 0,
		Watermark = "",
		Steps = {
			{
				Name = "NumbersToExpressions",
				Settings = {
					Threshold = 1,
					NumberRepresentationMutation = true,
				},
			},
			{
				Name = "SplitStrings",
				Settings = {
					Threshold = 1,
					MinLength = 2,
					MaxLength = 4,
					ConcatenationType = "strcat",
				},
			},
			{ Name = "EncryptStrings", Settings = {} },
			{
				Name = "AntiTamper",
				Settings = {
					UseDebug = false,
					-- Only probes that hold on every Roblox executor, so the payload
					-- never self-destructs there. The hostile-environment family
					-- (AntiHook) stays off: it would kill the payload on any
					-- executor that wraps print for log capture.
					ExecutorSafe = true,
					-- Full Roblox engine contract grid.
					EngineGrid = true,
				},
			},
			{ Name = "Vmify", Settings = {} },
			{
				Name = "ConstantArray",
				Settings = {
					Threshold = 1,
					StringsOnly = true,
					Shuffle = true,
					Rotate = true,
					Encoding = "mixed",
					LocalWrapperThreshold = 0.5,
					LocalWrapperCount = 1,
					LocalWrapperArgCount = 4,
					MaxWrapperOffset = 128,
				},
			},
			{
				Name = "Obfuscation Palette",
				Settings = {
					Noise = true,
					Decoys = 2,
					Bait = true,
					Intensity = 2,
				},
			},
			{ Name = "WrapInFunction", Settings = {} },
		},
	},

	-- Strong obfuscation. Maximum security, hardened against deobfuscation, under 100kb.
	["Strong"] = {
		LuaVersion = "LuaU",
		VarNamePrefix = "",
		NameGenerator = "MangledShuffled",
		PrettyPrint = false,
		Seed = 0,
		Steps = {
			{
				Name = "NumbersToExpressions",
				Settings = {
					Threshold = 0.4,
					NumberRepresentationMutation = true,
				},
			},
			{
				Name = "SplitStrings",
				Settings = {
					Threshold = 0.4,
					MinLength = 6,
					MaxLength = 14,
					ConcatenationType = "strcat",
				},
			},
			{ Name = "EncryptStrings", Settings = {} },
			{
				Name = "AntiTamper",
				Settings = {
					UseDebug = false,
					AntiHook = true,
					-- Strong is the anti-reverse-engineering preset, so the deep
					-- probes live here: a stubbed hookfunction, addresses that are
					-- too low or scattered, and a hollowed getgc heap. They stay out
					-- of Medium, which must survive a real executor where those
					-- globals are legitimately replaced.
					DeepHarden = true,
				},
			},
			{ Name = "Vmify", Settings = {} },
			{
				Name = "ConstantArray",
				Settings = {
					Threshold = 1,
					StringsOnly = true,
					Shuffle = true,
					Rotate = true,
					Encoding = "mixed",
					LocalWrapperThreshold = 0.7,
					LocalWrapperCount = 1,
					LocalWrapperArgCount = 4,
					MaxWrapperOffset = 256,
				},
			},
			{
				Name = "Obfuscation Palette",
				Settings = {
					Noise = true,
					Decoys = 3,
					Bait = true,
					Intensity = 2,
				},
			},
			{ Name = "WrapInFunction", Settings = {} },
		},
	},
}
`,"prometheus.ast":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- ast.lua
--
-- This Script provides the Abstract Syntax Tree (AST) for Prometheus.

local Ast = {}

local AstKind = {
	-- Misc
	TopNode = "TopNode";
	Block = "Block";

	-- Statements
	ContinueStatement = "ContinueStatement";
	BreakStatement = "BreakStatement";
	DoStatement = "DoStatement";
	WhileStatement = "WhileStatement";
	ReturnStatement = "ReturnStatement";
	RepeatStatement = "RepeatStatement";
	ForInStatement = "ForInStatement";
	ForStatement = "ForStatement";
	IfStatement = "IfStatement";
	FunctionDeclaration = "FunctionDeclaration";
	LocalFunctionDeclaration = "LocalFunctionDeclaration";
	LocalVariableDeclaration = "LocalVariableDeclaration";
	FunctionCallStatement = "FunctionCallStatement";
	PassSelfFunctionCallStatement = "PassSelfFunctionCallStatement";
	AssignmentStatement = "AssignmentStatement";

	-- LuaU Compound Statements
	CompoundAddStatement = "CompoundAddStatement";
	CompoundSubStatement = "CompoundSubStatement";
	CompoundMulStatement = "CompoundMulStatement";
	CompoundDivStatement = "CompoundDivStatement";
	CompoundModStatement = "CompoundModStatement";
	CompoundPowStatement = "CompoundPowStatement";
	CompoundConcatStatement = "CompoundConcatStatement";

	-- Assignment Index
	AssignmentIndexing = "AssignmentIndexing";
	AssignmentVariable = "AssignmentVariable";

	-- Expression Nodes
	BooleanExpression = "BooleanExpression";
	NumberExpression = "NumberExpression";
	StringExpression = "StringExpression";
	NilExpression = "NilExpression";
	VarargExpression = "VarargExpression";
	OrExpression = "OrExpression";
	AndExpression = "AndExpression";
	LessThanExpression = "LessThanExpression";
	GreaterThanExpression = "GreaterThanExpression";
	LessThanOrEqualsExpression = "LessThanOrEqualsExpression";
	GreaterThanOrEqualsExpression = "GreaterThanOrEqualsExpression";
	NotEqualsExpression = "NotEqualsExpression";
	EqualsExpression = "EqualsExpression";
	StrCatExpression = "StrCatExpression";
	AddExpression = "AddExpression";
	SubExpression = "SubExpression";
	MulExpression = "MulExpression";
	DivExpression = "DivExpression";
	ModExpression = "ModExpression";
	NotExpression = "NotExpression";
	LenExpression = "LenExpression";
	NegateExpression = "NegateExpression";
	PowExpression = "PowExpression";
	IndexExpression = "IndexExpression";
	FunctionCallExpression = "FunctionCallExpression";
	PassSelfFunctionCallExpression = "PassSelfFunctionCallExpression";
	VariableExpression = "VariableExpression";
	FunctionLiteralExpression = "FunctionLiteralExpression";
	TableConstructorExpression = "TableConstructorExpression";

	-- Table Entry
	TableEntry = "TableEntry";
	KeyedTableEntry = "KeyedTableEntry";

	-- Misc
	NopStatement = "NopStatement";

	IfElseExpression = "IfElseExpression";
}

local astKindExpressionLookup = {
	[AstKind.BooleanExpression] = 0;
	[AstKind.NumberExpression] = 0;
	[AstKind.StringExpression] = 0;
	[AstKind.NilExpression] = 0;
	[AstKind.VarargExpression] = 0;
	[AstKind.OrExpression] = 12;
	[AstKind.AndExpression] = 11;
	[AstKind.LessThanExpression] = 10;
	[AstKind.GreaterThanExpression] = 10;
	[AstKind.LessThanOrEqualsExpression] = 10;
	[AstKind.GreaterThanOrEqualsExpression] = 10;
	[AstKind.NotEqualsExpression] = 10;
	[AstKind.EqualsExpression] = 10;
	[AstKind.StrCatExpression] = 9;
	[AstKind.AddExpression] = 8;
	[AstKind.SubExpression] = 8;
	[AstKind.MulExpression] = 7;
	[AstKind.DivExpression] = 7;
	[AstKind.ModExpression] = 7;
	[AstKind.NotExpression] = 5;
	[AstKind.LenExpression] = 5;
	[AstKind.NegateExpression] = 5;
	[AstKind.PowExpression] = 4;
	[AstKind.IndexExpression] = 1;
	[AstKind.AssignmentIndexing] = 1;
	[AstKind.FunctionCallExpression] = 2;
	[AstKind.PassSelfFunctionCallExpression] = 2;
	[AstKind.VariableExpression] = 0;
	[AstKind.AssignmentVariable] = 0;
	[AstKind.FunctionLiteralExpression] = 3;
	[AstKind.TableConstructorExpression] = 3;
}

Ast.AstKind = AstKind;

function Ast.astKindExpressionToNumber(kind)
	return astKindExpressionLookup[kind] or 100;
end

function Ast.ConstantNode(val)
	if type(val) == "nil" then
		return Ast.NilExpression();
	end

	if type(val) == "string" then
		return Ast.StringExpression(val);
	end

	if type(val) == "number" then
		return Ast.NumberExpression(val);
	end

	if type(val) == "boolean" then
		return Ast.BooleanExpression(val);
	end
end



function Ast.NopStatement()
	return {
		kind = AstKind.NopStatement;
	}
end

function Ast.IfElseExpression(condition, true_value, elseifs, false_value)
	return {
		kind = AstKind.IfElseExpression,
		condition = condition,
		true_value = true_value,
		elseifs = elseifs,
		false_value = false_value
	}
end

-- Create Ast Top Node
function Ast.TopNode(body, globalScope)
	return {
		kind = AstKind.TopNode,
		body = body,
		globalScope = globalScope,

	}
end

function Ast.TableEntry(value)
	return {
		kind = AstKind.TableEntry,
		value = value,

	}
end

function Ast.KeyedTableEntry(key, value)
	return {
		kind = AstKind.KeyedTableEntry,
		key = key,
		value = value,

	}
end

function Ast.TableConstructorExpression(entries)
	return {
		kind = AstKind.TableConstructorExpression,
		entries = entries,
	};
end

-- Create Statement Block
function Ast.Block(statements, scope)
	return {
		kind = AstKind.Block,
		statements = statements,
		scope = scope,
	}
end

-- Create Break Statement
function Ast.BreakStatement(loop, scope)
	return {
		kind = AstKind.BreakStatement,
		loop = loop,
		scope = scope,
	}
end

-- Create Continue Statement
function Ast.ContinueStatement(loop, scope)
	return {
		kind = AstKind.ContinueStatement,
		loop = loop,
		scope = scope,
	}
end

function Ast.PassSelfFunctionCallStatement(base, passSelfFunctionName, args)
	return {
		kind = AstKind.PassSelfFunctionCallStatement,
		base = base,
		passSelfFunctionName = passSelfFunctionName,
		args = args,
	}
end

function Ast.AssignmentStatement(lhs, rhs)
	if(#lhs < 1) then
		print(debug.traceback());
		error("Something went wrong!");
	end
	return {
		kind = AstKind.AssignmentStatement,
		lhs = lhs,
		rhs = rhs,
	}
end

function Ast.CompoundAddStatement(lhs, rhs)
	return {
		kind = AstKind.CompoundAddStatement,
		lhs = lhs,
		rhs = rhs,
	}
end

function Ast.CompoundSubStatement(lhs, rhs)
	return {
		kind = AstKind.CompoundSubStatement,
		lhs = lhs,
		rhs = rhs,
	}
end

function Ast.CompoundMulStatement(lhs, rhs)
	return {
		kind = AstKind.CompoundMulStatement,
		lhs = lhs,
		rhs = rhs,
	}
end

function Ast.CompoundDivStatement(lhs, rhs)
	return {
		kind = AstKind.CompoundDivStatement,
		lhs = lhs,
		rhs = rhs,
	}
end

function Ast.CompoundPowStatement(lhs, rhs)
	return {
		kind = AstKind.CompoundPowStatement,
		lhs = lhs,
		rhs = rhs,
	}
end

function Ast.CompoundModStatement(lhs, rhs)
	return {
		kind = AstKind.CompoundModStatement,
		lhs = lhs,
		rhs = rhs,
	}
end

function Ast.CompoundConcatStatement(lhs, rhs)
	return {
		kind = AstKind.CompoundConcatStatement,
		lhs = lhs,
		rhs = rhs,
	}
end

function Ast.FunctionCallStatement(base, args)
	return {
		kind = AstKind.FunctionCallStatement,
		base = base,
		args = args,
	}
end

function Ast.ReturnStatement(args)
	return {
		kind = AstKind.ReturnStatement,
		args = args,
	}
end

function Ast.DoStatement(body)
	return {
		kind = AstKind.DoStatement,
		body = body,
	}
end

function Ast.WhileStatement(body, condition, parentScope)
	return {
		kind = AstKind.WhileStatement,
		body = body,
		condition = condition,
		parentScope = parentScope,
	}
end

function Ast.ForInStatement(scope, vars, expressions, body, parentScope)
	return {
		kind = AstKind.ForInStatement,
		scope = scope,
		ids = vars,
		vars = vars,
		expressions = expressions,
		body = body,
		parentScope = parentScope,
	}
end

function Ast.ForStatement(scope, id, initialValue, finalValue, incrementBy, body, parentScope)
	return {
		kind = AstKind.ForStatement,
		scope = scope,
		id = id,
		initialValue = initialValue,
		finalValue = finalValue,
		incrementBy = incrementBy,
		body = body,
		parentScope = parentScope,
	}
end

function Ast.RepeatStatement(condition, body, parentScope)
	return {
		kind = AstKind.RepeatStatement,
		body = body,
		condition = condition,
		parentScope = parentScope,
	}
end

function Ast.IfStatement(condition, body, elseifs, elsebody)
	return {
		kind = AstKind.IfStatement,
		condition = condition,
		body = body,
		elseifs = elseifs,
		elsebody = elsebody,
	}
end

function Ast.FunctionDeclaration(scope, id, indices, args, body)
	return {
		kind = AstKind.FunctionDeclaration,
		scope = scope,
		baseScope = scope,
		id = id,
		baseId = id,
		indices = indices,
		args = args,
		body = body,
		getName = function(self)
			return self.scope:getVariableName(self.id);
		end,
	}
end

function Ast.LocalFunctionDeclaration(scope, id, args, body)
	return {
		kind = AstKind.LocalFunctionDeclaration,
		scope = scope,
		id = id,
		args = args,
		body = body,
		getName = function(self)
			return self.scope:getVariableName(self.id);
		end,
	}
end

function Ast.LocalVariableDeclaration(scope, ids, expressions)
	return {
		kind = AstKind.LocalVariableDeclaration,
		scope = scope,
		ids = ids,
		expressions = expressions,
	}
end

function Ast.VarargExpression()
	return {
		kind = AstKind.VarargExpression;
		isConstant = false,
	}
end

function Ast.BooleanExpression(value)
	return {
		kind = AstKind.BooleanExpression,
		isConstant = true,
		value = value,
	}
end

function Ast.NilExpression()
	return {
		kind = AstKind.NilExpression,
		isConstant = true,
		value = nil,
	}
end

function Ast.NumberExpression(value)
	return {
		kind = AstKind.NumberExpression,
		isConstant = true,
		value = value,
	}
end

function Ast.StringExpression(value)
	return {
		kind = AstKind.StringExpression,
		isConstant = true,
		value = value,
	}
end

function Ast.OrExpression(lhs, rhs, simplify)
	if(simplify and rhs.isConstant and lhs.isConstant) then
		local success, val = pcall(function() return lhs.value or rhs.value end);
		if success then
			return Ast.ConstantNode(val);
		end
	end

	return {
		kind = AstKind.OrExpression,
		lhs = lhs,
		rhs = rhs,
		isConstant = false,
	}
end

function Ast.AndExpression(lhs, rhs, simplify)
	if(simplify and rhs.isConstant and lhs.isConstant) then
		local success, val = pcall(function() return lhs.value and rhs.value end);
		if success then
			return Ast.ConstantNode(val);
		end
	end

	return {
		kind = AstKind.AndExpression,
		lhs = lhs,
		rhs = rhs,
		isConstant = false,
	}
end

function Ast.LessThanExpression(lhs, rhs, simplify)
	if(simplify and rhs.isConstant and lhs.isConstant) then
		local success, val = pcall(function() return lhs.value < rhs.value end);
		if success then
			return Ast.ConstantNode(val);
		end
	end

	return {
		kind = AstKind.LessThanExpression,
		lhs = lhs,
		rhs = rhs,
		isConstant = false,
	}
end

function Ast.GreaterThanExpression(lhs, rhs, simplify)
	if(simplify and rhs.isConstant and lhs.isConstant) then
		local success, val = pcall(function() return lhs.value > rhs.value end);
		if success then
			return Ast.ConstantNode(val);
		end
	end

	return {
		kind = AstKind.GreaterThanExpression,
		lhs = lhs,
		rhs = rhs,
		isConstant = false,
	}
end

function Ast.LessThanOrEqualsExpression(lhs, rhs, simplify)
	if(simplify and rhs.isConstant and lhs.isConstant) then
		local success, val = pcall(function() return lhs.value <= rhs.value end);
		if success then
			return Ast.ConstantNode(val);
		end
	end

	return {
		kind = AstKind.LessThanOrEqualsExpression,
		lhs = lhs,
		rhs = rhs,
		isConstant = false,
	}
end

function Ast.GreaterThanOrEqualsExpression(lhs, rhs, simplify)
	if(simplify and rhs.isConstant and lhs.isConstant) then
		local success, val = pcall(function() return lhs.value >= rhs.value end);
		if success then
			return Ast.ConstantNode(val);
		end
	end

	return {
		kind = AstKind.GreaterThanOrEqualsExpression,
		lhs = lhs,
		rhs = rhs,
		isConstant = false,
	}
end

function Ast.NotEqualsExpression(lhs, rhs, simplify)
	if(simplify and rhs.isConstant and lhs.isConstant) then
		local success, val = pcall(function() return lhs.value ~= rhs.value end);
		if success then
			return Ast.ConstantNode(val);
		end
	end

	return {
		kind = AstKind.NotEqualsExpression,
		lhs = lhs,
		rhs = rhs,
		isConstant = false,
	}
end

function Ast.EqualsExpression(lhs, rhs, simplify)
	if(simplify and rhs.isConstant and lhs.isConstant) then
		local success, val = pcall(function() return lhs.value == rhs.value end);
		if success then
			return Ast.ConstantNode(val);
		end
	end

	return {
		kind = AstKind.EqualsExpression,
		lhs = lhs,
		rhs = rhs,
		isConstant = false,
	}
end

function Ast.StrCatExpression(lhs, rhs, simplify)
	if(simplify and rhs.isConstant and lhs.isConstant) then
		local success, val = pcall(function() return lhs.value .. rhs.value end);
		if success then
			return Ast.ConstantNode(val);
		end
	end

	return {
		kind = AstKind.StrCatExpression,
		lhs = lhs,
		rhs = rhs,
		isConstant = false,
	}
end

function Ast.AddExpression(lhs, rhs, simplify)
	if(simplify and rhs.isConstant and lhs.isConstant) then
		local success, val = pcall(function() return lhs.value + rhs.value end);
		if success then
			return Ast.ConstantNode(val);
		end
	end

	return {
		kind = AstKind.AddExpression,
		lhs = lhs,
		rhs = rhs,
		isConstant = false,
	}
end

function Ast.SubExpression(lhs, rhs, simplify)
	if(simplify and rhs.isConstant and lhs.isConstant) then
		local success, val = pcall(function() return lhs.value - rhs.value end);
		if success then
			return Ast.ConstantNode(val);
		end
	end

	return {
		kind = AstKind.SubExpression,
		lhs = lhs,
		rhs = rhs,
		isConstant = false,
	}
end

function Ast.MulExpression(lhs, rhs, simplify)
	if(simplify and rhs.isConstant and lhs.isConstant) then
		local success, val = pcall(function() return lhs.value * rhs.value end);
		if success then
			return Ast.ConstantNode(val);
		end
	end

	return {
		kind = AstKind.MulExpression,
		lhs = lhs,
		rhs = rhs,
		isConstant = false,
	}
end

function Ast.DivExpression(lhs, rhs, simplify)
	if(simplify and rhs.isConstant and lhs.isConstant and rhs.value ~= 0) then
		local success, val = pcall(function() return lhs.value / rhs.value end);
		if success then
			return Ast.ConstantNode(val);
		end
	end

	return {
		kind = AstKind.DivExpression,
		lhs = lhs,
		rhs = rhs,
		isConstant = false,
	}
end

function Ast.ModExpression(lhs, rhs, simplify)
	if(simplify and rhs.isConstant and lhs.isConstant) then
		local success, val = pcall(function() return lhs.value % rhs.value end);
		if success then
			return Ast.ConstantNode(val);
		end
	end

	return {
		kind = AstKind.ModExpression,
		lhs = lhs,
		rhs = rhs,
		isConstant = false,
	}
end

function Ast.NotExpression(rhs, simplify)
	if(simplify and rhs.isConstant) then
		local success, val = pcall(function() return not rhs.value end);
		if success then
			return Ast.ConstantNode(val);
		end
	end

	return {
		kind = AstKind.NotExpression,
		rhs = rhs,
		isConstant = false,
	}
end

function Ast.NegateExpression(rhs, simplify)
	if(simplify and rhs.isConstant) then
		local success, val = pcall(function() return -rhs.value end);
		if success then
			return Ast.ConstantNode(val);
		end
	end

	return {
		kind = AstKind.NegateExpression,
		rhs = rhs,
		isConstant = false,
	}
end

function Ast.LenExpression(rhs, simplify)
	if(simplify and rhs.isConstant) then
		local success, val = pcall(function() return #rhs.value end);
		if success then
			return Ast.ConstantNode(val);
		end
	end

	return {
		kind = AstKind.LenExpression,
		rhs = rhs,
		isConstant = false,
	}
end

function Ast.PowExpression(lhs, rhs, simplify)
	if(simplify and rhs.isConstant and lhs.isConstant) then
		local success, val = pcall(function() return lhs.value ^ rhs.value end);
		if success then
			return Ast.ConstantNode(val);
		end
	end

	return {
		kind = AstKind.PowExpression,
		lhs = lhs,
		rhs = rhs,
		isConstant = false,
	}
end

function Ast.IndexExpression(base, index)
	return {
		kind = AstKind.IndexExpression,
		base = base,
		index = index,
		isConstant = false,
	}
end

function Ast.AssignmentIndexing(base, index)
	return {
		kind = AstKind.AssignmentIndexing,
		base = base,
		index = index,
		isConstant = false,
	}
end

function Ast.PassSelfFunctionCallExpression(base, passSelfFunctionName, args)
	return {
		kind = AstKind.PassSelfFunctionCallExpression,
		base = base,
		passSelfFunctionName = passSelfFunctionName,
		args = args,

	}
end

function Ast.FunctionCallExpression(base, args)
	return {
		kind = AstKind.FunctionCallExpression,
		base = base,
		args = args,
	}
end

function Ast.VariableExpression(scope, id)
	scope:addReference(id);
	return {
		kind = AstKind.VariableExpression,
		scope = scope,
		id = id,
		getName = function(self)
			return self.scope.getVariableName(self.id);
		end,
	}
end

function Ast.AssignmentVariable(scope, id)
	scope:addReference(id);
	return {
		kind = AstKind.AssignmentVariable,
		scope = scope,
		id = id,
		getName = function(self)
			return self.scope.getVariableName(self.id);
		end,
	}
end

function Ast.FunctionLiteralExpression(args, body)
	return {
		kind = AstKind.FunctionLiteralExpression,
		args = args,
		body = body,
	}
end



return Ast;
`,"prometheus.compiler.block":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- block.lua
--
-- Block management for the compiler

local Scope = require("prometheus.scope");
local util = require("prometheus.util");

local lookupify = util.lookupify;

return function(Compiler)
    function Compiler:createBlock()
        local id;
        repeat
            id = math.random(0, 2^24)
        until not self.usedBlockIds[id];
        self.usedBlockIds[id] = true;

        local scope = Scope:new(self.containerFuncScope);
        local block = {
            id = id;
            statements = {};
            scope = scope;
            advanceToNextBlock = true;
        };
        table.insert(self.blocks, block);
        return block;
    end

    function Compiler:setActiveBlock(block)
        self.activeBlock = block;
    end

    function Compiler:addStatement(statement, writes, reads, usesUpvals)
        if(self.activeBlock.advanceToNextBlock) then
            table.insert(self.activeBlock.statements, {
                statement = statement,
                writes = lookupify(writes),
                reads = lookupify(reads),
                usesUpvals = usesUpvals or false,
            });
        end
    end
end

`,"prometheus.compiler.compile_core":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- compile_core.lua
-- This Script contains the core compilation functions: compileTopNode, compileFunction, compileBlock,
-- compileStatement, and compileExpression

local compileTop = require("prometheus.compiler.compile_top");
local statementHandlers = require("prometheus.compiler.statements");
local expressionHandlers = require("prometheus.compiler.expressions");
local Ast = require("prometheus.ast");
local logger = require("logger");

return function(Compiler)
    compileTop(Compiler);

    function Compiler:compileStatement(statement, funcDepth)
        local handler = statementHandlers[statement.kind];
        if handler then
            handler(self, statement, funcDepth);
            return;
        end
        logger:error(string.format("%s is not a compileable statement!", statement.kind));
    end

    function Compiler:compileExpression(expression, funcDepth, numReturns)
        local handler = expressionHandlers[expression.kind];
        if handler then
            return handler(self, expression, funcDepth, numReturns);
        end
        logger:error(string.format("%s is not an compliable expression!", expression.kind));
    end
end
`,"prometheus.compiler.compile_top":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- compile_top.lua
--
-- This Script contains the compilation of the top node, function, and block.

local Ast = require("prometheus.ast");
local util = require("prometheus.util");
local visitast = require("prometheus.visitast");

local lookupify = util.lookupify;
local AstKind = Ast.AstKind;

return function(Compiler)
    function Compiler:compileTopNode(node)
        local startBlock = self:createBlock();
        local scope = startBlock.scope;
        self.startBlockId = startBlock.id;
        self:setActiveBlock(startBlock);

        local varAccessLookup = lookupify{
            AstKind.AssignmentVariable,
            AstKind.VariableExpression,
            AstKind.FunctionDeclaration,
            AstKind.LocalFunctionDeclaration,
        }

        local functionLookup = lookupify{
            AstKind.FunctionDeclaration,
            AstKind.LocalFunctionDeclaration,
            AstKind.FunctionLiteralExpression,
            AstKind.TopNode,
        }
        visitast(node, function(node, data)
            if node.kind == AstKind.Block then
                node.scope.__depth = data.functionData.depth;
            end

            if varAccessLookup[node.kind] then
                if not node.scope.isGlobal then
                    if node.scope.__depth < data.functionData.depth then
                        if not self:isUpvalue(node.scope, node.id) then
                            self:makeUpvalue(node.scope, node.id);
                        end
                    end
                end
            end
        end, nil, nil)

        self.varargReg = self:allocRegister(true);
        scope:addReferenceToHigherScope(self.containerFuncScope, self.argsVar);
        scope:addReferenceToHigherScope(self.scope, self.selectVar);
        scope:addReferenceToHigherScope(self.scope, self.unpackVar);
        self:addStatement(self:setRegister(scope, self.varargReg, Ast.VariableExpression(self.containerFuncScope, self.argsVar)), {self.varargReg}, {}, false);

        self:compileBlock(node.body, 0);
        if(self.activeBlock.advanceToNextBlock) then
            self:addStatement(self:setPos(self.activeBlock.scope, nil), {self.POS_REGISTER}, {}, false);
            self:addStatement(self:setReturn(self.activeBlock.scope, Ast.TableConstructorExpression({})), {self.RETURN_REGISTER}, {}, false)
            self.activeBlock.advanceToNextBlock = false;
        end

        self:resetRegisters();
    end

    function Compiler:compileFunction(node, funcDepth)
        funcDepth = funcDepth + 1;
        local oldActiveBlock = self.activeBlock;

        local upperVarargReg = self.varargReg;
        self.varargReg = nil;

        local upvalueExpressions = {};
        local upvalueIds = {};
        local usedRegs = {};

        local oldGetUpvalueId = self.getUpvalueId;
        self.getUpvalueId = function(self, scope, id)
            if(not upvalueIds[scope]) then
                upvalueIds[scope] = {};
            end
            if(upvalueIds[scope][id]) then
                return upvalueIds[scope][id];
            end
            local scopeFuncDepth = self.scopeFunctionDepths[scope];
            local expression;
            if(scopeFuncDepth == funcDepth) then
                oldActiveBlock.scope:addReferenceToHigherScope(self.scope, self.allocUpvalFunction);
                expression = Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.allocUpvalFunction), {});
            elseif(scopeFuncDepth == funcDepth - 1) then
                local varReg = self:getVarRegister(scope, id, scopeFuncDepth, nil);
                expression = self:register(oldActiveBlock.scope, varReg);
                table.insert(usedRegs, varReg);
            else
                local higherId = oldGetUpvalueId(self, scope, id);
                oldActiveBlock.scope:addReferenceToHigherScope(self.containerFuncScope, self.currentUpvaluesVar);
                expression = Ast.IndexExpression(Ast.VariableExpression(self.containerFuncScope, self.currentUpvaluesVar), Ast.NumberExpression(higherId));
            end
            table.insert(upvalueExpressions, Ast.TableEntry(expression));
            local uid = #upvalueExpressions;
            upvalueIds[scope][id] = uid;
            return uid;
        end

        local block = self:createBlock();
        self:setActiveBlock(block);
        local scope = self.activeBlock.scope;
        self:pushRegisterUsageInfo();
        for i, arg in ipairs(node.args) do
            if(arg.kind == AstKind.VariableExpression) then
                if(self:isUpvalue(arg.scope, arg.id)) then
                    scope:addReferenceToHigherScope(self.scope, self.allocUpvalFunction);
                    local argReg = self:getVarRegister(arg.scope, arg.id, funcDepth, nil);
                    self:addStatement(self:setRegister(scope, argReg, Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.allocUpvalFunction), {})), {argReg}, {}, false);
                    self:addStatement(self:setUpvalueMember(scope, self:register(scope, argReg), Ast.IndexExpression(Ast.VariableExpression(self.containerFuncScope, self.argsVar), Ast.NumberExpression(i))), {}, {argReg}, true);
                else
                    local argReg = self:getVarRegister(arg.scope, arg.id, funcDepth, nil);
                    scope:addReferenceToHigherScope(self.containerFuncScope, self.argsVar);
                    self:addStatement(self:setRegister(scope, argReg, Ast.IndexExpression(Ast.VariableExpression(self.containerFuncScope, self.argsVar), Ast.NumberExpression(i))), {argReg}, {}, false);
                end
            else
                self.varargReg = self:allocRegister(true);
                scope:addReferenceToHigherScope(self.containerFuncScope, self.argsVar);
                scope:addReferenceToHigherScope(self.scope, self.selectVar);
                scope:addReferenceToHigherScope(self.scope, self.unpackVar);
                self:addStatement(self:setRegister(scope, self.varargReg, Ast.TableConstructorExpression({
                    Ast.TableEntry(Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.selectVar), {
                        Ast.NumberExpression(i);
                        Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.unpackVar), {
                            Ast.VariableExpression(self.containerFuncScope, self.argsVar),
                        });
                    })),
                })), {self.varargReg}, {}, false);
            end
        end

        self:compileBlock(node.body, funcDepth);
        if(self.activeBlock.advanceToNextBlock) then
            self:addStatement(self:setPos(self.activeBlock.scope, nil), {self.POS_REGISTER}, {}, false);
            self:addStatement(self:setReturn(self.activeBlock.scope, Ast.TableConstructorExpression({})), {self.RETURN_REGISTER}, {}, false);
            self.activeBlock.advanceToNextBlock = false;
        end

        if(self.varargReg) then
            self:freeRegister(self.varargReg, true);
        end
        self.varargReg = upperVarargReg;
        self.getUpvalueId = oldGetUpvalueId;

        self:popRegisterUsageInfo();
        self:setActiveBlock(oldActiveBlock);

        local scope = self.activeBlock.scope;

        local retReg = self:allocRegister(false);

        local isVarargFunction = #node.args > 0 and node.args[#node.args].kind == AstKind.VarargExpression;

        local retrieveExpression
        if isVarargFunction then
            scope:addReferenceToHigherScope(self.scope, self.createVarargClosureVar);
            retrieveExpression = Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.createVarargClosureVar), {
                self:obfuscateBlockId(block.id),
                Ast.TableConstructorExpression(upvalueExpressions)
            });
        else
            local varScope, var = self:getCreateClosureVar(#node.args + math.random(0, 5));
            scope:addReferenceToHigherScope(varScope, var);
            retrieveExpression = Ast.FunctionCallExpression(Ast.VariableExpression(varScope, var), {
                self:obfuscateBlockId(block.id),
                Ast.TableConstructorExpression(upvalueExpressions)
            });
        end

        self:addStatement(self:setRegister(scope, retReg, retrieveExpression), {retReg}, usedRegs, false);
        return retReg;
    end

    function Compiler:compileBlock(block, funcDepth)
        for i, stat in ipairs(block.statements) do
            self:compileStatement(stat, funcDepth);
        end

        local scope = self.activeBlock.scope;
        for id, name in ipairs(block.scope.variables) do
            local varReg = self:getVarRegister(block.scope, id, funcDepth, nil);
            if self:isUpvalue(block.scope, id) then
                scope:addReferenceToHigherScope(self.scope, self.freeUpvalueFunc);
                self:addStatement(self:setRegister(scope, varReg, Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.freeUpvalueFunc), {
                    self:register(scope, varReg)
                })), {varReg}, {varReg}, false);
            else
                self:addStatement(self:setRegister(scope, varReg, Ast.NilExpression()), {varReg}, {}, false);
            end
            self:freeRegister(varReg, true);
        end
    end
end

`,"prometheus.compiler.compiler":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- compiler.lua
--
-- This Script is the main compiler module.

local Ast = require("prometheus.ast");
local Scope = require("prometheus.scope");
local util = require("prometheus.util");

local lookupify = util.lookupify;
local AstKind = Ast.AstKind;

local unpack = unpack or table.unpack;

local blockModule = require("prometheus.compiler.block");
local registerModule = require("prometheus.compiler.register");
local upvalueModule = require("prometheus.compiler.upvalue");
local emitModule = require("prometheus.compiler.emit");
local compileCoreModule = require("prometheus.compiler.compile_core");
local Disguise = require("prometheus.compiler.disguise");

local Compiler = {};

function Compiler:new()
    local compiler = {
        blocks = {};
        registers = {};
        activeBlock = nil;
        registersForVar = {};
        usedRegisters = 0;
        maxUsedRegister = 0;
        registerVars = {};

        VAR_REGISTER = newproxy(false);
        RETURN_ALL = newproxy(false);
        POS_REGISTER = newproxy(false);
        RETURN_REGISTER = newproxy(false);
        UPVALUE = newproxy(false);

        BIN_OPS = lookupify{
            AstKind.LessThanExpression,
            AstKind.GreaterThanExpression,
            AstKind.LessThanOrEqualsExpression,
            AstKind.GreaterThanOrEqualsExpression,
            AstKind.NotEqualsExpression,
            AstKind.EqualsExpression,
            AstKind.StrCatExpression,
            AstKind.AddExpression,
            AstKind.SubExpression,
            AstKind.MulExpression,
            AstKind.DivExpression,
            AstKind.ModExpression,
            AstKind.PowExpression,
        };
    };

    setmetatable(compiler, self);
    self.__index = self;

    return compiler;
end

blockModule(Compiler);
registerModule(Compiler);
upvalueModule(Compiler);
emitModule(Compiler);
compileCoreModule(Compiler);

function Compiler:pushRegisterUsageInfo()
    table.insert(self.registerUsageStack, {
        usedRegisters = self.usedRegisters;
        registers = self.registers;
    });
    self.usedRegisters = 0;
    self.registers = {};
end

function Compiler:popRegisterUsageInfo()
    local info = table.remove(self.registerUsageStack);
    self.usedRegisters = info.usedRegisters;
    self.registers = info.registers;
end

function Compiler:compile(ast)
    self.blocks = {};
    self.registers = {};
    self.activeBlock = nil;
    self.registersForVar = {};
    self.scopeFunctionDepths = {};
    self.maxUsedRegister = 0;
    self.usedRegisters = 0;
    self.registerVars = {};
    self.usedBlockIds = {};

    self.upvalVars = {};
    self.registerUsageStack = {};

    self.upvalsProxyLenReturn = math.random(-2^22, 2^22);

    -- Per-build disguise state. Everything below is derived from a private RNG
    -- so the emitted layout differs on every build, independently of the
    -- global math.random stream used by the other steps.
    local buildSeed = math.random(1, 2^30);
    local nextRandom = (function(seed)
        local state = seed % 2147483647;
        if state == 0 then state = 1; end
        return function(limit)
            state = (state * 48271) % 2147483647;
            if not limit then return state end;
            return (state % limit) + 1;
        end;
    end)(buildSeed);
    self.buildSeed = buildSeed;
    self.nextBuildRandom = nextRandom;
    self.offsetPool = Disguise.offsetPool(nextRandom);

    local newGlobalScope = Scope:newGlobal();
    local psc = Scope:new(newGlobalScope, nil);

    local _, getfenvVar = newGlobalScope:resolve("getfenv");
    local _, tableVar = newGlobalScope:resolve("table");
    local _, unpackVar = newGlobalScope:resolve("unpack");
    local _, envVar = newGlobalScope:resolve("_ENV");
    local _, newproxyVar = newGlobalScope:resolve("newproxy");
    local _, setmetatableVar = newGlobalScope:resolve("setmetatable");
    local _, getmetatableVar = newGlobalScope:resolve("getmetatable");
    local _, selectVar = newGlobalScope:resolve("select");

    psc:addReferenceToHigherScope(newGlobalScope, getfenvVar, 2);
    psc:addReferenceToHigherScope(newGlobalScope, tableVar);
    psc:addReferenceToHigherScope(newGlobalScope, unpackVar);
    psc:addReferenceToHigherScope(newGlobalScope, envVar);
    psc:addReferenceToHigherScope(newGlobalScope, newproxyVar);
    psc:addReferenceToHigherScope(newGlobalScope, setmetatableVar);
    psc:addReferenceToHigherScope(newGlobalScope, getmetatableVar);

    self.scope = Scope:new(psc);
    self.envVar = self.scope:addVariable();
    self.containerFuncVar = self.scope:addVariable();
    self.unpackVar = self.scope:addVariable();
    self.newproxyVar = self.scope:addVariable();
    self.setmetatableVar = self.scope:addVariable();
    self.getmetatableVar = self.scope:addVariable();
    self.selectVar = self.scope:addVariable();

    local argVar = self.scope:addVariable();

    self.containerFuncScope = Scope:new(self.scope);
    self.whileScope = Scope:new(self.containerFuncScope);

    self.posVar = self.containerFuncScope:addVariable();
    self.argsVar = self.containerFuncScope:addVariable();
    self.currentUpvaluesVar = self.containerFuncScope:addVariable();
    self.detectGcCollectVar = self.containerFuncScope:addVariable();
    self.returnVar = self.containerFuncScope:addVariable();

    self.upvaluesTable = self.scope:addVariable();
    self.upvaluesReferenceCountsTable = self.scope:addVariable();
    self.allocUpvalFunction = self.scope:addVariable();
    self.currentUpvalId = self.scope:addVariable();

    self.upvaluesProxyFunctionVar = self.scope:addVariable();
    self.upvaluesGcFunctionVar = self.scope:addVariable();
    self.freeUpvalueFunc = self.scope:addVariable();

    self.createClosureVars = {};
    self.createVarargClosureVar = self.scope:addVariable();
    local createClosureScope = Scope:new(self.scope);
    local createClosurePosArg = createClosureScope:addVariable();
    local createClosureUpvalsArg = createClosureScope:addVariable();
    local createClosureProxyObject = createClosureScope:addVariable();
    local createClosureFuncVar = createClosureScope:addVariable();

    local createClosureSubScope = Scope:new(createClosureScope);

    local upvalEntries = {};
    local upvalueIds = {};
    self.getUpvalueId = function(self, scope, id)
        local expression;
        local scopeFuncDepth = self.scopeFunctionDepths[scope];
        if(scopeFuncDepth == 0) then
            if upvalueIds[id] then
                return upvalueIds[id];
            end
            expression = Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.allocUpvalFunction), {});
        else
            require("logger"):error("Unresolved Upvalue, this error should not occur!");
        end
        table.insert(upvalEntries, Ast.TableEntry(expression));
        local uid = #upvalEntries;
        upvalueIds[id] = uid;
        return uid;
    end

    createClosureSubScope:addReferenceToHigherScope(self.scope, self.containerFuncVar);
    createClosureSubScope:addReferenceToHigherScope(createClosureScope, createClosurePosArg)
    createClosureSubScope:addReferenceToHigherScope(createClosureScope, createClosureUpvalsArg, 1)
    createClosureScope:addReferenceToHigherScope(self.scope, self.upvaluesProxyFunctionVar)
    createClosureSubScope:addReferenceToHigherScope(createClosureScope, createClosureProxyObject);

    self:compileTopNode(ast);

    local functionNodeAssignments = {
        {
            var = Ast.AssignmentVariable(self.scope, self.containerFuncVar),
            val = Ast.FunctionLiteralExpression({
                Ast.VariableExpression(self.containerFuncScope, self.posVar),
                Ast.VariableExpression(self.containerFuncScope, self.argsVar),
                Ast.VariableExpression(self.containerFuncScope, self.currentUpvaluesVar),
                Ast.VariableExpression(self.containerFuncScope, self.detectGcCollectVar)
            }, self:emitContainerFuncBody());
        }, {
            var = Ast.AssignmentVariable(self.scope, self.createVarargClosureVar),
            val = Ast.FunctionLiteralExpression({
                    Ast.VariableExpression(createClosureScope, createClosurePosArg),
                    Ast.VariableExpression(createClosureScope, createClosureUpvalsArg),
                },
                Ast.Block({
                    Ast.LocalVariableDeclaration(createClosureScope, {
                        createClosureProxyObject
                    }, {
                        Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.upvaluesProxyFunctionVar), {
                            Ast.VariableExpression(createClosureScope, createClosureUpvalsArg)
                        })
                    }),
                    Ast.LocalVariableDeclaration(createClosureScope, {createClosureFuncVar},{
                        Ast.FunctionLiteralExpression({
                            Ast.VarargExpression();
                        },
                        Ast.Block({
                            Ast.ReturnStatement{
                                Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.containerFuncVar), {
                                    Ast.VariableExpression(createClosureScope, createClosurePosArg),
                                    Ast.TableConstructorExpression({Ast.TableEntry(Ast.VarargExpression())}),
                                    Ast.VariableExpression(createClosureScope, createClosureUpvalsArg),
                                    Ast.VariableExpression(createClosureScope, createClosureProxyObject)
                                })
                            }
                        }, createClosureSubScope)
                        );
                    });
                    Ast.ReturnStatement{Ast.VariableExpression(createClosureScope, createClosureFuncVar)};
                }, createClosureScope)
            );
        }, {
            var = Ast.AssignmentVariable(self.scope, self.upvaluesTable),
            val = Ast.TableConstructorExpression({}),
        }, {
            var = Ast.AssignmentVariable(self.scope, self.upvaluesReferenceCountsTable),
            val = Ast.TableConstructorExpression({}),
        }, {
            var = Ast.AssignmentVariable(self.scope, self.allocUpvalFunction),
            val = self:createAllocUpvalFunction(),
        }, {
            var = Ast.AssignmentVariable(self.scope, self.currentUpvalId),
            val = Ast.NumberExpression(0),
        }, {
            var = Ast.AssignmentVariable(self.scope, self.upvaluesProxyFunctionVar),
            val = self:createUpvaluesProxyFunc(),
        }, {
            var = Ast.AssignmentVariable(self.scope, self.upvaluesGcFunctionVar),
            val = self:createUpvaluesGcFunc(),
        }, {
            var = Ast.AssignmentVariable(self.scope, self.freeUpvalueFunc),
            val = self:createFreeUpvalueFunc(),
        },
    }

    local tbl = {
        Ast.VariableExpression(self.scope, self.containerFuncVar),
        Ast.VariableExpression(self.scope, self.createVarargClosureVar),
        Ast.VariableExpression(self.scope, self.upvaluesTable),
        Ast.VariableExpression(self.scope, self.upvaluesReferenceCountsTable),
        Ast.VariableExpression(self.scope, self.allocUpvalFunction),
        Ast.VariableExpression(self.scope, self.currentUpvalId),
        Ast.VariableExpression(self.scope, self.upvaluesProxyFunctionVar),
        Ast.VariableExpression(self.scope, self.upvaluesGcFunctionVar),
        Ast.VariableExpression(self.scope, self.freeUpvalueFunc),
    };
    for i, entry in pairs(self.createClosureVars) do
        table.insert(functionNodeAssignments, entry);
        table.insert(tbl, Ast.VariableExpression(entry.var.scope, entry.var.id));
    end

    util.shuffle(functionNodeAssignments);
    local assignmentStatLhs, assignmentStatRhs = {}, {};
    for i, v in ipairs(functionNodeAssignments) do
        assignmentStatLhs[i] = v.var;
        assignmentStatRhs[i] = v.val;
    end


    -- NEW: Position Shuffler
    local ids = util.shuffle({1, 2, 3, 4, 5, 6, 7});

    local items = {
        Ast.VariableExpression(self.scope, self.envVar),
        Ast.VariableExpression(self.scope, self.unpackVar),
        Ast.VariableExpression(self.scope, self.newproxyVar),
        Ast.VariableExpression(self.scope, self.setmetatableVar),
        Ast.VariableExpression(self.scope, self.getmetatableVar),
        Ast.VariableExpression(self.scope, self.selectVar),
        Ast.VariableExpression(self.scope, argVar),
    }

    local astItems = {
        Ast.OrExpression(Ast.AndExpression(Ast.VariableExpression(newGlobalScope, getfenvVar), Ast.FunctionCallExpression(Ast.VariableExpression(newGlobalScope, getfenvVar), {})), Ast.VariableExpression(newGlobalScope, envVar));
        Ast.OrExpression(Ast.VariableExpression(newGlobalScope, unpackVar), Ast.IndexExpression(Ast.VariableExpression(newGlobalScope, tableVar), Ast.StringExpression("unpack")));
        Ast.VariableExpression(newGlobalScope, newproxyVar);
        Ast.VariableExpression(newGlobalScope, setmetatableVar);
        Ast.VariableExpression(newGlobalScope, getmetatableVar);
        Ast.VariableExpression(newGlobalScope, selectVar);
        Ast.TableConstructorExpression({
            Ast.TableEntry(Ast.VarargExpression());
        })
    }

    local functionNode = Ast.FunctionLiteralExpression({
      items[ids[1]], items[ids[2]], items[ids[3]], items[ids[4]],
      items[ids[5]], items[ids[6]], items[ids[7]],
      unpack(util.shuffle(tbl))
    }, Ast.Block({
        Ast.AssignmentStatement(assignmentStatLhs, assignmentStatRhs);
        Ast.ReturnStatement{
            Ast.FunctionCallExpression(Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.createVarargClosureVar), {
                    self:obfuscateBlockId(self.startBlockId);
                    Ast.TableConstructorExpression(upvalEntries);
                }), {Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.unpackVar), {Ast.VariableExpression(self.scope, argVar)})});
        }
    }, self.scope));

    return Ast.TopNode(Ast.Block({
        Ast.ReturnStatement{Ast.FunctionCallExpression(functionNode, {
            astItems[ids[1]], astItems[ids[2]], astItems[ids[3]], astItems[ids[4]],
            astItems[ids[5]], astItems[ids[6]], astItems[ids[7]],
        })};
    }, psc), newGlobalScope);
end

function Compiler:getCreateClosureVar(argCount)
    if not self.createClosureVars[argCount] then
        local var = Ast.AssignmentVariable(self.scope, self.scope:addVariable());
        local createClosureScope = Scope:new(self.scope);
        local createClosureSubScope = Scope:new(createClosureScope);

        local createClosurePosArg = createClosureScope:addVariable();
        local createClosureUpvalsArg = createClosureScope:addVariable();
        local createClosureProxyObject = createClosureScope:addVariable();
        local createClosureFuncVar = createClosureScope:addVariable();

        createClosureSubScope:addReferenceToHigherScope(self.scope, self.containerFuncVar);
        createClosureSubScope:addReferenceToHigherScope(createClosureScope, createClosurePosArg)
        createClosureSubScope:addReferenceToHigherScope(createClosureScope, createClosureUpvalsArg, 1)
        createClosureScope:addReferenceToHigherScope(self.scope, self.upvaluesProxyFunctionVar)
        createClosureSubScope:addReferenceToHigherScope(createClosureScope, createClosureProxyObject);

        local  argsTb, argsTb2 = {}, {};
        for i = 1, argCount do
            local arg = createClosureSubScope:addVariable()
            argsTb[i] = Ast.VariableExpression(createClosureSubScope, arg);
            argsTb2[i] = Ast.TableEntry(Ast.VariableExpression(createClosureSubScope, arg));
        end

        local val = Ast.FunctionLiteralExpression({
            Ast.VariableExpression(createClosureScope, createClosurePosArg),
            Ast.VariableExpression(createClosureScope, createClosureUpvalsArg),
        }, Ast.Block({
                Ast.LocalVariableDeclaration(createClosureScope, {
                    createClosureProxyObject
                }, {
                    Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.upvaluesProxyFunctionVar), {
                        Ast.VariableExpression(createClosureScope, createClosureUpvalsArg)
                    })
                }),
                Ast.LocalVariableDeclaration(createClosureScope, {createClosureFuncVar},{
                    Ast.FunctionLiteralExpression(argsTb,
                    Ast.Block({
                        Ast.ReturnStatement{
                            Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.containerFuncVar), {
                                Ast.VariableExpression(createClosureScope, createClosurePosArg),
                                Ast.TableConstructorExpression(argsTb2),
                                Ast.VariableExpression(createClosureScope, createClosureUpvalsArg),
                                Ast.VariableExpression(createClosureScope, createClosureProxyObject)
                            })
                        }
                    }, createClosureSubScope)
                    );
                });
                Ast.ReturnStatement{Ast.VariableExpression(createClosureScope, createClosureFuncVar)}
            }, createClosureScope)
        );
        self.createClosureVars[argCount] = {
            var = var,
            val = val,
        }
    end


    local var = self.createClosureVars[argCount].var;
    return var.scope, var.id;
end

return Compiler;
`,"prometheus.compiler.constants":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- constants.lua
--
-- This Script contains the compiler constants shared across modules.

return {
    MAX_REGS = 100,
    MAX_REGS_MUL = 0,
}

`,"prometheus.compiler.disguise":`-- This Script is Part of the Prometheus Obfuscator by levno-710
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
`,"prometheus.compiler.emit":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- emit.lua
--
-- This Script contains the container function body emission for the compiler.

local Ast = require("prometheus.ast");
local Scope = require("prometheus.scope");
local util = require("prometheus.util");
local constants = require("prometheus.compiler.constants");
local AstKind = Ast.AstKind;

local MAX_REGS = constants.MAX_REGS;

return function(Compiler)
    local function hasAnyEntries(tbl)
        return type(tbl) == "table" and next(tbl) ~= nil;
    end

    local function unionLookupTables(a, b)
        local out = {};
        for k, v in pairs(a or {}) do
            out[k] = v;
        end
        for k, v in pairs(b or {}) do
            out[k] = v;
        end
        return out;
    end

    local function canMergeParallelAssignmentStatements(statA, statB)
        if type(statA) ~= "table" or type(statB) ~= "table" then
            return false;
        end

        if statA.usesUpvals or statB.usesUpvals then
            return false;
        end

        local a = statA.statement;
        local b = statB.statement;
        if type(a) ~= "table" or type(b) ~= "table" then
            return false;
        end
        if a.kind ~= AstKind.AssignmentStatement or b.kind ~= AstKind.AssignmentStatement then
            return false;
        end

        if type(a.lhs) ~= "table" or type(a.rhs) ~= "table" or type(b.lhs) ~= "table" or type(b.rhs) ~= "table" then
            return false;
        end

        if #a.lhs ~= #a.rhs or #b.lhs ~= #b.rhs then
            return false;
        end

        -- Cap merged assignments so expression list never exceeds parser recursion / register limits
        if #a.lhs + #b.lhs > 16 then
            return false;
        end

        -- Avoid merging vararg/call assignments because they can affect multi-return behavior.
        local function hasUnsafeRhs(rhsList)
            for _, rhsExpr in ipairs(rhsList) do
                if type(rhsExpr) ~= "table" then
                    return true;
                end
                local kind = rhsExpr.kind;
                if kind == AstKind.FunctionCallExpression or kind == AstKind.PassSelfFunctionCallExpression or kind == AstKind.VarargExpression then
                    return true;
                end
            end
            return false;
        end
        if hasUnsafeRhs(a.rhs) or hasUnsafeRhs(b.rhs) then
            return false;
        end

        local aReads = type(statA.reads) == "table" and statA.reads or {};
        local aWrites = type(statA.writes) == "table" and statA.writes or {};
        local bReads = type(statB.reads) == "table" and statB.reads or {};
        local bWrites = type(statB.writes) == "table" and statB.writes or {};

        -- Allow merging even if one statement has no writes (e.g., x = o(x) style assignments)
        -- Only require that at least one of them has writes
        if not hasAnyEntries(aWrites) and not hasAnyEntries(bWrites) then
            return false;
        end

        for r in pairs(aReads) do
            if bWrites[r] then
                return false;
            end
        end

        for r, b in pairs(aWrites) do
            if bWrites[r] or bReads[r] then
                return false;
            end
        end

        return true;
    end

    local function mergeParallelAssignmentStatements(statA, statB)
        local lhs = {};
        local rhs = {};
        local aLhs, bLhs = statA.statement.lhs, statB.statement.lhs;
        local aRhs, bRhs = statA.statement.rhs, statB.statement.rhs;
        for i = 1, #aLhs do lhs[i] = aLhs[i]; end
        for i = 1, #bLhs do lhs[#aLhs + i] = bLhs[i]; end
        for i = 1, #aRhs do rhs[i] = aRhs[i]; end
        for i = 1, #bRhs do rhs[#aRhs + i] = bRhs[i]; end

        return {
            statement = Ast.AssignmentStatement(lhs, rhs),
            writes = unionLookupTables(statA.writes, statB.writes),
            reads = unionLookupTables(statA.reads, statB.reads),
            usesUpvals = statA.usesUpvals or statB.usesUpvals,
        };
    end

    local function mergeAdjacentParallelAssignments(blockstats)
        local merged = {};
        local i = 1;
        while i <= #blockstats do
            local stat = blockstats[i];
            i = i + 1;

            while i <= #blockstats and canMergeParallelAssignmentStatements(stat, blockstats[i]) do
                stat = mergeParallelAssignmentStatements(stat, blockstats[i]);
                i = i + 1;
            end

            table.insert(merged, stat);
        end
        return merged;
    end

    function Compiler:emitContainerFuncBody()
        local blocks = {};

        local function injectLocalJunk(blockScope, blockstats)
            local junkType = math.random(1, 4);
            if junkType == 1 then
                local d1 = blockScope:addVariable()
                local d2 = blockScope:addVariable()
                local d3 = blockScope:addVariable()

                table.insert(blockstats, Ast.LocalVariableDeclaration(blockScope, {d1, d2, d3}, {
                    Ast.NumberExpression(math.random(10, 1000)),
                    Ast.NumberExpression(math.random(10, 1000)),
                    Ast.NumberExpression(math.random(10, 1000))
                }))

                table.insert(blockstats, Ast.AssignmentStatement({
                    Ast.AssignmentVariable(blockScope, d1)
                }, {
                    Ast.AddExpression(Ast.VariableExpression(blockScope, d2), Ast.VariableExpression(blockScope, d3))
                }))

                table.insert(blockstats, Ast.AssignmentStatement({
                    Ast.AssignmentVariable(blockScope, d2)
                }, {
                    Ast.MulExpression(Ast.VariableExpression(blockScope, d1), Ast.NumberExpression(math.random(2, 6)))
                }))
            elseif junkType == 2 then
                local d1 = blockScope:addVariable()
                local d2 = blockScope:addVariable()

                table.insert(blockstats, Ast.LocalVariableDeclaration(blockScope, {d1, d2}, {
                    Ast.NumberExpression(math.random(50, 500)),
                    Ast.NumberExpression(math.random(3, 17))
                }))

                table.insert(blockstats, Ast.AssignmentStatement({
                    Ast.AssignmentVariable(blockScope, d1)
                }, {
                    Ast.ModExpression(
                        Ast.AddExpression(
                            Ast.MulExpression(Ast.VariableExpression(blockScope, d1), Ast.VariableExpression(blockScope, d2)),
                            Ast.NumberExpression(math.random(13, 97))
                        ),
                        Ast.NumberExpression(1024)
                    )
                }))
            elseif junkType == 3 then
                local d1 = blockScope:addVariable()
                local d2 = blockScope:addVariable()

                table.insert(blockstats, Ast.LocalVariableDeclaration(blockScope, {d1, d2}, {
                    Ast.NumberExpression(math.random(100, 2000)),
                    Ast.NumberExpression(math.random(10, 99))
                }))

                table.insert(blockstats, Ast.AssignmentStatement({
                    Ast.AssignmentVariable(blockScope, d1)
                }, {
                    Ast.SubExpression(
                        Ast.AddExpression(Ast.VariableExpression(blockScope, d1), Ast.VariableExpression(blockScope, d2)),
                        Ast.NumberExpression(math.random(1, 9))
                    )
                }))
            else
                local d1 = blockScope:addVariable()
                local d2 = blockScope:addVariable()
                local d3 = blockScope:addVariable()

                table.insert(blockstats, Ast.LocalVariableDeclaration(blockScope, {d1, d2, d3}, {
                    Ast.NumberExpression(math.random(100, 999)),
                    Ast.NumberExpression(math.random(1, 63)),
                    Ast.NumberExpression(math.random(1000, 5000))
                }))

                table.insert(blockstats, Ast.AssignmentStatement({
                    Ast.AssignmentVariable(blockScope, d3)
                }, {
                    Ast.ModExpression(
                        Ast.AddExpression(
                            Ast.MulExpression(Ast.VariableExpression(blockScope, d1), Ast.NumberExpression(31)),
                            Ast.VariableExpression(blockScope, d2)
                        ),
                        Ast.NumberExpression(65536)
                    )
                }))

                table.insert(blockstats, Ast.AssignmentStatement({
                    Ast.AssignmentVariable(blockScope, d1)
                }, {
                    Ast.AddExpression(Ast.VariableExpression(blockScope, d3), Ast.NumberExpression(math.random(1, 15)))
                }))
            end
        end

        -- Per-build dispatch constants: derived from the build seed instead of
        -- a fixed table, so identical inputs no longer produce identical pools.
        local K_POOL = self:kPool();
        local function kPick()
            return K_POOL[math.random(1, #K_POOL)];
        end

        for i, block in ipairs(self.blocks) do
            local id = block.id;
            local blockstats = block.statements;

            for i = 2, #blockstats do
                local stat = blockstats[i];
                local reads = stat.reads;
                local writes = stat.writes;
                local maxShift = 0;
                local usesUpvals = stat.usesUpvals;
                for shift = 1, i - 1 do
                    local stat2 = blockstats[i - shift];

                    if stat2.usesUpvals and usesUpvals then
                        break;
                    end

                    local reads2 = stat2.reads;
                    local writes2 = stat2.writes;
                    local f = true;

                    for r, b in pairs(reads2) do
                        if(writes[r]) then
                            f = false;
                            break;
                        end
                    end

                    if f then
                        for r, b in pairs(writes2) do
                            if(writes[r]) then
                                f = false;
                                break;
                            end
                            if(reads[r]) then
                                f = false;
                                break;
                            end
                        end
                    end

                    if not f then
                        break
                    end

                    maxShift = shift;
                end

                local shift = math.random(0, maxShift);
                for j = 1, shift do
                    blockstats[i - j], blockstats[i - j + 1] = blockstats[i - j + 1], blockstats[i - j];
                end
            end

            local mergedBlockStats = mergeAdjacentParallelAssignments(blockstats);
            for _=1, 7 do
                mergedBlockStats = mergeAdjacentParallelAssignments(mergedBlockStats);
            end

            blockstats = {};
            for _, stat in ipairs(mergedBlockStats) do
                table.insert(blockstats, stat.statement);
            end

            -- Inject local state operations (with controlled probability to stay under ~100kb budget)
            if math.random() < 0.08 then
                injectLocalJunk(block.scope, blockstats)
            end

            -- Opaque predicate injection rate (balanced AST confusion and compactness)
            if #blockstats > 1 and math.random() < 0.16 then
                local k = kPick();
                local invVariant = math.random(1, 16);
                local deadCond;

                if invVariant == 1 then
                    -- k * (k + 1) % 2 == 1 (never true)
                    deadCond = Ast.EqualsExpression(
                        Ast.ModExpression(
                            Ast.MulExpression(Ast.NumberExpression(k), Ast.NumberExpression(k + 1)),
                            Ast.NumberExpression(2)
                        ),
                        Ast.NumberExpression(1)
                    );
                elseif invVariant == 2 then
                    -- (k^2 + k) % 2 ~= 0 (never true)
                    deadCond = Ast.NotEqualsExpression(
                        Ast.ModExpression(
                            Ast.AddExpression(Ast.MulExpression(Ast.NumberExpression(k), Ast.NumberExpression(k)), Ast.NumberExpression(k)),
                            Ast.NumberExpression(2)
                        ),
                        Ast.NumberExpression(0)
                    );
                elseif invVariant == 3 then
                    -- (k * k) % 4 == 3 (quadratic residue mod 4 is only 0 or 1, never 3)
                    deadCond = Ast.EqualsExpression(
                        Ast.ModExpression(
                            Ast.MulExpression(Ast.NumberExpression(k), Ast.NumberExpression(k)),
                            Ast.NumberExpression(4)
                        ),
                        Ast.NumberExpression(3)
                    );
                elseif invVariant == 4 then
                    -- (k * (k + 1) * (k + 2)) % 6 ~= 0 (product of 3 consecutive integers is always divisible by 6)
                    deadCond = Ast.NotEqualsExpression(
                        Ast.ModExpression(
                            Ast.MulExpression(
                                Ast.MulExpression(Ast.NumberExpression(k), Ast.NumberExpression(k + 1)),
                                Ast.NumberExpression(k + 2)
                            ),
                            Ast.NumberExpression(6)
                        ),
                        Ast.NumberExpression(0)
                    );
                elseif invVariant == 5 then
                    -- Odd integer square mod 8 is always 1, so != 1 is never true
                    local oddK = k * 2 + 1;
                    deadCond = Ast.NotEqualsExpression(
                        Ast.ModExpression(
                            Ast.MulExpression(Ast.NumberExpression(oddK), Ast.NumberExpression(oddK)),
                            Ast.NumberExpression(8)
                        ),
                        Ast.NumberExpression(1)
                    );
                elseif invVariant == 6 then
                    -- (k^4) % 16 for odd k is always 1, so != 1 is never true
                    local oddK = k * 2 + 1;
                    deadCond = Ast.NotEqualsExpression(
                        Ast.ModExpression(
                            Ast.MulExpression(
                                Ast.MulExpression(Ast.NumberExpression(oddK), Ast.NumberExpression(oddK)),
                                Ast.MulExpression(Ast.NumberExpression(oddK), Ast.NumberExpression(oddK))
                            ),
                            Ast.NumberExpression(16)
                        ),
                        Ast.NumberExpression(1)
                    );
                elseif invVariant == 7 then
                    -- (k * (k^2 - 1)) % 3 ~= 0 (always divisible by 3)
                    deadCond = Ast.NotEqualsExpression(
                        Ast.ModExpression(
                            Ast.MulExpression(
                                Ast.NumberExpression(k),
                                Ast.SubExpression(Ast.MulExpression(Ast.NumberExpression(k), Ast.NumberExpression(k)), Ast.NumberExpression(1))
                            ),
                            Ast.NumberExpression(3)
                        ),
                        Ast.NumberExpression(0)
                    );
                elseif invVariant == 8 then
                    -- (k^5 - k) % 5 ~= 0 (Fermat's little theorem: a^5 - a is always a multiple of 5, safe bounds)
                    local kSmall = math.random(2, 12);
                    local kSq = kSmall * kSmall;
                    local k4 = kSq * kSq;
                    deadCond = Ast.NotEqualsExpression(
                        Ast.ModExpression(
                            Ast.SubExpression(Ast.MulExpression(Ast.NumberExpression(k4), Ast.NumberExpression(kSmall)), Ast.NumberExpression(kSmall)),
                            Ast.NumberExpression(5)
                        ),
                        Ast.NumberExpression(0)
                    );
                elseif invVariant == 9 then
                    -- (k * k) % 3 == 2 (quadratic residue mod 3 is only 0 or 1, never 2)
                    deadCond = Ast.EqualsExpression(
                        Ast.ModExpression(
                            Ast.MulExpression(Ast.NumberExpression(k), Ast.NumberExpression(k)),
                            Ast.NumberExpression(3)
                        ),
                        Ast.NumberExpression(2)
                    );
                elseif invVariant == 10 then
                    -- (oddK * (oddK^2 - 1)) % 24 ~= 0 (product of odd number and predecessor/successor is always divisible by 24)
                    local oddK = k * 2 + 1;
                    deadCond = Ast.NotEqualsExpression(
                        Ast.ModExpression(
                            Ast.MulExpression(
                                Ast.NumberExpression(oddK),
                                Ast.SubExpression(Ast.MulExpression(Ast.NumberExpression(oddK), Ast.NumberExpression(oddK)), Ast.NumberExpression(1))
                            ),
                            Ast.NumberExpression(24)
                        ),
                        Ast.NumberExpression(0)
                    );
                elseif invVariant == 11 then
                    -- (k * k + 1) % 3 == 0 (always false)
                    deadCond = Ast.EqualsExpression(
                        Ast.ModExpression(
                            Ast.AddExpression(Ast.MulExpression(Ast.NumberExpression(k), Ast.NumberExpression(k)), Ast.NumberExpression(1)),
                            Ast.NumberExpression(3)
                        ),
                        Ast.NumberExpression(0)
                    );
                elseif invVariant == 12 then
                    -- (k * k * k - k) % 3 ~= 0 (always false)
                    deadCond = Ast.NotEqualsExpression(
                        Ast.ModExpression(
                            Ast.SubExpression(Ast.MulExpression(Ast.MulExpression(Ast.NumberExpression(k), Ast.NumberExpression(k)), Ast.NumberExpression(k)), Ast.NumberExpression(k)),
                            Ast.NumberExpression(3)
                        ),
                        Ast.NumberExpression(0)
                    );
                elseif invVariant == 13 then
                    -- (k * k) % 5 == 2 (always false)
                    deadCond = Ast.EqualsExpression(
                        Ast.ModExpression(
                            Ast.MulExpression(Ast.NumberExpression(k), Ast.NumberExpression(k)),
                            Ast.NumberExpression(5)
                        ),
                        Ast.NumberExpression(2)
                    );
                elseif invVariant == 14 then
                    -- (k * k) % 5 == 3 (always false)
                    deadCond = Ast.EqualsExpression(
                        Ast.ModExpression(
                            Ast.MulExpression(Ast.NumberExpression(k), Ast.NumberExpression(k)),
                            Ast.NumberExpression(5)
                        ),
                        Ast.NumberExpression(3)
                    );
                elseif invVariant == 15 then
                    -- ((oddK * oddK) - 1) % 8 ~= 0 (always false)
                    local oddK = k * 2 + 1;
                    deadCond = Ast.NotEqualsExpression(
                        Ast.ModExpression(
                            Ast.SubExpression(Ast.MulExpression(Ast.NumberExpression(oddK), Ast.NumberExpression(oddK)), Ast.NumberExpression(1)),
                            Ast.NumberExpression(8)
                        ),
                        Ast.NumberExpression(0)
                    );
                else
                    -- (k * (k + 1) * (k + 2) * (k + 3)) % 24 ~= 0 (product of 4 consecutive numbers is divisible by 24)
                    deadCond = Ast.NotEqualsExpression(
                        Ast.ModExpression(
                            Ast.MulExpression(
                                Ast.MulExpression(Ast.NumberExpression(k), Ast.NumberExpression(k + 1)),
                                Ast.MulExpression(Ast.NumberExpression(k + 2), Ast.NumberExpression(k + 3))
                            ),
                            Ast.NumberExpression(24)
                        ),
                        Ast.NumberExpression(0)
                    );
                end

                local bogusScope = Scope:new(block.scope);
                bogusScope:addReferenceToHigherScope(self.containerFuncScope, self.posVar);
                local ghostStatements = {};
                local ghostVariant = math.random(1, 5);
                if ghostVariant == 1 then
                    table.insert(ghostStatements, Ast.AssignmentStatement({
                        Ast.AssignmentVariable(self.containerFuncScope, self.posVar)
                    }, {
                        Ast.ModExpression(
                            Ast.AddExpression(
                                Ast.MulExpression(Ast.VariableExpression(self.containerFuncScope, self.posVar), Ast.NumberExpression(31)),
                                Ast.NumberExpression(k * 17 + 1024)
                            ),
                            Ast.NumberExpression(16777216)
                        )
                    }));
                elseif ghostVariant == 2 then
                    table.insert(ghostStatements, Ast.AssignmentStatement({
                        Ast.AssignmentVariable(self.containerFuncScope, self.posVar)
                    }, {
                        Ast.AddExpression(
                            Ast.MulExpression(Ast.NumberExpression(k), Ast.NumberExpression(137)),
                            Ast.NumberExpression(math.random(1000, 9999))
                        )
                    }));
                elseif ghostVariant == 3 then
                    table.insert(ghostStatements, Ast.AssignmentStatement({
                        Ast.AssignmentVariable(self.containerFuncScope, self.posVar)
                    }, {
                        Ast.NumberExpression(k * 4096 + 1337)
                    }));
                elseif ghostVariant == 4 then
                    table.insert(ghostStatements, Ast.AssignmentStatement({
                        Ast.AssignmentVariable(self.containerFuncScope, self.posVar)
                    }, {
                        Ast.SubExpression(
                            Ast.MulExpression(Ast.VariableExpression(self.containerFuncScope, self.posVar), Ast.NumberExpression(2)),
                            Ast.NumberExpression(k * 3)
                        )
                    }));
                else
                    -- Safe local variable nesting for anti-decompiler complexity
                    local bd = bogusScope:addVariable()
                    table.insert(ghostStatements, Ast.LocalVariableDeclaration(bogusScope, {bd}, {
                        Ast.TableConstructorExpression({
                            Ast.TableEntry(Ast.TableConstructorExpression({
                                Ast.TableEntry(Ast.TableConstructorExpression({
                                    Ast.TableEntry(Ast.NumberExpression(k))
                                }))
                            }))
                        })
                    }));
                end

                local deadIf = Ast.IfStatement(
                    deadCond,
                    Ast.Block(ghostStatements, bogusScope),
                    {},
                    nil
                );
                local insertIdx = math.random(1, #blockstats);
                table.insert(blockstats, insertIdx, deadIf);
            end

            local block = { id = id, index = i, block = Ast.Block(blockstats, block.scope) }
            table.insert(blocks, block);
            blocks[id] = block;
        end

        -- Calibrated phantom decoy block injection for balanced state explosion & 120KB budget
        local numDecoys = 1;
        for d = 1, numDecoys do
            local decoyId;
            repeat
                decoyId = math.random(1, 2^24);
            until not self.usedBlockIds[decoyId];
            self.usedBlockIds[decoyId] = true;

            local decoyScope = Scope:new(self.containerFuncScope);
            decoyScope:addReferenceToHigherScope(self.containerFuncScope, self.posVar);

            local k = math.random(10, 999);
            local decoyStats = {
                Ast.AssignmentStatement({
                    Ast.AssignmentVariable(self.containerFuncScope, self.posVar)
                }, {
                    Ast.ModExpression(
                        Ast.AddExpression(
                            Ast.MulExpression(Ast.VariableExpression(self.containerFuncScope, self.posVar), Ast.NumberExpression(37)),
                            Ast.NumberExpression(k * 19 + 71)
                        ),
                        Ast.NumberExpression(16777216)
                    )
                })
            };

            -- Insert decoy local state operations
            if math.random() < 0.25 then
                injectLocalJunk(decoyScope, decoyStats)
            end

            -- Insert deep fake nested branching inside the decoy blocks
            local nestedScope = Scope:new(decoyScope)
            nestedScope:addReferenceToHigherScope(self.containerFuncScope, self.posVar)
            local fakeIf = Ast.IfStatement(
                Ast.EqualsExpression(Ast.NumberExpression(math.random(1, 100)), Ast.NumberExpression(math.random(101, 200))), -- always false
                Ast.Block({
                    Ast.AssignmentStatement({
                        Ast.AssignmentVariable(self.containerFuncScope, self.posVar)
                    }, {
                        Ast.NumberExpression(math.random(1, 2^24))
                    })
                }, nestedScope),
                {},
                nil
            )
            table.insert(decoyStats, fakeIf)

            local decoyBlockObj = {
                id = decoyId,
                index = #self.blocks + d,
                block = Ast.Block(decoyStats, decoyScope)
            };
            table.insert(blocks, decoyBlockObj);
            blocks[decoyId] = decoyBlockObj;
        end

        table.sort(blocks, function(a, b) return a.id < b.id end);

        -- Build a strict threshold condition between adjacent block IDs.
        -- Using a midpoint avoids exact-id comparisons while preserving dispatch.
        local function buildBlockThresholdCondition(scope, leftId, rightId, useAndOr)
            local bound = math.floor((leftId + rightId) / 2);
            local posExpr = self:pos(scope);
            local boundExpr = self:obfuscateBlockId(bound);

            if useAndOr then
                return Ast.LessThanExpression(posExpr, boundExpr);
            else
                local variant = math.random(1, 6);
                if variant == 1 then
                    return Ast.LessThanExpression(posExpr, boundExpr);
                elseif variant == 2 then
                    return Ast.GreaterThanExpression(boundExpr, posExpr);
                elseif variant == 3 then
                    return Ast.LessThanOrEqualsExpression(posExpr, self:obfuscateBlockId(bound - 1));
                elseif variant == 4 then
                    return Ast.GreaterThanOrEqualsExpression(self:obfuscateBlockId(bound - 1), posExpr);
                elseif variant == 5 then
                    local offset = kPick();
                    return Ast.LessThanExpression(
                        Ast.AddExpression(posExpr, Ast.NumberExpression(offset)),
                        Ast.AddExpression(boundExpr, Ast.NumberExpression(offset))
                    );
                else
                    local offset = kPick();
                    return Ast.GreaterThanExpression(
                        Ast.AddExpression(boundExpr, Ast.NumberExpression(offset)),
                        Ast.AddExpression(posExpr, Ast.NumberExpression(offset))
                    );
                end
            end
        end

        -- Build an elseif chain for a range of blocks
        local function buildElseifChain(tb, l, r, pScope)
            -- Handle invalid range by returning an empty block
            if r < l then
                local emptyScope = Scope:new(pScope);
                return Ast.Block({}, emptyScope);
            end

            local len = r - l + 1;

            -- For single block
            if len == 1 then
                tb[l].block.scope:setParent(pScope);
                return tb[l].block;
            end

            -- For small ranges, use elseif chain
            if len <= 4 then
                local ifScope = Scope:new(pScope);
                local elseifs = {};

                -- First block uses the first midpoint threshold
                tb[l].block.scope:setParent(ifScope);
                local firstCondition = buildBlockThresholdCondition(ifScope, tb[l].id, tb[l + 1].id, false);
                local firstBlock = tb[l].block;

                -- Middle blocks use their upper midpoint threshold
                for i = l + 1, r - 1 do
                    tb[i].block.scope:setParent(ifScope);
                    local condition = buildBlockThresholdCondition(ifScope, tb[i].id, tb[i + 1].id, false);
                    table.insert(elseifs, {
                        condition = condition,
                        body = tb[i].block
                    });
                end

                -- Last block becomes else
                tb[r].block.scope:setParent(ifScope);
                local elseBlock = tb[r].block;

                return Ast.Block({
                    Ast.IfStatement(firstCondition, firstBlock, elseifs, elseBlock);
                }, ifScope);
            end

            -- For larger ranges, use binary split with and/or chaining
            local mid = l + math.ceil(len / 2);
            local leftMaxId = tb[mid - 1].id;
            local rightMinId = tb[mid].id;
            -- Float-safe split: any bound strictly between adjacent IDs works.
            -- Midpoint avoids integer-only math.random(min, max) behavior.
            local bound = math.floor((leftMaxId + rightMinId) / 2);
            local ifScope = Scope:new(pScope);

            local lBlock = buildElseifChain(tb, l, mid - 1, ifScope);
            local rBlock = buildElseifChain(tb, mid, r, ifScope);

            -- Randomly choose between different condition styles
            local condStyle = math.random(1, 7);
            local condition;
            local trueBlock, falseBlock;

            if condStyle == 1 then
                condition = Ast.LessThanExpression(self:pos(ifScope), self:obfuscateBlockId(bound));
                trueBlock, falseBlock = lBlock, rBlock;
            elseif condStyle == 2 then
                condition = Ast.GreaterThanExpression(self:obfuscateBlockId(bound), self:pos(ifScope));
                trueBlock, falseBlock = lBlock, rBlock;
            elseif condStyle == 3 then
                condition = Ast.LessThanOrEqualsExpression(self:pos(ifScope), self:obfuscateBlockId(bound - 1));
                trueBlock, falseBlock = lBlock, rBlock;
            elseif condStyle == 4 then
                condition = Ast.GreaterThanOrEqualsExpression(self:obfuscateBlockId(bound - 1), self:pos(ifScope));
                trueBlock, falseBlock = lBlock, rBlock;
            elseif condStyle == 5 then
                condition = Ast.GreaterThanExpression(self:pos(ifScope), self:obfuscateBlockId(bound));
                trueBlock, falseBlock = rBlock, lBlock;
            elseif condStyle == 6 then
                local offset = kPick();
                condition = Ast.LessThanExpression(
                    Ast.AddExpression(self:pos(ifScope), Ast.NumberExpression(offset)),
                    Ast.AddExpression(self:obfuscateBlockId(bound), Ast.NumberExpression(offset))
                );
                trueBlock, falseBlock = lBlock, rBlock;
            else
                local offset = kPick();
                condition = Ast.GreaterThanExpression(
                    Ast.AddExpression(self:obfuscateBlockId(bound), Ast.NumberExpression(offset)),
                    Ast.AddExpression(self:pos(ifScope), Ast.NumberExpression(offset))
                );
                trueBlock, falseBlock = lBlock, rBlock;
            end

            return Ast.Block({
                Ast.IfStatement(condition, trueBlock, {}, falseBlock);
            }, ifScope);
        end

        local whileBody = buildElseifChain(blocks, 1, #blocks, self.containerFuncScope);
        if self.whileScope then
            -- Ensure whileScope is properly connected
            self.whileScope:setParent(self.containerFuncScope);
        end

        self.whileScope:addReferenceToHigherScope(self.containerFuncScope, self.returnVar, 1);
        self.whileScope:addReferenceToHigherScope(self.containerFuncScope, self.posVar);

        self.containerFuncScope:addReferenceToHigherScope(self.scope, self.unpackVar);

        local declarations = {
            self.returnVar,
        }

        for i, var in pairs(self.registerVars) do
            if(i ~= MAX_REGS) then
                table.insert(declarations, var);
            end
        end

        local stats = {}

        if self.maxUsedRegister >= MAX_REGS then
            table.insert(stats, Ast.LocalVariableDeclaration(self.containerFuncScope, {self.registerVars[MAX_REGS]}, {Ast.TableConstructorExpression({})}));
        end

        table.insert(stats, Ast.LocalVariableDeclaration(self.containerFuncScope, util.shuffle(declarations), {}));

        table.insert(stats, Ast.WhileStatement(whileBody, Ast.VariableExpression(self.containerFuncScope, self.posVar)));


        table.insert(stats, Ast.AssignmentStatement({
            Ast.AssignmentVariable(self.containerFuncScope, self.posVar)
        }, {
            Ast.LenExpression(Ast.VariableExpression(self.containerFuncScope, self.detectGcCollectVar))
        }));

        table.insert(stats, Ast.ReturnStatement{
            Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.unpackVar), {
                Ast.VariableExpression(self.containerFuncScope, self.returnVar)
            });
        });

        return Ast.Block(stats, self.containerFuncScope);
    end
end
`,"prometheus.compiler.expressions.and":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- and.lua
--
-- This Script contains the expression handler for the AndExpression.

local Ast = require("prometheus.ast");

return function(self, expression, funcDepth, numReturns)
    local scope = self.activeBlock.scope;
    local posState = self.registers[self.POS_REGISTER];
    self.registers[self.POS_REGISTER] = self.VAR_REGISTER;

    local regs = {};
    for i = 1, numReturns do
        regs[i] = self:allocRegister();
        if i ~= 1 then
            self:addStatement(self:setRegister(scope, regs[i], Ast.NilExpression()), {regs[i]}, {}, false);
        end
    end

    local resReg = regs[1];
    local tmpReg;

    if posState then
        tmpReg = self:allocRegister(false);
        self:addStatement(self:copyRegisters(scope, {tmpReg}, {self.POS_REGISTER}), {tmpReg}, {self.POS_REGISTER}, false);
    end

    local lhsReg = self:compileExpression(expression.lhs, funcDepth, 1)[1];
    if expression.rhs.isConstant then
        local rhsReg = self:compileExpression(expression.rhs, funcDepth, 1)[1];
        self:addStatement(self:setRegister(scope, resReg, Ast.AndExpression(self:register(scope, lhsReg), self:register(scope, rhsReg))), {resReg}, {lhsReg, rhsReg}, false);
        if tmpReg then
            self:freeRegister(tmpReg, false);
        end
        self:freeRegister(lhsReg, false);
        self:freeRegister(rhsReg, false);
        return regs;
    end

    local block1, block2 = self:createBlock(), self:createBlock();
    self:addStatement(self:copyRegisters(scope, {resReg}, {lhsReg}), {resReg}, {lhsReg}, false);
    self:addStatement(self:setRegister(scope, self.POS_REGISTER, Ast.OrExpression(Ast.AndExpression(self:register(scope, lhsReg), Ast.NumberExpression(block1.id)), Ast.NumberExpression(block2.id))), {self.POS_REGISTER}, {lhsReg}, false);
    self:freeRegister(lhsReg, false);
    do
        self:setActiveBlock(block1);
        scope = block1.scope;
        local rhsReg = self:compileExpression(expression.rhs, funcDepth, 1)[1];
        self:addStatement(self:copyRegisters(scope, {resReg}, {rhsReg}), {resReg}, {rhsReg}, false);
        self:freeRegister(rhsReg, false);

        self:addStatement(self:setRegister(scope, self.POS_REGISTER, Ast.NumberExpression(block2.id)), {self.POS_REGISTER}, {}, false);
    end

    self.registers[self.POS_REGISTER] = posState;

    self:setActiveBlock(block2);
    scope = block2.scope;

    if tmpReg then
        self:addStatement(self:copyRegisters(scope, {self.POS_REGISTER}, {tmpReg}), {self.POS_REGISTER}, {tmpReg}, false);
        self:freeRegister(tmpReg, false);
    end

    return regs;
end;
`,"prometheus.compiler.expressions.binary":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- binary.lua
--
-- This Script contains the expression handler for the Binary operations (Add, Sub, Mul, Div, etc.).

local Ast = require("prometheus.ast");

return function(self, expression, funcDepth, numReturns)
    local scope = self.activeBlock.scope;
    local regs = {};
    for i = 1, numReturns do
        regs[i] = self:allocRegister();
        if i == 1 then
            local lhsReg = self:compileExpression(expression.lhs, funcDepth, 1)[1];
            local rhsReg = self:compileExpression(expression.rhs, funcDepth, 1)[1];

            local binaryExpr = Ast[expression.kind](self:register(scope, lhsReg), self:register(scope, rhsReg));
            self:addStatement(self:setRegister(scope, regs[i], binaryExpr), {regs[i]}, {lhsReg, rhsReg}, true);
            self:freeRegister(rhsReg, false);
            self:freeRegister(lhsReg, false);
        else
            self:addStatement(self:setRegister(scope, regs[i], Ast.NilExpression()), {regs[i]}, {}, false);
        end
    end
    return regs;
end;
`,"prometheus.compiler.expressions.boolean":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- boolean.lua
--
-- This Script contains the expression handler for the BooleanExpression.

local Ast = require("prometheus.ast");

local expressionEvaluators = {
    [Ast.GreaterThanExpression] = function(left, right)
        return left > right
    end,
    [Ast.LessThanExpression] = function(left, right)
        return left < right
    end,
    [Ast.GreaterThanOrEqualsExpression] = function(left, right)
        return left >= right
    end,
    [Ast.LessThanOrEqualsExpression] = function(left, right)
        return left <= right
    end,
    [Ast.NotEqualsExpression] = function(left, right)
        return left ~= right
    end,
}

local function createRandomASTCFlowExpression(resultBool)
    local expTB = {
        Ast.GreaterThanExpression,
        Ast.LessThanExpression,
        Ast.GreaterThanOrEqualsExpression,
        Ast.LessThanOrEqualsExpression,
        Ast.NotEqualsExpression
    }

    local leftInt, rightInt, boolResult, randomExp
    repeat
        randomExp = expTB[math.random(1, #expTB)]
        leftInt = Ast.NumberExpression(math.random(1, 2^24))
        rightInt = Ast.NumberExpression(math.random(1, 2^24))
        boolResult = expressionEvaluators[randomExp](leftInt.value, rightInt.value)
    until boolResult == resultBool

    return randomExp(leftInt, rightInt, false)
end

return function(self, expression, _, numReturns)
    local scope = self.activeBlock.scope;
    local regs = {};
    for i = 1, numReturns do
        regs[i] = self:allocRegister();
        if i == 1 then
            self:addStatement(self:setRegister(scope, regs[i], createRandomASTCFlowExpression(expression.value)), {regs[i]}, {}, false);
        else
            self:addStatement(self:setRegister(scope, regs[i], Ast.NilExpression()), {regs[i]}, {}, false);
        end
    end
    return regs;
end;
`,"prometheus.compiler.expressions.function_call":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- function_call.lua
--
-- This Script contains the expression handler for the FunctionCallExpression.

local Ast = require("prometheus.ast");
local AstKind = Ast.AstKind;

return function(self, expression, funcDepth, numReturns)
    local scope = self.activeBlock.scope;
    local baseReg = self:compileExpression(expression.base, funcDepth, 1)[1];

    local retRegs = {};
    local returnAll = numReturns == self.RETURN_ALL;
    if returnAll then
        retRegs[1] = self:allocRegister(false);
    else
        for i = 1, numReturns do
            retRegs[i] = self:allocRegister(false);
        end
    end

    local regs = {};
    local args = {};
    for i, expr in ipairs(expression.args) do
        if i == #expression.args and (expr.kind == AstKind.FunctionCallExpression or expr.kind == AstKind.PassSelfFunctionCallExpression or expr.kind == AstKind.VarargExpression) then
            local reg = self:compileExpression(expr, funcDepth, self.RETURN_ALL)[1];
            table.insert(args, Ast.FunctionCallExpression(
                self:unpack(scope),
                {self:register(scope, reg)}));
            table.insert(regs, reg);
        else
            local reg = self:compileExpression(expr, funcDepth, 1)[1];
            table.insert(args, self:register(scope, reg));
            table.insert(regs, reg);
        end
    end

    if returnAll then
        self:addStatement(self:setRegister(scope, retRegs[1], Ast.TableConstructorExpression{Ast.TableEntry(Ast.FunctionCallExpression(self:register(scope, baseReg), args))}), {retRegs[1]}, {baseReg, unpack(regs)}, true);
    else
        if numReturns > 1 then
            local tmpReg = self:allocRegister(false);

            self:addStatement(self:setRegister(scope, tmpReg, Ast.TableConstructorExpression{Ast.TableEntry(Ast.FunctionCallExpression(self:register(scope, baseReg), args))}), {tmpReg}, {baseReg, unpack(regs)}, true);


            for i, reg in ipairs(retRegs) do
                self:addStatement(self:setRegister(scope, reg, Ast.IndexExpression(self:register(scope, tmpReg), Ast.NumberExpression(i))), {reg}, {tmpReg}, false);
            end

            self:freeRegister(tmpReg, false);
        else
            self:addStatement(self:setRegister(scope, retRegs[1], Ast.FunctionCallExpression(self:register(scope, baseReg), args)), {retRegs[1]}, {baseReg, unpack(regs)}, true);
        end
    end

    self:freeRegister(baseReg, false);
    for i, reg in ipairs(regs) do
        self:freeRegister(reg, false);
    end

    return retRegs;
end;
`,"prometheus.compiler.expressions.function_literal":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- function_literal.lua
--
-- This Script contains the expression handler for the FunctionLiteralExpression

local Ast = require("prometheus.ast");

return function(self, expression, funcDepth, numReturns)
    local scope = self.activeBlock.scope;
    local regs = {};
    for i = 1, numReturns do
        if i == 1 then
            regs[i] = self:compileFunction(expression, funcDepth);
        else
            regs[i] = self:allocRegister();
            self:addStatement(self:setRegister(scope, regs[i], Ast.NilExpression()), {regs[i]}, {}, false);
        end
    end
    return regs;
end;

`,"prometheus.compiler.expressions.if_else":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- if_else.lua
--
-- This Script contains the statement handler for the IfElseExpression.

local Ast = require("prometheus.ast");

return function(self, expression, funcDepth, numReturns)
	local scope = self.activeBlock.scope;
	local posState = self.registers[self.POS_REGISTER];
    self.registers[self.POS_REGISTER] = self.VAR_REGISTER;

	local regs = {};
	for i = 1, numReturns do
		regs[i] = self:allocRegister();
		if i ~= 1 then
			self:addStatement(self:setRegister(scope, regs[i], Ast.NilExpression()), {regs[i]}, {}, false);
		end
	end

	local resReg = regs[1];
	local tmpReg;

	if posState then
        tmpReg = self:allocRegister(false);
        self:addStatement(self:copyRegisters(scope, {tmpReg}, {self.POS_REGISTER}), {tmpReg}, {self.POS_REGISTER}, false);
    end

	local conditionReg = self:compileExpression(expression.condition, funcDepth, 1)[1];

	local finalBlock = self:createBlock();
	local nextBlock = self:createBlock();
	local innerBlock = self:createBlock();

	self:addStatement(self:setRegister(scope, self.POS_REGISTER, Ast.OrExpression(Ast.AndExpression(self:register(scope, conditionReg), Ast.NumberExpression(innerBlock.id)), Ast.NumberExpression(nextBlock.id))), {self.POS_REGISTER}, {conditionReg}, false);
	self:freeRegister(conditionReg, false);

	self:setActiveBlock(innerBlock);
	scope = innerBlock.scope;

	local trueReg = self:compileExpression(expression.true_value, funcDepth, 1)[1];
	self:addStatement(self:copyRegisters(scope, {resReg}, {trueReg}), {resReg}, {trueReg}, false);
	self:addStatement(self:setRegister(scope, self.POS_REGISTER, Ast.NumberExpression(finalBlock.id)), {self.POS_REGISTER}, {}, false);

	for _, elif in ipairs(expression.elseifs) do
		self:setActiveBlock(nextBlock);
		conditionReg = self:compileExpression(elif.condition, funcDepth, 1)[1];
		local elifBlock = self:createBlock();
		nextBlock = self:createBlock();
		local elifScope = self.activeBlock.scope;

		self:addStatement(self:setRegister(elifScope, self.POS_REGISTER, Ast.OrExpression(Ast.AndExpression(self:register(elifScope, conditionReg), Ast.NumberExpression(elifBlock.id)), Ast.NumberExpression(nextBlock.id))), {self.POS_REGISTER}, {conditionReg}, false);
		self:freeRegister(conditionReg, false);

		self:setActiveBlock(elifBlock);
		elifScope = elifBlock.scope;
		local valueReg = self:compileExpression(elif.value, funcDepth, 1)[1];
		self:addStatement(self:copyRegisters(elifScope, {resReg}, {valueReg}), {resReg}, {valueReg}, false);
		self:addStatement(self:setRegister(elifScope, self.POS_REGISTER, Ast.NumberExpression(finalBlock.id)), {self.POS_REGISTER}, {}, false);
	end

	self:setActiveBlock(nextBlock);
	scope = self.activeBlock.scope;
	local falseReg = self:compileExpression(expression.false_value, funcDepth, 1)[1];
	self:addStatement(self:copyRegisters(scope, {resReg}, {falseReg}), {resReg}, {falseReg}, false);
	self:addStatement(self:setRegister(scope, self.POS_REGISTER, Ast.NumberExpression(finalBlock.id)), {self.POS_REGISTER}, {}, false);

	self.registers[self.POS_REGISTER] = posState;

	self:setActiveBlock(finalBlock);
	scope = finalBlock.scope;

    if tmpReg then
        self:addStatement(self:copyRegisters(scope, {self.POS_REGISTER}, {tmpReg}), {self.POS_REGISTER}, {tmpReg}, false);
        self:freeRegister(tmpReg, false);
    end

	return regs;
end`,"prometheus.compiler.expressions.index":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- index.lua
--
-- This Script contains the expression handler for the IndexExpression.

local Ast = require("prometheus.ast");

return function(self, expression, funcDepth, numReturns)
    local scope = self.activeBlock.scope;
    local regs = {};
    for i = 1, numReturns do
        regs[i] = self:allocRegister();
        if i == 1 then
            local baseReg = self:compileExpression(expression.base, funcDepth, 1)[1];
            local indexReg = self:compileExpression(expression.index, funcDepth, 1)[1];



            self:addStatement(self:setRegister(scope, regs[i], Ast.IndexExpression(self:register(scope, baseReg), self:register(scope, indexReg))), {regs[i]}, {baseReg, indexReg}, true);

            self:freeRegister(baseReg, false);
            self:freeRegister(indexReg, false);
        else
            self:addStatement(self:setRegister(scope, regs[i], Ast.NilExpression()), {regs[i]}, {}, false);
        end
    end
    return regs;
end;
`,"prometheus.compiler.expressions.len":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- len.lua
--
-- This Script contains the expression handler for the LenExpression

local Ast = require("prometheus.ast");

return function(self, expression, funcDepth, numReturns)
    local scope = self.activeBlock.scope;
    local regs = {};
    for i = 1, numReturns do
        regs[i] = self:allocRegister();
        if i == 1 then
            local rhsReg = self:compileExpression(expression.rhs, funcDepth, 1)[1];

            self:addStatement(self:setRegister(scope, regs[i], Ast.LenExpression(self:register(scope, rhsReg))), {regs[i]}, {rhsReg}, true);
            self:freeRegister(rhsReg, false);
        else
            self:addStatement(self:setRegister(scope, regs[i], Ast.NilExpression()), {regs[i]}, {}, false);
        end
    end
    return regs;
end;

`,"prometheus.compiler.expressions.negate":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- negate.lua
--
-- This Script contains the expression handler for the NegateExpression.

local Ast = require("prometheus.ast");

return function(self, expression, funcDepth, numReturns)
    local scope = self.activeBlock.scope;
    local regs = {};
    for i = 1, numReturns do
        regs[i] = self:allocRegister();
        if i == 1 then
            local rhsReg = self:compileExpression(expression.rhs, funcDepth, 1)[1];

            self:addStatement(self:setRegister(scope, regs[i], Ast.NegateExpression(self:register(scope, rhsReg))), {regs[i]}, {rhsReg}, true);
            self:freeRegister(rhsReg, false);
        else
            self:addStatement(self:setRegister(scope, regs[i], Ast.NilExpression()), {regs[i]}, {}, false);
        end
    end
    return regs;
end;

`,"prometheus.compiler.expressions.nil":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- nil.lua
--
-- This Script contains the expression handler for the NilExpression.

local Ast = require("prometheus.ast");

return function(self, expression, funcDepth, numReturns)
    local scope = self.activeBlock.scope;
    local regs = {};
    for i = 1, numReturns do
        regs[i] = self:allocRegister();
        self:addStatement(self:setRegister(scope, regs[i], Ast.NilExpression()), {regs[i]}, {}, false);
    end
    return regs;
end;

`,"prometheus.compiler.expressions.not":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- not.lua
--
-- This Script contains the expression handler for the NotExpression.

local Ast = require("prometheus.ast");

return function(self, expression, funcDepth, numReturns)
    local scope = self.activeBlock.scope;
    local regs = {};
    for i = 1, numReturns do
        regs[i] = self:allocRegister();
        if i == 1 then
            local rhsReg = self:compileExpression(expression.rhs, funcDepth, 1)[1];

            self:addStatement(self:setRegister(scope, regs[i], Ast.NotExpression(self:register(scope, rhsReg))), {regs[i]}, {rhsReg}, false);
            self:freeRegister(rhsReg, false);
        else
            self:addStatement(self:setRegister(scope, regs[i], Ast.NilExpression()), {regs[i]}, {}, false);
        end
    end
    return regs;
end;

`,"prometheus.compiler.expressions.number":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- number.lua
--
-- This Script contains the expression handler for the NumberExpression.

local Ast = require("prometheus.ast");

return function(self, expression, funcDepth, numReturns)
    local scope = self.activeBlock.scope;
    local regs = {};
    for i = 1, numReturns do
        regs[i] = self:allocRegister();
        if i == 1 then
            self:addStatement(self:setRegister(scope, regs[i], Ast.NumberExpression(expression.value)), {regs[i]}, {}, false);
        else
            self:addStatement(self:setRegister(scope, regs[i], Ast.NilExpression()), {regs[i]}, {}, false);
        end
    end
    return regs;
end;

`,"prometheus.compiler.expressions.or":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- or.lua
--
-- This Script contains the expression handler for the OrExpression.

local Ast = require("prometheus.ast");

return function(self, expression, funcDepth, numReturns)
    local scope = self.activeBlock.scope;
    local posState = self.registers[self.POS_REGISTER];
    self.registers[self.POS_REGISTER] = self.VAR_REGISTER;

    local regs = {};
    for i = 1, numReturns do
        regs[i] = self:allocRegister();
        if i ~= 1 then
            self:addStatement(self:setRegister(scope, regs[i], Ast.NilExpression()), {regs[i]}, {}, false);
        end
    end

    local resReg = regs[1];
    local tmpReg;

    if posState then
        tmpReg = self:allocRegister(false);
        self:addStatement(self:copyRegisters(scope, {tmpReg}, {self.POS_REGISTER}), {tmpReg}, {self.POS_REGISTER}, false);
    end

    local lhsReg = self:compileExpression(expression.lhs, funcDepth, 1)[1];
    if expression.rhs.isConstant then
        local rhsReg = self:compileExpression(expression.rhs, funcDepth, 1)[1];
        self:addStatement(self:setRegister(scope, resReg, Ast.OrExpression(self:register(scope, lhsReg), self:register(scope, rhsReg))), {resReg}, {lhsReg, rhsReg}, false);
        if tmpReg then
            self:freeRegister(tmpReg, false);
        end
        self:freeRegister(lhsReg, false);
        self:freeRegister(rhsReg, false);
        return regs;
    end

    local block1, block2 = self:createBlock(), self:createBlock();
    self:addStatement(self:copyRegisters(scope, {resReg}, {lhsReg}), {resReg}, {lhsReg}, false);
    self:addStatement(self:setRegister(scope, self.POS_REGISTER, Ast.OrExpression(Ast.AndExpression(self:register(scope, lhsReg), Ast.NumberExpression(block2.id)), Ast.NumberExpression(block1.id))), {self.POS_REGISTER}, {lhsReg}, false);
    self:freeRegister(lhsReg, false);

    do
        self:setActiveBlock(block1);
        local scope = block1.scope;
        local rhsReg = self:compileExpression(expression.rhs, funcDepth, 1)[1];
        self:addStatement(self:copyRegisters(scope, {resReg}, {rhsReg}), {resReg}, {rhsReg}, false);
        self:freeRegister(rhsReg, false);


        self:addStatement(self:setRegister(scope, self.POS_REGISTER, Ast.NumberExpression(block2.id)), {self.POS_REGISTER}, {}, false);
    end

    self.registers[self.POS_REGISTER] = posState;

    self:setActiveBlock(block2);
    scope = block2.scope;

    if tmpReg then
        self:addStatement(self:copyRegisters(scope, {self.POS_REGISTER}, {tmpReg}), {self.POS_REGISTER}, {tmpReg}, false);
        self:freeRegister(tmpReg, false);
    end

    return regs;
end;
`,"prometheus.compiler.expressions.pass_self_function_call":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- pass_self_function_call.lua
--
-- This Script contains the expression handler for the PassSelfFunctionCallExpression.

local Ast = require("prometheus.ast");
local AstKind = Ast.AstKind;

return function(self, expression, funcDepth, numReturns)
    local scope = self.activeBlock.scope;
    local baseReg = self:compileExpression(expression.base, funcDepth, 1)[1];
    local retRegs = {};
    local returnAll = numReturns == self.RETURN_ALL;
    if returnAll then
        retRegs[1] = self:allocRegister(false);
    else
        for i = 1, numReturns do
            retRegs[i] = self:allocRegister(false);
        end
    end

    local args = { self:register(scope, baseReg) };
    local regs = { baseReg };

    for i, expr in ipairs(expression.args) do
        if i == #expression.args and (expr.kind == AstKind.FunctionCallExpression or expr.kind == AstKind.PassSelfFunctionCallExpression or expr.kind == AstKind.VarargExpression) then
            local reg = self:compileExpression(expr, funcDepth, self.RETURN_ALL)[1];
            table.insert(args, Ast.FunctionCallExpression(
                self:unpack(scope),
                {self:register(scope, reg)}));
            table.insert(regs, reg);
        else
            local reg = self:compileExpression(expr, funcDepth, 1)[1];
            table.insert(args, self:register(scope, reg));
            table.insert(regs, reg);
        end
    end

    if returnAll or numReturns > 1 then
        local tmpReg = self:allocRegister(false);

        self:addStatement(self:setRegister(scope, tmpReg, Ast.StringExpression(expression.passSelfFunctionName)), {tmpReg}, {}, false);
        self:addStatement(self:setRegister(scope, tmpReg, Ast.IndexExpression(self:register(scope, baseReg), self:register(scope, tmpReg))), {tmpReg}, {baseReg, tmpReg}, false);

        if returnAll then
            self:addStatement(self:setRegister(scope, retRegs[1], Ast.TableConstructorExpression{Ast.TableEntry(Ast.FunctionCallExpression(self:register(scope, tmpReg), args))}), {retRegs[1]}, {tmpReg, unpack(regs)}, true);
        else
            self:addStatement(self:setRegister(scope, tmpReg, Ast.TableConstructorExpression{Ast.TableEntry(Ast.FunctionCallExpression(self:register(scope, tmpReg), args))}), {tmpReg}, {tmpReg, unpack(regs)}, true);

            for i, reg in ipairs(retRegs) do
                self:addStatement(self:setRegister(scope, reg, Ast.IndexExpression(self:register(scope, tmpReg), Ast.NumberExpression(i))), {reg}, {tmpReg}, false);
            end
        end

        self:freeRegister(tmpReg, false);
    else
        local tmpReg = retRegs[1] or self:allocRegister(false);

        self:addStatement(self:setRegister(scope, tmpReg, Ast.StringExpression(expression.passSelfFunctionName)), {tmpReg}, {}, false);
        self:addStatement(self:setRegister(scope, tmpReg, Ast.IndexExpression(self:register(scope, baseReg), self:register(scope, tmpReg))), {tmpReg}, {baseReg, tmpReg}, false);
        self:addStatement(self:setRegister(scope, retRegs[1], Ast.FunctionCallExpression(self:register(scope, tmpReg), args)), {retRegs[1]}, {baseReg, unpack(regs)}, true);
    end

    for i, reg in ipairs(regs) do
        self:freeRegister(reg, false);
    end

    return retRegs;
end;
`,"prometheus.compiler.expressions.string":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- string.lua
--
-- This Script contains the expression handler for the StringExpression.

local Ast = require("prometheus.ast");

return function(self, expression, funcDepth, numReturns)
    local scope = self.activeBlock.scope;
    local regs = {};
    for i = 1, numReturns, 1 do
        regs[i] = self:allocRegister();
        if i == 1 then
            self:addStatement(self:setRegister(scope, regs[i], Ast.StringExpression(expression.value)), {regs[i]}, {}, false);
        else
            self:addStatement(self:setRegister(scope, regs[i], Ast.NilExpression()), {regs[i]}, {}, false);
        end
    end
    return regs;
end;

`,"prometheus.compiler.expressions.table_constructor":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- table_constructor.lua
--
-- This Script contains the expression handler for the TableConstructorExpression.

local Ast = require("prometheus.ast");
local AstKind = Ast.AstKind;

return function(self, expression, funcDepth, numReturns)
    local scope = self.activeBlock.scope;
    local regs = {};
    for i = 1, numReturns do
        regs[i] = self:allocRegister();
        if i == 1 then
            local entries = {};
            local entryRegs = {};
            for i, entry in ipairs(expression.entries) do
                if entry.kind == AstKind.TableEntry then
                    local value = entry.value;
                    if i == #expression.entries and (value.kind == AstKind.FunctionCallExpression or value.kind == AstKind.PassSelfFunctionCallExpression or value.kind == AstKind.VarargExpression) then
                        local reg = self:compileExpression(entry.value, funcDepth, self.RETURN_ALL)[1];
                        table.insert(entries, Ast.TableEntry(Ast.FunctionCallExpression(
                            self:unpack(scope),
                            {self:register(scope, reg)})));
                        table.insert(entryRegs, reg);
                    else
                        local reg = self:compileExpression(entry.value, funcDepth, 1)[1];
                        table.insert(entries, Ast.TableEntry(self:register(scope, reg)));
                        table.insert(entryRegs, reg);
                    end
                else
                    local keyReg = self:compileExpression(entry.key, funcDepth, 1)[1];
                    local valReg = self:compileExpression(entry.value, funcDepth, 1)[1];
                    table.insert(entries, Ast.KeyedTableEntry(self:register(scope, keyReg), self:register(scope, valReg)));
                    table.insert(entryRegs, valReg);
                    table.insert(entryRegs, keyReg);
                end
            end
            self:addStatement(self:setRegister(scope, regs[i], Ast.TableConstructorExpression(entries)), {regs[i]}, entryRegs, false);
            for i, reg in ipairs(entryRegs) do
                self:freeRegister(reg, false);
            end
        else
            self:addStatement(self:setRegister(scope, regs[i], Ast.NilExpression()), {regs[i]}, {}, false);
        end
    end
    return regs;
end;
`,"prometheus.compiler.expressions.vararg":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- vararg.lua
--
-- This Script contains the expression handler for the VarargExpression

local Ast = require("prometheus.ast");

return function(self, expression, funcDepth, numReturns)
    local scope = self.activeBlock.scope;
    if numReturns == self.RETURN_ALL then
        return {self.varargReg};
    end
    local regs = {};
    for i = 1, numReturns do
        regs[i] = self:allocRegister(false);
        self:addStatement(self:setRegister(scope, regs[i], Ast.IndexExpression(self:register(scope, self.varargReg), Ast.NumberExpression(i))), {regs[i]}, {self.varargReg}, false);
    end
    return regs;
end;

`,"prometheus.compiler.expressions.variable":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- variable.lua
--
-- This Script contains the expression handler for the VariableExpression

local Ast = require("prometheus.ast");

return function(self, expression, funcDepth, numReturns)
    local scope = self.activeBlock.scope;
    local regs = {};
    for i = 1, numReturns do
        if i == 1 then
            if expression.scope.isGlobal then
                regs[i] = self:allocRegister(false);
                local tmpReg = self:allocRegister(false);
                self:addStatement(self:setRegister(scope, tmpReg, Ast.StringExpression(expression.scope:getVariableName(expression.id))), {tmpReg}, {}, false);
                self:addStatement(self:setRegister(scope, regs[i], Ast.IndexExpression(self:env(scope), self:register(scope, tmpReg))), {regs[i]}, {tmpReg}, true);
                self:freeRegister(tmpReg, false);
            else
                if self.scopeFunctionDepths[expression.scope] == funcDepth then
                    if self:isUpvalue(expression.scope, expression.id) then
                        local reg = self:allocRegister(false);
                        local varReg = self:getVarRegister(expression.scope, expression.id, funcDepth, nil);
                        self:addStatement(self:setRegister(scope, reg, self:getUpvalueMember(scope, self:register(scope, varReg))), {reg}, {varReg}, true);
                        regs[i] = reg;
                    else
                        regs[i] = self:getVarRegister(expression.scope, expression.id, funcDepth, nil);
                    end
                else
                    local reg = self:allocRegister(false);
                    local upvalId = self:getUpvalueId(expression.scope, expression.id);
                    scope:addReferenceToHigherScope(self.containerFuncScope, self.currentUpvaluesVar);
                    self:addStatement(self:setRegister(scope, reg, self:getUpvalueMember(scope, Ast.IndexExpression(Ast.VariableExpression(self.containerFuncScope, self.currentUpvaluesVar), Ast.NumberExpression(upvalId)))), {reg}, {}, true);
                    regs[i] = reg;
                end
            end
        else
            regs[i] = self:allocRegister();
            self:addStatement(self:setRegister(scope, regs[i], Ast.NilExpression()), {regs[i]}, {}, false);
        end
    end
    return regs;
end;

`,"prometheus.compiler.expressions":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- expressions.lua
--
-- This Script contains the expression handlers: exports handler table keyed by AstKind.

local Ast = require("prometheus.ast");
local AstKind = Ast.AstKind;

local handlers = {};
local expressions = "prometheus.compiler.expressions.";
local function requireExpression(name)
    return require(expressions .. name);
end
handlers[AstKind.StringExpression] = requireExpression("string");
handlers[AstKind.NumberExpression] = requireExpression("number");
handlers[AstKind.BooleanExpression] = requireExpression("boolean");
handlers[AstKind.NilExpression] = requireExpression("nil");
handlers[AstKind.VariableExpression] = requireExpression("variable");
handlers[AstKind.FunctionCallExpression] = requireExpression("function_call");
handlers[AstKind.PassSelfFunctionCallExpression] = requireExpression("pass_self_function_call");
handlers[AstKind.IndexExpression] = requireExpression("index");
handlers[AstKind.NotExpression] = requireExpression("not");
handlers[AstKind.NegateExpression] = requireExpression("negate");
handlers[AstKind.LenExpression] = requireExpression("len");
handlers[AstKind.OrExpression] = requireExpression("or");
handlers[AstKind.AndExpression] = requireExpression("and");
handlers[AstKind.TableConstructorExpression] = requireExpression("table_constructor");
handlers[AstKind.FunctionLiteralExpression] = requireExpression("function_literal");
handlers[AstKind.VarargExpression] = requireExpression("vararg");
handlers[AstKind.IfElseExpression] = requireExpression("if_else");

-- Binary ops share one handler
local binaryHandler = requireExpression("binary");
handlers[AstKind.LessThanExpression] = binaryHandler;
handlers[AstKind.GreaterThanExpression] = binaryHandler;
handlers[AstKind.LessThanOrEqualsExpression] = binaryHandler;
handlers[AstKind.GreaterThanOrEqualsExpression] = binaryHandler;
handlers[AstKind.NotEqualsExpression] = binaryHandler;
handlers[AstKind.EqualsExpression] = binaryHandler;
handlers[AstKind.StrCatExpression] = binaryHandler;
handlers[AstKind.AddExpression] = binaryHandler;
handlers[AstKind.SubExpression] = binaryHandler;
handlers[AstKind.MulExpression] = binaryHandler;
handlers[AstKind.DivExpression] = binaryHandler;
handlers[AstKind.ModExpression] = binaryHandler;
handlers[AstKind.PowExpression] = binaryHandler;

return handlers;

`,"prometheus.compiler.register":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- register.lua
--
-- This Script contains the register management for the compiler.

local Ast = require("prometheus.ast");
local constants = require("prometheus.compiler.constants");
local randomStrings = require("prometheus.randomStrings");

local AstKind = Ast.AstKind;
local MAX_REGS = constants.MAX_REGS;

local STATE_MOD = 2 ^ 25;

return function(Compiler)
    local ID_SEEDS = { 17, 31, 67, 127, 257, 509, 1021, 2039 };

    -- Encode a block id as an arithmetic expression. Every block id already
    -- comes from the compiler as a random 24-bit value, so the emitted
    -- comparisons never expose a counter and no linear scan can order the
    -- blocks statically.
    function Compiler:obfuscateBlockId(id)
        if type(id) ~= "number" then
            return id;
        end
        local raw = id % STATE_MOD;
        -- The extra affine variant is only used on a small fraction of the
        -- ids: it is the most expensive form and would otherwise dominate the
        -- output size of the other presets.
        local variant = math.random(1, 20);
        if variant >= 20 then variant = 7; end
        local k = ID_SEEDS[math.random(1, #ID_SEEDS)];
        if variant == 7 then
            -- Affine form: the value is multiplied and divided again, so static
            -- constant folding cannot recover the plain block id in one pass.
            local a = 2 + math.random(1, 4);
            local b = math.random(1, 64);
            return Ast.DivExpression(
                Ast.SubExpression(
                    Ast.AddExpression(
                        Ast.MulExpression(Ast.NumberExpression(raw), Ast.NumberExpression(a)),
                        Ast.NumberExpression(b)
                    ),
                    Ast.NumberExpression(b)
                ),
                Ast.NumberExpression(a)
            );
        end
        if variant == 1 then
            return Ast.SubExpression(
                Ast.AddExpression(Ast.NumberExpression(raw + k), Ast.NumberExpression(k)),
                Ast.NumberExpression(k * 2)
            );
        elseif variant == 2 then
            return Ast.AddExpression(
                Ast.SubExpression(Ast.NumberExpression(raw), Ast.NumberExpression(k)),
                Ast.NumberExpression(k)
            );
        elseif variant == 3 then
            return Ast.SubExpression(
                Ast.MulExpression(
                    Ast.AddExpression(Ast.NumberExpression(raw), Ast.NumberExpression(k)),
                    Ast.NumberExpression(2)
                ),
                Ast.AddExpression(Ast.NumberExpression(raw), Ast.NumberExpression(k * 2))
            );
        elseif variant == 4 then
            return Ast.SubExpression(
                Ast.AddExpression(Ast.NumberExpression(raw + k), Ast.NumberExpression(1)),
                Ast.NumberExpression(k + 1)
            );
        elseif variant == 5 then
            return Ast.AddExpression(
                Ast.SubExpression(Ast.NumberExpression(raw - k), Ast.NumberExpression(1)),
                Ast.NumberExpression(k + 1)
            );
        else
            return Ast.NumberExpression(raw);
        end
    end

    function Compiler:freeRegister(id, force)
        if force or not (self.registers[id] == self.VAR_REGISTER) then
            self.usedRegisters = self.usedRegisters - 1;
            self.registers[id] = false
        end
    end

    function Compiler:isVarRegister(id)
        return self.registers[id] == self.VAR_REGISTER;
    end

    function Compiler:allocRegister(isVar)
        self.usedRegisters = self.usedRegisters + 1;

        if not isVar then
            if not self.registers[self.POS_REGISTER] then
                self.registers[self.POS_REGISTER] = true;
                return self.POS_REGISTER;
            end

            if not self.registers[self.RETURN_REGISTER] then
                self.registers[self.RETURN_REGISTER] = true;
                return self.RETURN_REGISTER;
            end
        end

        local id = 0;
        if self.usedRegisters < MAX_REGS * constants.MAX_REGS_MUL then
            repeat
                id = math.random(1, MAX_REGS - 1);
            until not self.registers[id];
        else
            repeat
                id = id + 1;
            until not self.registers[id];
        end

        if id > self.maxUsedRegister then
            self.maxUsedRegister = id;
        end

        if(isVar) then
            self.registers[id] = self.VAR_REGISTER;
        else
            self.registers[id] = true
        end
        return id;
    end

    function Compiler:isUpvalue(scope, id)
        return self.upvalVars[scope] and self.upvalVars[scope][id];
    end

    function Compiler:makeUpvalue(scope, id)
        if(not self.upvalVars[scope]) then
            self.upvalVars[scope] = {}
        end
        self.upvalVars[scope][id] = true;
    end

    function Compiler:getVarRegister(scope, id, functionDepth, potentialId)
        if(not self.registersForVar[scope]) then
            self.registersForVar[scope] = {};
            self.scopeFunctionDepths[scope] = functionDepth;
        end

        local reg = self.registersForVar[scope][id];
        if not reg then
            if potentialId and self.registers[potentialId] ~= self.VAR_REGISTER and potentialId ~= self.POS_REGISTER and potentialId ~= self.RETURN_REGISTER then
                self.registers[potentialId] = self.VAR_REGISTER;
                reg = potentialId;
            else
                reg = self:allocRegister(true);
            end
            self.registersForVar[scope][id] = reg;
        end
        return reg;
    end

    function Compiler:getRegisterVarId(id)
        local varId = self.registerVars[id];
        if not varId then
            varId = self.containerFuncScope:addVariable();
            self.registerVars[id] = varId;
        end
        return varId;
    end

    function Compiler:register(scope, id)
        if id == self.POS_REGISTER then
            return self:pos(scope);
        end

        if id == self.RETURN_REGISTER then
            return self:getReturn(scope);
        end

        if id < MAX_REGS then
            local vid = self:getRegisterVarId(id);
            scope:addReferenceToHigherScope(self.containerFuncScope, vid);
            return Ast.VariableExpression(self.containerFuncScope, vid);
        end

        local vid = self:getRegisterVarId(MAX_REGS);
        scope:addReferenceToHigherScope(self.containerFuncScope, vid);
        return Ast.IndexExpression(Ast.VariableExpression(self.containerFuncScope, vid), Ast.NumberExpression((id - MAX_REGS) + 1));
    end

    function Compiler:registerList(scope, ids)
        local l = {};
        for i, id in ipairs(ids) do
            table.insert(l, self:register(scope, id));
        end
        return l;
    end

    function Compiler:registerAssignment(scope, id)
        if id == self.POS_REGISTER then
            return self:posAssignment(scope);
        end
        if id == self.RETURN_REGISTER then
            return self:returnAssignment(scope);
        end

        if id < MAX_REGS then
            local vid = self:getRegisterVarId(id);
            scope:addReferenceToHigherScope(self.containerFuncScope, vid);
            return Ast.AssignmentVariable(self.containerFuncScope, vid);
        end

        local vid = self:getRegisterVarId(MAX_REGS);
        scope:addReferenceToHigherScope(self.containerFuncScope, vid);
        return Ast.AssignmentIndexing(Ast.VariableExpression(self.containerFuncScope, vid), Ast.NumberExpression((id - MAX_REGS) + 1));
    end

    function Compiler:setRegister(scope, id, val, compundArg)
        if(compundArg) then
            return compundArg(self:registerAssignment(scope, id), val);
        end
        if id == self.POS_REGISTER and val then
            local function obfuscateNode(n)
                if type(n) ~= "table" then return n end
                if n.kind == AstKind.NumberExpression then
                    return self:obfuscateBlockId(n.value);
                elseif n.kind == AstKind.OrExpression then
                    n.lhs = obfuscateNode(n.lhs);
                    n.rhs = obfuscateNode(n.rhs);
                elseif n.kind == AstKind.AndExpression then
                    n.lhs = obfuscateNode(n.lhs);
                    n.rhs = obfuscateNode(n.rhs);
                end
                return n;
            end
            val = obfuscateNode(val);
        end
        return Ast.AssignmentStatement({
            self:registerAssignment(scope, id)
        }, {
            val
        });
    end

    function Compiler:setRegisters(scope, ids, vals)
        local idStats = {};
        for i, id in ipairs(ids) do
            table.insert(idStats, self:registerAssignment(scope, id));
        end

        return Ast.AssignmentStatement(idStats, vals);
    end

    function Compiler:copyRegisters(scope, to, from)
        local idStats = {};
        local vals = {};
        for i, id in ipairs(to) do
            local fromId = from[i];
            if(fromId ~= id) then
                table.insert(idStats, self:registerAssignment(scope, id));
                table.insert(vals, self:register(scope, fromId));
            end
        end

        if(#idStats > 0 and #vals > 0) then
            return Ast.AssignmentStatement(idStats, vals);
        end
    end

    function Compiler:resetRegisters()
        self.registers = {};
    end

    function Compiler:pos(scope)
        scope:addReferenceToHigherScope(self.containerFuncScope, self.posVar);
        return Ast.VariableExpression(self.containerFuncScope, self.posVar);
    end

    -- Constant pool used by the dispatch comparisons. The values come from the
    -- per-build RNG instead of a hardcoded table, so the emitted literals
    -- cannot be matched against a known fingerprint.
    function Compiler:kPool()
        if not self.offsetPoolAppended then
            local pool = {};
            for i, v in ipairs(self.offsetPool or {}) do
                pool[i] = v;
            end
            if #pool == 0 then
                pool[1] = 7;
                pool[2] = 11;
            end
            self.offsetPoolAppended = pool;
        end
        return self.offsetPoolAppended;
    end

    function Compiler:posAssignment(scope)
        scope:addReferenceToHigherScope(self.containerFuncScope, self.posVar);
        return Ast.AssignmentVariable(self.containerFuncScope, self.posVar);
    end

    function Compiler:args(scope)
        scope:addReferenceToHigherScope(self.containerFuncScope, self.argsVar);
        return Ast.VariableExpression(self.containerFuncScope, self.argsVar);
    end

    function Compiler:unpack(scope)
        scope:addReferenceToHigherScope(self.scope, self.unpackVar);
        return Ast.VariableExpression(self.scope, self.unpackVar);
    end

    function Compiler:env(scope)
        scope:addReferenceToHigherScope(self.scope, self.envVar);
        return Ast.VariableExpression(self.scope, self.envVar);
    end

    function Compiler:jmp(scope, to)
        scope:addReferenceToHigherScope(self.containerFuncScope, self.posVar);
        return Ast.AssignmentStatement({Ast.AssignmentVariable(self.containerFuncScope, self.posVar)},{to});
    end

    function Compiler:setPos(scope, val)
        if not val then
            local v = Ast.IndexExpression(self:env(scope), randomStrings.randomStringNode(math.random(12, 14)));
            scope:addReferenceToHigherScope(self.containerFuncScope, self.posVar);
            return Ast.AssignmentStatement({Ast.AssignmentVariable(self.containerFuncScope, self.posVar)}, {v});
        end
        scope:addReferenceToHigherScope(self.containerFuncScope, self.posVar);
        local targetExpr;
        if type(val) == "number" then
            targetExpr = self:obfuscateBlockId(val);
        elseif type(val) == "table" and val.kind == AstKind.NumberExpression then
            targetExpr = self:obfuscateBlockId(val.value);
        else
            targetExpr = val;
        end
        return Ast.AssignmentStatement({Ast.AssignmentVariable(self.containerFuncScope, self.posVar)}, {targetExpr});
    end

    function Compiler:setReturn(scope, val)
        scope:addReferenceToHigherScope(self.containerFuncScope, self.returnVar);
        return Ast.AssignmentStatement({Ast.AssignmentVariable(self.containerFuncScope, self.returnVar)}, {val});
    end

    function Compiler:getReturn(scope)
        scope:addReferenceToHigherScope(self.containerFuncScope, self.returnVar);
        return Ast.VariableExpression(self.containerFuncScope, self.returnVar);
    end

    function Compiler:returnAssignment(scope)
        scope:addReferenceToHigherScope(self.containerFuncScope, self.returnVar);
        return Ast.AssignmentVariable(self.containerFuncScope, self.returnVar);
    end

    function Compiler:setUpvalueMember(scope, idExpr, valExpr, compoundConstructor)
        scope:addReferenceToHigherScope(self.scope, self.upvaluesTable);
        if compoundConstructor then
            return compoundConstructor(Ast.AssignmentIndexing(Ast.VariableExpression(self.scope, self.upvaluesTable), idExpr), valExpr);
        end
        return Ast.AssignmentStatement({Ast.AssignmentIndexing(Ast.VariableExpression(self.scope, self.upvaluesTable), idExpr)}, {valExpr});
    end

    function Compiler:getUpvalueMember(scope, idExpr)
        scope:addReferenceToHigherScope(self.scope, self.upvaluesTable);
        return Ast.IndexExpression(Ast.VariableExpression(self.scope, self.upvaluesTable), idExpr);
    end
end

`,"prometheus.compiler.statements.assignment":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- assignment.lua
--
-- This Script contains the statement handler for the AssignmentStatement.

local Ast = require("prometheus.ast");
local AstKind = Ast.AstKind;

return function(self, statement, funcDepth)
    local scope = self.activeBlock.scope;
    local exprregs = {};
    local assignmentIndexingRegs = {};
    for i, primaryExpr in ipairs(statement.lhs) do
        if(primaryExpr.kind == AstKind.AssignmentIndexing) then
            assignmentIndexingRegs [i] = {
                base = self:compileExpression(primaryExpr.base, funcDepth, 1)[1],
                index = self:compileExpression(primaryExpr.index, funcDepth, 1)[1],
            };
        end
    end

    for i, expr in ipairs(statement.rhs) do
        if(i == #statement.rhs and #statement.lhs > #statement.rhs) then
            local regs = self:compileExpression(expr, funcDepth, #statement.lhs - #statement.rhs + 1);

            for i, reg in ipairs(regs) do
                if(self:isVarRegister(reg)) then
                    local ro = reg;
                    reg = self:allocRegister(false);
                    self:addStatement(self:copyRegisters(scope, {reg}, {ro}), {reg}, {ro}, false);
                end
                table.insert(exprregs, reg);
            end
        else
            if statement.lhs[i] or expr.kind == AstKind.FunctionCallExpression or expr.kind == AstKind.PassSelfFunctionCallExpression then
                local reg = self:compileExpression(expr, funcDepth, 1)[1];
                if(self:isVarRegister(reg)) then
                    local ro = reg;
                    reg = self:allocRegister(false);
                    self:addStatement(self:copyRegisters(scope, {reg}, {ro}), {reg}, {ro}, false);
                end
                table.insert(exprregs, reg);
            end
        end
    end

    for i, primaryExpr in ipairs(statement.lhs) do
        if primaryExpr.kind == AstKind.AssignmentVariable then
            if primaryExpr.scope.isGlobal then
                local tmpReg = self:allocRegister(false);
                self:addStatement(self:setRegister(scope, tmpReg, Ast.StringExpression(primaryExpr.scope:getVariableName(primaryExpr.id))), {tmpReg}, {}, false);
                self:addStatement(Ast.AssignmentStatement({Ast.AssignmentIndexing(self:env(scope), self:register(scope, tmpReg))},
                 {self:register(scope, exprregs[i])}), {}, {tmpReg, exprregs[i]}, true);
                self:freeRegister(tmpReg, false);
            else
                if self.scopeFunctionDepths[primaryExpr.scope] == funcDepth then
                    if self:isUpvalue(primaryExpr.scope, primaryExpr.id) then
                        local reg = self:getVarRegister(primaryExpr.scope, primaryExpr.id, funcDepth);
                        self:addStatement(self:setUpvalueMember(scope, self:register(scope, reg), self:register(scope, exprregs[i])), {}, {reg, exprregs[i]}, true);
                    else
                        local reg = self:getVarRegister(primaryExpr.scope, primaryExpr.id, funcDepth, exprregs[i]);
                        if reg ~= exprregs[i] then
                            self:addStatement(self:setRegister(scope, reg, self:register(scope, exprregs[i])), {reg}, {exprregs[i]}, false);
                        end
                    end
                else
                    local upvalId = self:getUpvalueId(primaryExpr.scope, primaryExpr.id);
                    scope:addReferenceToHigherScope(self.containerFuncScope, self.currentUpvaluesVar);
                    self:addStatement(self:setUpvalueMember(scope, Ast.IndexExpression(Ast.VariableExpression(self.containerFuncScope, self.currentUpvaluesVar), Ast.NumberExpression(upvalId)), self:register(scope, exprregs[i])), {}, {exprregs[i]}, true);
                end
            end
        elseif primaryExpr.kind == AstKind.AssignmentIndexing then
            local baseReg = assignmentIndexingRegs[i].base;
            local indexReg = assignmentIndexingRegs[i].index;
            self:addStatement(Ast.AssignmentStatement({
                Ast.AssignmentIndexing(self:register(scope, baseReg), self:register(scope, indexReg))
            }, {
                self:register(scope, exprregs[i])
            }), {}, {exprregs[i], baseReg, indexReg}, true);
            self:freeRegister(exprregs[i], false);
            self:freeRegister(baseReg, false);
            self:freeRegister(indexReg, false);
        else
            error(string.format("Invalid Assignment lhs: %s", statement.lhs));
        end
    end
end;
`,"prometheus.compiler.statements.break_statement":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- break_statement.lua
--
-- This Script contains the statement handler for the BreakStatement.

local Ast = require("prometheus.ast");

return function(self, statement, funcDepth)
    local scope = self.activeBlock.scope;
    local toFreeVars = {};
    local statScope;
    repeat
        statScope = statScope and statScope.parentScope or statement.scope;
        for id, name in ipairs(statScope.variables) do
            table.insert(toFreeVars, {
                scope = statScope,
                id = id;
            });
        end
    until statScope == statement.loop.body.scope;

    for i, var in pairs(toFreeVars) do
        local varScope, id = var.scope, var.id;
        local varReg = self:getVarRegister(varScope, id, nil, nil);
        if self:isUpvalue(varScope, id) then
            scope:addReferenceToHigherScope(self.scope, self.freeUpvalueFunc);
            self:addStatement(self:setRegister(scope, varReg, Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.freeUpvalueFunc), {
                self:register(scope, varReg)
            })), {varReg}, {varReg}, false);
        else
            self:addStatement(self:setRegister(scope, varReg, Ast.NilExpression()), {varReg}, {}, false);
        end
    end


    self:addStatement(self:setPos(scope, statement.loop.__final_block.id), {self.POS_REGISTER}, {}, false);
    self.activeBlock.advanceToNextBlock = false;
end;
`,"prometheus.compiler.statements.compound":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- compound.lua
--
-- This Script contains the statement handler for the Compound statements (compound add, sub, mul, etc.)

local Ast = require("prometheus.ast");
local AstKind = Ast.AstKind;

local compoundConstructors = {
    [AstKind.CompoundAddStatement] = Ast.CompoundAddStatement,
    [AstKind.CompoundSubStatement] = Ast.CompoundSubStatement,
    [AstKind.CompoundMulStatement] = Ast.CompoundMulStatement,
    [AstKind.CompoundDivStatement] = Ast.CompoundDivStatement,
    [AstKind.CompoundModStatement] = Ast.CompoundModStatement,
    [AstKind.CompoundPowStatement] = Ast.CompoundPowStatement,
    [AstKind.CompoundConcatStatement] = Ast.CompoundConcatStatement,
};

return function(self, statement, funcDepth)
    local scope = self.activeBlock.scope;
    local compoundConstructor = compoundConstructors[statement.kind];
    if statement.lhs.kind == AstKind.AssignmentIndexing then
        local indexing = statement.lhs;
        local baseReg = self:compileExpression(indexing.base, funcDepth, 1)[1];
        local indexReg = self:compileExpression(indexing.index, funcDepth, 1)[1];
        local valueReg = self:compileExpression(statement.rhs, funcDepth, 1)[1];

        self:addStatement(compoundConstructor(Ast.AssignmentIndexing(self:register(scope, baseReg), self:register(scope, indexReg)), self:register(scope, valueReg)), {}, {baseReg, indexReg, valueReg}, true);
        self:freeRegister(baseReg, false);
        self:freeRegister(indexReg, false);
        self:freeRegister(valueReg, false);
    else
        local valueReg = self:compileExpression(statement.rhs, funcDepth, 1)[1];
        local primaryExpr = statement.lhs;
        if primaryExpr.scope.isGlobal then
            local tmpReg = self:allocRegister(false);
            self:addStatement(self:setRegister(scope, tmpReg, Ast.StringExpression(primaryExpr.scope:getVariableName(primaryExpr.id))), {tmpReg}, {}, false);
            self:addStatement(compoundConstructor(Ast.AssignmentIndexing(self:env(scope), self:register(scope, tmpReg)),
             self:register(scope, valueReg)), {}, {tmpReg, valueReg}, true);
            self:freeRegister(tmpReg, false);
            self:freeRegister(valueReg, false);
        else
            if self.scopeFunctionDepths[primaryExpr.scope] == funcDepth then
                if self:isUpvalue(primaryExpr.scope, primaryExpr.id) then
                    local reg = self:getVarRegister(primaryExpr.scope, primaryExpr.id, funcDepth);
                    self:addStatement(self:setUpvalueMember(scope, self:register(scope, reg), self:register(scope, valueReg), compoundConstructor), {}, {reg, valueReg}, true);
                else
                    local reg = self:getVarRegister(primaryExpr.scope, primaryExpr.id, funcDepth, valueReg);
                    if reg ~= valueReg then
                        self:addStatement(self:setRegister(scope, reg, self:register(scope, valueReg), compoundConstructor), {reg}, {valueReg}, false);
                    end
                end
            else
                local upvalId = self:getUpvalueId(primaryExpr.scope, primaryExpr.id);
                scope:addReferenceToHigherScope(self.containerFuncScope, self.currentUpvaluesVar);
                self:addStatement(self:setUpvalueMember(scope, Ast.IndexExpression(Ast.VariableExpression(self.containerFuncScope, self.currentUpvaluesVar), Ast.NumberExpression(upvalId)), self:register(scope, valueReg), compoundConstructor), {}, {valueReg}, true);
            end
            self:freeRegister(valueReg, false);
        end
    end
end;
`,"prometheus.compiler.statements.continue_statement":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- continue_statement.lua
--
-- This Script contains the statement handler for the ContinueStatement.

local Ast = require("prometheus.ast");

return function(self, statement, funcDepth)
    local scope = self.activeBlock.scope;
    local toFreeVars = {};
    local statScope;
    repeat
        statScope = statScope and statScope.parentScope or statement.scope;
        for id, _ in pairs(statScope.variables) do
            table.insert(toFreeVars, {
                scope = statScope,
                id = id;
            });
        end
    until statScope == statement.loop.body.scope;

    for _, var in ipairs(toFreeVars) do
        local varScope, id = var.scope, var.id;
        local varReg = self:getVarRegister(varScope, id, nil, nil);
        if self:isUpvalue(varScope, id) then
            scope:addReferenceToHigherScope(self.scope, self.freeUpvalueFunc);
            self:addStatement(self:setRegister(scope, varReg, Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.freeUpvalueFunc), {
                self:register(scope, varReg)
            })), {varReg}, {varReg}, false);
        else
            self:addStatement(self:setRegister(scope, varReg, Ast.NilExpression()), {varReg}, {}, false);
        end
    end


    self:addStatement(self:setPos(scope, statement.loop.__start_block.id), {self.POS_REGISTER}, {}, false);
    self.activeBlock.advanceToNextBlock = false;
end;
`,"prometheus.compiler.statements.do_statement":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- do_statement.lua
--
-- This Script contains the statement handler for the DoStatement.

return function(self, statement, funcDepth)
    self:compileBlock(statement.body, funcDepth);
end;

`,"prometheus.compiler.statements.for_in_statement":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- for_in_statement.lua
--
-- This Script contains the statement handler for the ForInStatement

local Ast = require("prometheus.ast");

return function(self, statement, funcDepth)
    local scope = self.activeBlock.scope;
    local expressionsLength = #statement.expressions;
    local exprregs = {};
    for i, expr in ipairs(statement.expressions) do
        if(i == expressionsLength and expressionsLength < 3) then
            local regs = self:compileExpression(expr, funcDepth, 4 - expressionsLength);
            for i = 1, 4 - expressionsLength do
                table.insert(exprregs, regs[i]);
            end
        else
            if i <= 3 then
                table.insert(exprregs, self:compileExpression(expr, funcDepth, 1)[1])
            else
                self:freeRegister(self:compileExpression(expr, funcDepth, 1)[1], false);
            end
        end
    end

    for i, reg in ipairs(exprregs) do
        if reg and self.registers[reg] ~= self.VAR_REGISTER and reg ~= self.POS_REGISTER and reg ~= self.RETURN_REGISTER then
            self.registers[reg] = self.VAR_REGISTER;
        else
            exprregs[i] = self:allocRegister(true);
            self:addStatement(self:copyRegisters(scope, {exprregs[i]}, {reg}), {exprregs[i]}, {reg}, false);
        end
    end

    local checkBlock = self:createBlock();
    local bodyBlock = self:createBlock();
    local finalBlock = self:createBlock();

    statement.__start_block = checkBlock;
    statement.__final_block = finalBlock;

    self:addStatement(self:setPos(scope, checkBlock.id), {self.POS_REGISTER}, {}, false);

    self:setActiveBlock(checkBlock);
    local scope = self.activeBlock.scope;

    local varRegs = {};
    for i, id in ipairs(statement.ids) do
        varRegs[i] = self:getVarRegister(statement.scope, id, funcDepth)
    end



    self:addStatement(Ast.AssignmentStatement({
        self:registerAssignment(scope, exprregs[3]),
        varRegs[2] and self:registerAssignment(scope, varRegs[2]),
    }, {
        Ast.FunctionCallExpression(self:register(scope, exprregs[1]), {
            self:register(scope, exprregs[2]),
            self:register(scope, exprregs[3]),
        })
    }), {exprregs[3], varRegs[2]}, {exprregs[1], exprregs[2], exprregs[3]}, true);



    self:addStatement(Ast.AssignmentStatement({
        self:posAssignment(scope)
    }, {
        Ast.OrExpression(Ast.AndExpression(self:register(scope, exprregs[3]), Ast.NumberExpression(bodyBlock.id)), Ast.NumberExpression(finalBlock.id))
    }), {self.POS_REGISTER}, {exprregs[3]}, false);

    self:setActiveBlock(bodyBlock);
    local scope = self.activeBlock.scope;

    self:addStatement(self:copyRegisters(scope, {varRegs[1]}, {exprregs[3]}), {varRegs[1]}, {exprregs[3]}, false);

    for i=3, #varRegs do
        self:addStatement(self:setRegister(scope, varRegs[i], Ast.NilExpression()), {varRegs[i]}, {}, false);
    end

    for i, id in ipairs(statement.ids) do
        if(self:isUpvalue(statement.scope, id)) then
            local varreg = varRegs[i];
            local tmpReg = self:allocRegister(false);
            scope:addReferenceToHigherScope(self.scope, self.allocUpvalFunction);
            self:addStatement(self:setRegister(scope, tmpReg, Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.allocUpvalFunction), {})), {tmpReg}, {}, false);
            self:addStatement(self:setUpvalueMember(scope, self:register(scope, tmpReg), self:register(scope, varreg)), {}, {tmpReg, varreg}, true);
            self:addStatement(self:copyRegisters(scope, {varreg}, {tmpReg}), {varreg}, {tmpReg}, false);
            self:freeRegister(tmpReg, false);
        end
    end

    self:compileBlock(statement.body, funcDepth);
    self:addStatement(self:setPos(scope, checkBlock.id), {self.POS_REGISTER}, {}, false);
    self:setActiveBlock(finalBlock);

    for i, _ in ipairs(exprregs) do
        self:freeRegister(exprregs[i], true)
    end
end;
`,"prometheus.compiler.statements.for_statement":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- for_statement.lua
--
-- This Script contains the statement handler for the ForStatement

local Ast = require("prometheus.ast");
local util = require("prometheus.util");

return function(self, statement, funcDepth)
    local scope = self.activeBlock.scope;
    local checkBlock = self:createBlock();
    local innerBlock = self:createBlock();
    local finalBlock = self:createBlock();

    statement.__start_block = checkBlock;
    statement.__final_block = finalBlock;

    local posState = self.registers[self.POS_REGISTER];
    self.registers[self.POS_REGISTER] = self.VAR_REGISTER;

    local initialReg = self:compileExpression(statement.initialValue, funcDepth, 1)[1];

    local finalExprReg = self:compileExpression(statement.finalValue, funcDepth, 1)[1];
    local finalReg = self:allocRegister(false);
    self:addStatement(self:copyRegisters(scope, {finalReg}, {finalExprReg}), {finalReg}, {finalExprReg}, false);
    self:freeRegister(finalExprReg);

    local incrementExprReg = self:compileExpression(statement.incrementBy, funcDepth, 1)[1];
    local incrementReg = self:allocRegister(false);
    self:addStatement(self:copyRegisters(scope, {incrementReg}, {incrementExprReg}), {incrementReg}, {incrementExprReg}, false);
    self:freeRegister(incrementExprReg);

    local tmpReg = self:allocRegister(false);
    self:addStatement(self:setRegister(scope, tmpReg, Ast.NumberExpression(0)), {tmpReg}, {}, false);
    local incrementIsNegReg = self:allocRegister(false);

    local shouldSwap3 = math.random(1, 2) == 2;
    local shuffledRegs4 = shouldSwap3 and {incrementReg, tmpReg} or {tmpReg, incrementReg};
    self:addStatement(self:setRegister(scope, incrementIsNegReg, Ast[shouldSwap3 and "LessThanExpression" or "GreaterThanExpression"](self:register(scope, shuffledRegs4[1]), self:register(scope, shuffledRegs4[2]))), {incrementIsNegReg}, {shuffledRegs4[1], shuffledRegs4[2]}, false);

    self:freeRegister(tmpReg);

    local currentReg = self:allocRegister(true);
    self:addStatement(self:setRegister(scope, currentReg, Ast.SubExpression(self:register(scope, initialReg), self:register(scope, incrementReg))), {currentReg}, {initialReg, incrementReg}, false);
    self:freeRegister(initialReg);

    self:addStatement(self:jmp(scope, Ast.NumberExpression(checkBlock.id)), {self.POS_REGISTER}, {}, false);

    self:setActiveBlock(checkBlock);

    scope = checkBlock.scope;

    -- x = x + y or x = y + x instead of just x = x + y.
    --> NEW: In an attempt to thwart deobfuscations, despite this being a simple comparison... Shuffling these causes problems for decompilers.
    --> NOTE: This isn't unstable code, I've tested it multiple times.

    local shuffledRegs = util.shuffle({currentReg, incrementReg});
    self:addStatement(self:setRegister(scope, currentReg, Ast.AddExpression(self:register(scope, shuffledRegs[1]), self:register(scope, shuffledRegs[2]))), {currentReg}, {shuffledRegs[1], shuffledRegs[2]}, false);
    local tmpReg1 = self:allocRegister(false);
    local tmpReg2 = self:allocRegister(false);
    self:addStatement(self:setRegister(scope, tmpReg2, Ast.NotExpression(self:register(scope, incrementIsNegReg))), {tmpReg2}, {incrementIsNegReg}, false);

    local shouldSwap = math.random(1, 2) == 2;
    local shuffledRegs2 = shouldSwap and {currentReg, finalReg} or {finalReg, currentReg};
    self:addStatement(self:setRegister(scope, tmpReg1, Ast[shouldSwap and "LessThanOrEqualsExpression" or "GreaterThanOrEqualsExpression"](self:register(scope, shuffledRegs2[1]), self:register(scope, shuffledRegs2[2]))), {tmpReg1}, {shuffledRegs2[1], shuffledRegs2[2]}, false);
    self:addStatement(self:setRegister(scope, tmpReg1, Ast.AndExpression(self:register(scope, tmpReg2), self:register(scope, tmpReg1))), {tmpReg1}, {tmpReg1, tmpReg2}, false);

    local shouldSwap2 = math.random(1, 2) == 2;
    local shuffledRegs3 = shouldSwap2 and {currentReg, finalReg} or {finalReg, currentReg};
    self:addStatement(self:setRegister(scope, tmpReg2, Ast[shouldSwap2 and "GreaterThanOrEqualsExpression" or "LessThanOrEqualsExpression"](self:register(scope, shuffledRegs3[1]), self:register(scope, shuffledRegs3[2]))), {tmpReg2}, {shuffledRegs3[1], shuffledRegs3[2]}, false);

    self:addStatement(self:setRegister(scope, tmpReg2, Ast.AndExpression(self:register(scope, incrementIsNegReg), self:register(scope, tmpReg2))), {tmpReg2}, {tmpReg2, incrementIsNegReg}, false);
    self:addStatement(self:setRegister(scope, tmpReg1, Ast.OrExpression(self:register(scope, tmpReg2), self:register(scope, tmpReg1))), {tmpReg1}, {tmpReg1, tmpReg2}, false);
    self:freeRegister(tmpReg2);
    tmpReg2 = self:compileExpression(Ast.NumberExpression(innerBlock.id), funcDepth, 1)[1];
    self:addStatement(self:setRegister(scope, self.POS_REGISTER, Ast.AndExpression(self:register(scope, tmpReg1), self:register(scope, tmpReg2))), {self.POS_REGISTER}, {tmpReg1, tmpReg2}, false);
    self:freeRegister(tmpReg2);
    self:freeRegister(tmpReg1);
    tmpReg2 = self:compileExpression(Ast.NumberExpression(finalBlock.id), funcDepth, 1)[1];
    self:addStatement(self:setRegister(scope, self.POS_REGISTER, Ast.OrExpression(self:register(scope, self.POS_REGISTER), self:register(scope, tmpReg2))), {self.POS_REGISTER}, {self.POS_REGISTER, tmpReg2}, false);
    self:freeRegister(tmpReg2);

    self:setActiveBlock(innerBlock);
    scope = innerBlock.scope;
    self.registers[self.POS_REGISTER] = posState;

    local varReg = self:getVarRegister(statement.scope, statement.id, funcDepth, nil);

    if(self:isUpvalue(statement.scope, statement.id)) then
        scope:addReferenceToHigherScope(self.scope, self.allocUpvalFunction);
        self:addStatement(self:setRegister(scope, varReg, Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.allocUpvalFunction), {})), {varReg}, {}, false);
        self:addStatement(self:setUpvalueMember(scope, self:register(scope, varReg), self:register(scope, currentReg)), {}, {varReg, currentReg}, true);
    else
        self:addStatement(self:setRegister(scope, varReg, self:register(scope, currentReg)), {varReg}, {currentReg}, false);
    end


    self:compileBlock(statement.body, funcDepth);
    self:addStatement(self:setRegister(scope, self.POS_REGISTER, Ast.NumberExpression(checkBlock.id)), {self.POS_REGISTER}, {}, false);

    self.registers[self.POS_REGISTER] = self.VAR_REGISTER;
    self:freeRegister(finalReg);
    self:freeRegister(incrementIsNegReg);
    self:freeRegister(incrementReg);
    self:freeRegister(currentReg, true);

    self.registers[self.POS_REGISTER] = posState;
    self:setActiveBlock(finalBlock);
end;

`,"prometheus.compiler.statements.function_call":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- function_call.lua
--
-- This Script contains the statement handler for the FunctionCallStatement.

local Ast = require("prometheus.ast");
local AstKind = Ast.AstKind;

return function(self, statement, funcDepth)
    local scope = self.activeBlock.scope;
    local baseReg = self:compileExpression(statement.base, funcDepth, 1)[1];
    local retReg = self:allocRegister(false);
    local regs = {};
    local args = {};

    for i, expr in ipairs(statement.args) do
        if i == #statement.args and (expr.kind == AstKind.FunctionCallExpression or expr.kind == AstKind.PassSelfFunctionCallExpression or expr.kind == AstKind.VarargExpression) then
            local reg = self:compileExpression(expr, funcDepth, self.RETURN_ALL)[1];
            table.insert(args, Ast.FunctionCallExpression(
                self:unpack(scope),
                {self:register(scope, reg)}));
            table.insert(regs, reg);
        else
            local reg = self:compileExpression(expr, funcDepth, 1)[1];
            local argExpr = self:register(scope, reg);
            table.insert(args, argExpr);
            table.insert(regs, reg);
        end
    end

    self:addStatement(self:setRegister(scope, retReg, Ast.FunctionCallExpression(self:register(scope, baseReg), args)), {retReg}, {baseReg, unpack(regs)}, true);
    self:freeRegister(baseReg, false);
    self:freeRegister(retReg, false);
    for _, reg in ipairs(regs) do
        self:freeRegister(reg, false);
    end
end;

`,"prometheus.compiler.statements.function_declaration":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- function_declaration.lua
--
-- This Script contains the statement handler for the FunctionDeclaration.

local Ast = require("prometheus.ast");

return function(self, statement, funcDepth)
    local scope = self.activeBlock.scope;
    local retReg = self:compileFunction(statement, funcDepth);
    if(#statement.indices > 0) then
        local tblReg;
        if statement.scope.isGlobal then
            tblReg = self:allocRegister(false);
            self:addStatement(self:setRegister(scope, tblReg, Ast.StringExpression(statement.scope:getVariableName(statement.id))), {tblReg}, {}, false);
            self:addStatement(self:setRegister(scope, tblReg, Ast.IndexExpression(self:env(scope), self:register(scope, tblReg))), {tblReg}, {tblReg}, true);
        else
            if self.scopeFunctionDepths[statement.scope] == funcDepth then
                if self:isUpvalue(statement.scope, statement.id) then
                    tblReg = self:allocRegister(false);
                    local reg = self:getVarRegister(statement.scope, statement.id, funcDepth);
                    self:addStatement(self:setRegister(scope, tblReg, self:getUpvalueMember(scope, self:register(scope, reg))), {tblReg}, {reg}, true);
                else
                    tblReg = self:getVarRegister(statement.scope, statement.id, funcDepth, retReg);
                end
            else
                tblReg = self:allocRegister(false);
                local upvalId = self:getUpvalueId(statement.scope, statement.id);
                scope:addReferenceToHigherScope(self.containerFuncScope, self.currentUpvaluesVar);
                self:addStatement(self:setRegister(scope, tblReg, self:getUpvalueMember(scope, Ast.IndexExpression(Ast.VariableExpression(self.containerFuncScope, self.currentUpvaluesVar), Ast.NumberExpression(upvalId)))), {tblReg}, {}, true);
            end
        end

        for i = 1, #statement.indices - 1 do
            local index = statement.indices[i];
            local indexReg = self:compileExpression(Ast.StringExpression(index), funcDepth, 1)[1];
            local tblRegOld = tblReg;
            tblReg = self:allocRegister(false);
            self:addStatement(self:setRegister(scope, tblReg, Ast.IndexExpression(self:register(scope, tblRegOld), self:register(scope, indexReg))), {tblReg}, {tblReg, indexReg}, false);
            self:freeRegister(tblRegOld, false);
            self:freeRegister(indexReg, false);
        end

        local index = statement.indices[#statement.indices];
        local indexReg = self:compileExpression(Ast.StringExpression(index), funcDepth, 1)[1];
        self:addStatement(Ast.AssignmentStatement({
            Ast.AssignmentIndexing(self:register(scope, tblReg), self:register(scope, indexReg)),
        }, {
            self:register(scope, retReg),
        }), {}, {tblReg, indexReg, retReg}, true);
        self:freeRegister(indexReg, false);
        self:freeRegister(tblReg, false);
        self:freeRegister(retReg, false);

        return;
    end
    if statement.scope.isGlobal then
        local tmpReg = self:allocRegister(false);
        self:addStatement(self:setRegister(scope, tmpReg, Ast.StringExpression(statement.scope:getVariableName(statement.id))), {tmpReg}, {}, false);
        self:addStatement(Ast.AssignmentStatement({Ast.AssignmentIndexing(self:env(scope), self:register(scope, tmpReg))},
         {self:register(scope, retReg)}), {}, {tmpReg, retReg}, true);
        self:freeRegister(tmpReg, false);
    else
        if self.scopeFunctionDepths[statement.scope] == funcDepth then
            if self:isUpvalue(statement.scope, statement.id) then
                local reg = self:getVarRegister(statement.scope, statement.id, funcDepth);
                self:addStatement(self:setUpvalueMember(scope, self:register(scope, reg), self:register(scope, retReg)), {}, {reg, retReg}, true);
            else
                local reg = self:getVarRegister(statement.scope, statement.id, funcDepth, retReg);
                if reg ~= retReg then
                    self:addStatement(self:setRegister(scope, reg, self:register(scope, retReg)), {reg}, {retReg}, false);
                end
            end
        else
            local upvalId = self:getUpvalueId(statement.scope, statement.id);
            scope:addReferenceToHigherScope(self.containerFuncScope, self.currentUpvaluesVar);
            self:addStatement(self:setUpvalueMember(scope, Ast.IndexExpression(Ast.VariableExpression(self.containerFuncScope, self.currentUpvaluesVar), Ast.NumberExpression(upvalId)), self:register(scope, retReg)), {}, {retReg}, true);
        end
    end
    self:freeRegister(retReg, false);
end;

`,"prometheus.compiler.statements.if_statement":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- if_statement.lua
--
-- This Script contains the statement handler for the IfStatement.

local Ast = require("prometheus.ast");

return function(self, statement, funcDepth)
    local scope = self.activeBlock.scope;
    local conditionReg = self:compileExpression(statement.condition, funcDepth, 1)[1];
    local finalBlock = self:createBlock();

    local nextBlock
    if statement.elsebody or #statement.elseifs > 0 then
        nextBlock = self:createBlock();
    else
        nextBlock = finalBlock;
    end
    local innerBlock = self:createBlock();


    self:addStatement(self:setRegister(scope, self.POS_REGISTER, Ast.OrExpression(Ast.AndExpression(self:register(scope, conditionReg), Ast.NumberExpression(innerBlock.id)), Ast.NumberExpression(nextBlock.id))), {self.POS_REGISTER}, {conditionReg}, false);

    self:freeRegister(conditionReg, false);

    self:setActiveBlock(innerBlock);
    scope = innerBlock.scope
    self:compileBlock(statement.body, funcDepth);
    self:addStatement(self:setRegister(scope, self.POS_REGISTER, Ast.NumberExpression(finalBlock.id)), {self.POS_REGISTER}, {}, false);

    for i, eif in ipairs(statement.elseifs) do
        self:setActiveBlock(nextBlock);
        conditionReg = self:compileExpression(eif.condition, funcDepth, 1)[1];
        local innerBlock = self:createBlock();
        if statement.elsebody or i < #statement.elseifs then
            nextBlock = self:createBlock();
        else
            nextBlock = finalBlock;
        end
        local scope = self.activeBlock.scope;

        self:addStatement(self:setRegister(scope, self.POS_REGISTER, Ast.OrExpression(Ast.AndExpression(self:register(scope, conditionReg), Ast.NumberExpression(innerBlock.id)), Ast.NumberExpression(nextBlock.id))), {self.POS_REGISTER}, {conditionReg}, false);


        self:freeRegister(conditionReg, false);

        self:setActiveBlock(innerBlock);
        scope = innerBlock.scope;
        self:compileBlock(eif.body, funcDepth);
        self:addStatement(self:setRegister(scope, self.POS_REGISTER, Ast.NumberExpression(finalBlock.id)), {self.POS_REGISTER}, {}, false);
    end

    if statement.elsebody then
        self:setActiveBlock(nextBlock);
        self:compileBlock(statement.elsebody, funcDepth);
        self:addStatement(self:setRegister(scope, self.POS_REGISTER, Ast.NumberExpression(finalBlock.id)), {self.POS_REGISTER}, {}, false);
    end

    self:setActiveBlock(finalBlock);
end;
`,"prometheus.compiler.statements.local_function_declaration":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- local_function_declaration.lua
--
-- This Script contains the statement handler for the LocalFunctionDeclaration

local Ast = require("prometheus.ast");

return function(self, statement, funcDepth)
    local scope = self.activeBlock.scope;

    if(self:isUpvalue(statement.scope, statement.id)) then
        local varReg = self:getVarRegister(statement.scope, statement.id, funcDepth, nil);
        scope:addReferenceToHigherScope(self.scope, self.allocUpvalFunction);
        self:addStatement(self:setRegister(scope, varReg, Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.allocUpvalFunction), {})), {varReg}, {}, false);
        local retReg = self:compileFunction(statement, funcDepth);
        self:addStatement(self:setUpvalueMember(scope, self:register(scope, varReg), self:register(scope, retReg)), {}, {varReg, retReg}, true);
        self:freeRegister(retReg, false);
    else
        local retReg = self:compileFunction(statement, funcDepth);
        local varReg = self:getVarRegister(statement.scope, statement.id, funcDepth, retReg);

        self:addStatement(self:copyRegisters(scope, {varReg}, {retReg}), {varReg}, {retReg}, false);
        self:freeRegister(retReg, false);
    end
end;

`,"prometheus.compiler.statements.local_variable_declaration":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- local_variable_declaration.lua
--
-- This Script contains the statement handler for the LocalVariableDeclaration

local Ast = require("prometheus.ast");
local AstKind = Ast.AstKind;

return function(self, statement, funcDepth)
    local scope = self.activeBlock.scope;
    local exprregs = {};
    for i, expr in ipairs(statement.expressions) do
        if(i == #statement.expressions and #statement.ids > #statement.expressions) then
            local regs = self:compileExpression(expr, funcDepth, #statement.ids - #statement.expressions + 1);
            for i, reg in ipairs(regs) do
                table.insert(exprregs, reg);
            end
        else
            if statement.ids[i] or expr.kind == AstKind.FunctionCallExpression or expr.kind == AstKind.PassSelfFunctionCallExpression then
                local reg = self:compileExpression(expr, funcDepth, 1)[1];
                table.insert(exprregs, reg);
            end
        end
    end

    if #exprregs == 0 then
        for _=1, #statement.ids do
            table.insert(exprregs, self:compileExpression(Ast.NilExpression(), funcDepth, 1)[1]);
        end
    end

    for i, id in ipairs(statement.ids) do
        if(exprregs[i]) then
            if(self:isUpvalue(statement.scope, id)) then
                local varreg = self:getVarRegister(statement.scope, id, funcDepth);
                local varReg = self:getVarRegister(statement.scope, id, funcDepth, nil);
                scope:addReferenceToHigherScope(self.scope, self.allocUpvalFunction);
                self:addStatement(self:setRegister(scope, varReg, Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.allocUpvalFunction), {})), {varReg}, {}, false);
                self:addStatement(self:setUpvalueMember(scope, self:register(scope, varReg), self:register(scope, exprregs[i])), {}, {varReg, exprregs[i]}, true);
                self:freeRegister(exprregs[i], false);
            else
                local varreg = self:getVarRegister(statement.scope, id, funcDepth, exprregs[i]);
                self:addStatement(self:copyRegisters(scope, {varreg}, {exprregs[i]}), {varreg}, {exprregs[i]}, false);
                self:freeRegister(exprregs[i], false);
            end
        end
    end

    if not self.scopeFunctionDepths[statement.scope] then
        self.scopeFunctionDepths[statement.scope] = funcDepth;
    end
end;

`,"prometheus.compiler.statements.pass_self_function_call":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- pass_self_function_call.lua
--
-- This Script contains the statement handler for the PassSelfFunctionCallStatement.

local Ast = require("prometheus.ast");
local AstKind = Ast.AstKind;

return function(self, statement, funcDepth)
    local scope = self.activeBlock.scope;
    local baseReg = self:compileExpression(statement.base, funcDepth, 1)[1];
    local tmpReg = self:allocRegister(false);
    local args = { self:register(scope, baseReg) };
    local regs = { baseReg };

    for i, expr in ipairs(statement.args) do
        if i == #statement.args and (expr.kind == AstKind.FunctionCallExpression or expr.kind == AstKind.PassSelfFunctionCallExpression or expr.kind == AstKind.VarargExpression) then
            local reg = self:compileExpression(expr, funcDepth, self.RETURN_ALL)[1];
            table.insert(args, Ast.FunctionCallExpression(
                self:unpack(scope),
                {self:register(scope, reg)}));
            table.insert(regs, reg);
        else
            local reg = self:compileExpression(expr, funcDepth, 1)[1];
            table.insert(args, self:register(scope, reg));
            table.insert(regs, reg);
        end
    end
    self:addStatement(self:setRegister(scope, tmpReg, Ast.StringExpression(statement.passSelfFunctionName)), {tmpReg}, {}, false);
    self:addStatement(self:setRegister(scope, tmpReg, Ast.IndexExpression(self:register(scope, baseReg), self:register(scope, tmpReg))), {tmpReg}, {tmpReg, baseReg}, false);

    self:addStatement(self:setRegister(scope, tmpReg, Ast.FunctionCallExpression(self:register(scope, tmpReg), args)), {tmpReg}, {tmpReg, unpack(regs)}, true);

    self:freeRegister(tmpReg, false);
    for _, reg in ipairs(regs) do
        self:freeRegister(reg, false);
    end
end;

`,"prometheus.compiler.statements.repeat_statement":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- repeat_statement.lua
--
-- This Script contains the statement handler for the RepeatStatement.

local Ast = require("prometheus.ast");

return function(self, statement, funcDepth)
    local scope = self.activeBlock.scope;
    local innerBlock = self:createBlock();
    local finalBlock = self:createBlock();
    statement.__start_block = innerBlock;
    statement.__final_block = finalBlock;

    self:addStatement(self:setRegister(scope, self.POS_REGISTER, Ast.NumberExpression(innerBlock.id)), {self.POS_REGISTER}, {}, false);
    self:setActiveBlock(innerBlock);

    for _, stat in ipairs(statement.body.statements) do
        self:compileStatement(stat, funcDepth);
    end;

    local scope = self.activeBlock.scope;
    local conditionReg = (self:compileExpression(statement.condition, funcDepth, 1))[1];
    self:addStatement(self:setRegister(scope, self.POS_REGISTER, Ast.OrExpression(Ast.AndExpression(self:register(scope, conditionReg), Ast.NumberExpression(finalBlock.id)), Ast.NumberExpression(innerBlock.id))), { self.POS_REGISTER }, { conditionReg }, false);
    self:freeRegister(conditionReg, false);

    for id, _ in ipairs(statement.body.scope.variables) do
        local varReg = self:getVarRegister(statement.body.scope, id, funcDepth, nil);
        if self:isUpvalue(statement.body.scope, id) then
            scope:addReferenceToHigherScope(self.scope, self.freeUpvalueFunc);
            self:addStatement(self:setRegister(scope, varReg, Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.freeUpvalueFunc), { self:register(scope, varReg) })), { varReg }, { varReg }, false);
        else
            self:addStatement(self:setRegister(scope, varReg, Ast.NilExpression()), { varReg }, {}, false);
        end;
        self:freeRegister(varReg, true);
    end;

    self:setActiveBlock(finalBlock);
end;
`,"prometheus.compiler.statements.return":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- return.lua
--
-- This Script contains the statement handler for the ReturnStatement.

local Ast = require("prometheus.ast");
local AstKind = Ast.AstKind;

return function(self, statement, funcDepth)
    local scope = self.activeBlock.scope;
    local entries = {};
    local regs = {};

    for i, expr in ipairs(statement.args) do
        if i == #statement.args and (expr.kind == AstKind.FunctionCallExpression or expr.kind == AstKind.PassSelfFunctionCallExpression or expr.kind == AstKind.VarargExpression) then
            local reg = self:compileExpression(expr, funcDepth, self.RETURN_ALL)[1];
            table.insert(entries, Ast.TableEntry(Ast.FunctionCallExpression(
                self:unpack(scope),
                {self:register(scope, reg)})));
            table.insert(regs, reg);
        else
            local reg = self:compileExpression(expr, funcDepth, 1)[1];
            table.insert(entries, Ast.TableEntry(self:register(scope, reg)));
            table.insert(regs, reg);
        end
    end

    for _, reg in ipairs(regs) do
        self:freeRegister(reg, false);
    end

    self:addStatement(self:setReturn(scope, Ast.TableConstructorExpression(entries)), {self.RETURN_REGISTER}, regs, false);
    self:addStatement(self:setPos(self.activeBlock.scope, nil), {self.POS_REGISTER}, {}, false);
    self.activeBlock.advanceToNextBlock = false;
end;
`,"prometheus.compiler.statements.while_statement":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- while_statement.lua
--
-- This Script contains the statement handler for the WhileStatement

local Ast = require("prometheus.ast");

return function(self, statement, funcDepth)
    local scope = self.activeBlock.scope;
    local innerBlock = self:createBlock();
    local finalBlock = self:createBlock();
    local checkBlock = self:createBlock();

    statement.__start_block = checkBlock;
    statement.__final_block = finalBlock;

    self:addStatement(self:setPos(scope, checkBlock.id), {self.POS_REGISTER}, {}, false);

    self:setActiveBlock(checkBlock);
    scope = self.activeBlock.scope;
    local conditionReg = self:compileExpression(statement.condition, funcDepth, 1)[1];
    self:addStatement(self:setRegister(scope, self.POS_REGISTER, Ast.OrExpression(Ast.AndExpression(self:register(scope, conditionReg), Ast.NumberExpression(innerBlock.id)), Ast.NumberExpression(finalBlock.id))), {self.POS_REGISTER}, {conditionReg}, false);
    self:freeRegister(conditionReg, false);

    self:setActiveBlock(innerBlock);
    local scope = self.activeBlock.scope;
    self:compileBlock(statement.body, funcDepth);
    self:addStatement(self:setPos(scope, checkBlock.id), {self.POS_REGISTER}, {}, false);
    self:setActiveBlock(finalBlock);
end;
`,"prometheus.compiler.statements":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- statements.lua
--
-- This Script contains the statement handlers: exports handler table keyed by AstKind.

local Ast = require("prometheus.ast");
local AstKind = Ast.AstKind;

local handlers = {};
local statements = "prometheus.compiler.statements.";
local function requireStatement(name)
    return require(statements .. name);
end

handlers[AstKind.ReturnStatement] = requireStatement("return");
handlers[AstKind.LocalVariableDeclaration] = requireStatement("local_variable_declaration");
handlers[AstKind.FunctionCallStatement] = requireStatement("function_call");
handlers[AstKind.PassSelfFunctionCallStatement] = requireStatement("pass_self_function_call");
handlers[AstKind.LocalFunctionDeclaration] = requireStatement("local_function_declaration");
handlers[AstKind.FunctionDeclaration] = requireStatement("function_declaration");
handlers[AstKind.AssignmentStatement] = requireStatement("assignment");
handlers[AstKind.IfStatement] = requireStatement("if_statement");
handlers[AstKind.DoStatement] = requireStatement("do_statement");
handlers[AstKind.WhileStatement] = requireStatement("while_statement");
handlers[AstKind.RepeatStatement] = requireStatement("repeat_statement");
handlers[AstKind.ForStatement] = requireStatement("for_statement");
handlers[AstKind.ForInStatement] = requireStatement("for_in_statement");
handlers[AstKind.BreakStatement] = requireStatement("break_statement");
handlers[AstKind.ContinueStatement] = requireStatement("continue_statement");

-- Compound statements share one handler
local compoundHandler = requireStatement("compound");
handlers[AstKind.CompoundAddStatement] = compoundHandler;
handlers[AstKind.CompoundSubStatement] = compoundHandler;
handlers[AstKind.CompoundMulStatement] = compoundHandler;
handlers[AstKind.CompoundDivStatement] = compoundHandler;
handlers[AstKind.CompoundModStatement] = compoundHandler;
handlers[AstKind.CompoundPowStatement] = compoundHandler;
handlers[AstKind.CompoundConcatStatement] = compoundHandler;

return handlers;

`,"prometheus.compiler.upvalue":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- upvalue.lua
--
-- This Script contains the upvalue and GC management for the compiler.

local Ast = require("prometheus.ast");
local Scope = require("prometheus.scope");
local util = require("prometheus.util");

local unpack = unpack or table.unpack;

return function(Compiler)
    function Compiler:createUpvaluesGcFunc()
        local scope = Scope:new(self.scope);
        local selfVar = scope:addVariable();

        local iteratorVar = scope:addVariable();
        local valueVar = scope:addVariable();

        local whileScope = Scope:new(scope);
        whileScope:addReferenceToHigherScope(self.scope, self.upvaluesReferenceCountsTable, 3);
        whileScope:addReferenceToHigherScope(scope, valueVar, 3);
        whileScope:addReferenceToHigherScope(scope, iteratorVar, 3);

        local ifScope = Scope:new(whileScope);
        ifScope:addReferenceToHigherScope(self.scope, self.upvaluesReferenceCountsTable, 1);
        ifScope:addReferenceToHigherScope(self.scope, self.upvaluesTable, 1);

        return Ast.FunctionLiteralExpression({Ast.VariableExpression(scope, selfVar)}, Ast.Block({
            Ast.LocalVariableDeclaration(scope, {iteratorVar, valueVar}, {Ast.NumberExpression(1), Ast.IndexExpression(Ast.VariableExpression(scope, selfVar), Ast.NumberExpression(1))}),
            Ast.WhileStatement(Ast.Block({
                Ast.AssignmentStatement({
                    Ast.AssignmentIndexing(Ast.VariableExpression(self.scope, self.upvaluesReferenceCountsTable), Ast.VariableExpression(scope, valueVar)),
                    Ast.AssignmentVariable(scope, iteratorVar),
                }, {
                    Ast.SubExpression(Ast.IndexExpression(Ast.VariableExpression(self.scope, self.upvaluesReferenceCountsTable), Ast.VariableExpression(scope, valueVar)), Ast.NumberExpression(1)),
                    Ast.AddExpression(unpack(util.shuffle{Ast.VariableExpression(scope, iteratorVar), Ast.NumberExpression(1)})),
                }),
                Ast.IfStatement(Ast.EqualsExpression(unpack(util.shuffle{Ast.IndexExpression(Ast.VariableExpression(self.scope, self.upvaluesReferenceCountsTable), Ast.VariableExpression(scope, valueVar)), Ast.NumberExpression(0)})), Ast.Block({
                    Ast.AssignmentStatement({
                        Ast.AssignmentIndexing(Ast.VariableExpression(self.scope, self.upvaluesReferenceCountsTable), Ast.VariableExpression(scope, valueVar)),
                        Ast.AssignmentIndexing(Ast.VariableExpression(self.scope, self.upvaluesTable), Ast.VariableExpression(scope, valueVar)),
                    }, {
                        Ast.NilExpression(),
                        Ast.NilExpression(),
                    })
                }, ifScope), {}, nil),
                Ast.AssignmentStatement({
                    Ast.AssignmentVariable(scope, valueVar),
                }, {
                    Ast.IndexExpression(Ast.VariableExpression(scope, selfVar), Ast.VariableExpression(scope, iteratorVar)),
                }),
            }, whileScope), Ast.VariableExpression(scope, valueVar), scope);
        }, scope));
    end

    function Compiler:createFreeUpvalueFunc()
        local scope = Scope:new(self.scope);
        local argVar = scope:addVariable();
        local ifScope = Scope:new(scope);
        ifScope:addReferenceToHigherScope(scope, argVar, 3);
        scope:addReferenceToHigherScope(self.scope, self.upvaluesReferenceCountsTable, 2);
        return Ast.FunctionLiteralExpression({Ast.VariableExpression(scope, argVar)}, Ast.Block({
            Ast.AssignmentStatement({
                Ast.AssignmentIndexing(Ast.VariableExpression(self.scope, self.upvaluesReferenceCountsTable), Ast.VariableExpression(scope, argVar))
            }, {
                Ast.SubExpression(Ast.IndexExpression(Ast.VariableExpression(self.scope, self.upvaluesReferenceCountsTable), Ast.VariableExpression(scope, argVar)), Ast.NumberExpression(1));
            }),
            Ast.IfStatement(Ast.EqualsExpression(unpack(util.shuffle{Ast.IndexExpression(Ast.VariableExpression(self.scope, self.upvaluesReferenceCountsTable), Ast.VariableExpression(scope, argVar)), Ast.NumberExpression(0)})), Ast.Block({
                Ast.AssignmentStatement({
                    Ast.AssignmentIndexing(Ast.VariableExpression(self.scope, self.upvaluesReferenceCountsTable), Ast.VariableExpression(scope, argVar)),
                    Ast.AssignmentIndexing(Ast.VariableExpression(self.scope, self.upvaluesTable), Ast.VariableExpression(scope, argVar)),
                }, {
                    Ast.NilExpression(),
                    Ast.NilExpression(),
                })
            }, ifScope), {}, nil)
        }, scope))
    end

    function Compiler:createUpvaluesProxyFunc()
        local scope = Scope:new(self.scope);
        scope:addReferenceToHigherScope(self.scope, self.newproxyVar);

        local entriesVar = scope:addVariable();

        local ifScope = Scope:new(scope);
        local proxyVar = ifScope:addVariable();
        local metatableVar = ifScope:addVariable();
        local elseScope = Scope:new(scope);
        ifScope:addReferenceToHigherScope(self.scope, self.newproxyVar);
        ifScope:addReferenceToHigherScope(self.scope, self.getmetatableVar);
        ifScope:addReferenceToHigherScope(self.scope, self.upvaluesGcFunctionVar);
        ifScope:addReferenceToHigherScope(scope, entriesVar);
        elseScope:addReferenceToHigherScope(self.scope, self.setmetatableVar);
        elseScope:addReferenceToHigherScope(scope, entriesVar);
        elseScope:addReferenceToHigherScope(self.scope, self.upvaluesGcFunctionVar);

        local forScope = Scope:new(scope);
        local forArg = forScope:addVariable();
        forScope:addReferenceToHigherScope(self.scope, self.upvaluesReferenceCountsTable, 2);
        forScope:addReferenceToHigherScope(scope, entriesVar, 2);

        return Ast.FunctionLiteralExpression({Ast.VariableExpression(scope, entriesVar)}, Ast.Block({
            Ast.ForStatement(forScope, forArg, Ast.NumberExpression(1), Ast.LenExpression(Ast.VariableExpression(scope, entriesVar)), Ast.NumberExpression(1), Ast.Block({
                Ast.AssignmentStatement({
                    Ast.AssignmentIndexing(Ast.VariableExpression(self.scope, self.upvaluesReferenceCountsTable), Ast.IndexExpression(Ast.VariableExpression(scope, entriesVar), Ast.VariableExpression(forScope, forArg)))
                }, {
                    Ast.AddExpression(unpack(util.shuffle{
                        Ast.IndexExpression(Ast.VariableExpression(self.scope, self.upvaluesReferenceCountsTable), Ast.IndexExpression(Ast.VariableExpression(scope, entriesVar), Ast.VariableExpression(forScope, forArg))),
                        Ast.NumberExpression(1),
                    }))
                })
            }, forScope), scope);
            Ast.IfStatement(Ast.VariableExpression(self.scope, self.newproxyVar), Ast.Block({
                Ast.LocalVariableDeclaration(ifScope, {proxyVar}, {
                    Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.newproxyVar), {
                        Ast.BooleanExpression(true)
                    });
                });
                Ast.LocalVariableDeclaration(ifScope, {metatableVar}, {
                    Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.getmetatableVar), {
                        Ast.VariableExpression(ifScope, proxyVar);
                    });
                });
                Ast.AssignmentStatement({
                    Ast.AssignmentIndexing(Ast.VariableExpression(ifScope, metatableVar), Ast.StringExpression("__index")),
                    Ast.AssignmentIndexing(Ast.VariableExpression(ifScope, metatableVar), Ast.StringExpression("__gc")),
                    Ast.AssignmentIndexing(Ast.VariableExpression(ifScope, metatableVar), Ast.StringExpression("__len")),
                }, {
                    Ast.VariableExpression(scope, entriesVar),
                    Ast.VariableExpression(self.scope, self.upvaluesGcFunctionVar),
                    Ast.FunctionLiteralExpression({}, Ast.Block({
                        Ast.ReturnStatement({Ast.NumberExpression(self.upvalsProxyLenReturn)})
                    }, Scope:new(ifScope)));
                });
                Ast.ReturnStatement({
                    Ast.VariableExpression(ifScope, proxyVar)
                })
            }, ifScope), {}, Ast.Block({
                Ast.ReturnStatement({Ast.FunctionCallExpression(Ast.VariableExpression(self.scope, self.setmetatableVar), {
                    Ast.TableConstructorExpression({}),
                    Ast.TableConstructorExpression({
                        Ast.KeyedTableEntry(Ast.StringExpression("__gc"), Ast.VariableExpression(self.scope, self.upvaluesGcFunctionVar)),
                        Ast.KeyedTableEntry(Ast.StringExpression("__index"), Ast.VariableExpression(scope, entriesVar)),
                        Ast.KeyedTableEntry(Ast.StringExpression("__len"), Ast.FunctionLiteralExpression({}, Ast.Block({
                            Ast.ReturnStatement({Ast.NumberExpression(self.upvalsProxyLenReturn)})
                        }, Scope:new(ifScope)))),
                    })
                })})
            }, elseScope));
        }, scope));
    end

    function Compiler:createAllocUpvalFunction()
        local scope = Scope:new(self.scope);
        scope:addReferenceToHigherScope(self.scope, self.currentUpvalId, 4);
        scope:addReferenceToHigherScope(self.scope, self.upvaluesReferenceCountsTable, 1);

        return Ast.FunctionLiteralExpression({}, Ast.Block({
            Ast.AssignmentStatement({
                    Ast.AssignmentVariable(self.scope, self.currentUpvalId),
                },{
                    Ast.AddExpression(unpack(util.shuffle({
                        Ast.VariableExpression(self.scope, self.currentUpvalId),
                        Ast.NumberExpression(1),
                    }))),
                }
            ),
            Ast.AssignmentStatement({
                Ast.AssignmentIndexing(Ast.VariableExpression(self.scope, self.upvaluesReferenceCountsTable), Ast.VariableExpression(self.scope, self.currentUpvalId)),
            }, {
                Ast.NumberExpression(1),
            }),
            Ast.ReturnStatement({
                Ast.VariableExpression(self.scope, self.currentUpvalId),
            })
        }, scope));
    end
end

`,"prometheus.enums":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- enums.lua
--
-- This Script provides some enums used by the Obfuscator.

local Enums = {};

local chararray = require("prometheus.util").chararray;

Enums.LuaVersion = {
	LuaU = "LuaU" ,
	Lua51 = "Lua51",
}

Enums.Conventions = {
	[Enums.LuaVersion.Lua51] = {
		Keywords = {
			"and", "break", "do", "else", "elseif",
			"end", "false", "for", "function", "if",
			"in", "local", "nil", "not", "or",
			"repeat", "return", "then", "true", "until", "while"
		},

		SymbolChars = chararray("+-*/%^#=~<>(){}[];:,."),
		MaxSymbolLength = 3,
		Symbols = {
			"+", "-", "*", "/", "%", "^", "#",
			"==", "~=", "<=", ">=", "<", ">", "=",
			"(", ")", "{", "}", "[", "]",
			";", ":", ",", ".", "..", "...",
		},

		IdentChars = chararray("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_0123456789"),
		NumberChars = chararray("0123456789"),
		HexNumberChars = chararray("0123456789abcdefABCDEF"),
		BinaryNumberChars = {"0", "1"},
		DecimalExponent = {"e", "E"},
		HexadecimalNums = {"x", "X"},
		BinaryNums = {"b", "B"},
		DecimalSeperators = false,

		EscapeSequences = {
			["a"] = "\\a";
			["b"] = "\\b";
			["f"] = "\\f";
			["n"] = "\\n";
			["r"] = "\\r";
			["t"] = "\\t";
			["v"] = "\\v";
			["\\\\"] = "\\\\";
			["\\""] = "\\"";
			["\\'"] = "\\'";
		},
		NumericalEscapes = true,
		EscapeZIgnoreNextWhitespace = true,
		HexEscapes = true,
		UnicodeEscapes = true,
	},
	[Enums.LuaVersion.LuaU] = {
		Keywords = {
			"and", "break", "do", "else", "elseif", "continue",
			"end", "false", "for", "function", "if",
			"in", "local", "nil", "not", "or",
			"repeat", "return", "then", "true", "until", "while"
		},

		SymbolChars = chararray("+-*/%^#=~<>(){}[];:,."),
		MaxSymbolLength = 3,
		Symbols = {
			"+", "-", "*", "/", "%", "^", "#",
			"==", "~=", "<=", ">=", "<", ">", "=",
			"+=", "-=", "/=", "%=", "^=", "..=", "*=",
			"(", ")", "{", "}", "[", "]",
			";", ":", ",", ".", "..", "...",
			"::", "->", "?", "|", "&",
		},

		IdentChars = chararray("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_0123456789"),
		NumberChars = chararray("0123456789"),
		HexNumberChars = chararray("0123456789abcdefABCDEF"),
		BinaryNumberChars = {"0", "1"},
		DecimalExponent = {"e", "E"},
		HexadecimalNums = {"x", "X"},
		BinaryNums = {"b", "B"},
		DecimalSeperators = {"_"},

		EscapeSequences = {
			["a"] = "\\a";
			["b"] = "\\b";
			["f"] = "\\f";
			["n"] = "\\n";
			["r"] = "\\r";
			["t"] = "\\t";
			["v"] = "\\v";
			["\\\\"] = "\\\\";
			["\\""] = "\\"";
			["\\'"] = "\\'";
		},
		NumericalEscapes = true,
		EscapeZIgnoreNextWhitespace = true,
		HexEscapes = true,
		UnicodeEscapes = true,
	},
}

return Enums;
`,"prometheus.namegenerators.Il":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- namegenerators/il.lua
--
-- This Script provides a function for generation of weird names consisting of I, l and 1

local MIN_CHARACTERS = 5;
local MAX_INITIAL_CHARACTERS = 10;


local util = require("prometheus.util");
local chararray = util.chararray;

local offset = 0;
local VarDigits = chararray("Il1");
local VarStartDigits = chararray("Il");

local function generateName(id, _)
	local name = ''
	id = id + offset;
	local d = id % #VarStartDigits
	id = (id - d) / #VarStartDigits
	name = name..VarStartDigits[d+1]
	while id > 0 do
		local e = id % #VarDigits
		id = (id - e) / #VarDigits
		name = name..VarDigits[e+1]
	end
	return name
end

local function prepare(_)
	util.shuffle(VarDigits);
	util.shuffle(VarStartDigits);
	offset = math.random(3 ^ MIN_CHARACTERS, 3 ^ MAX_INITIAL_CHARACTERS);
end

return {
	generateName = generateName,
	prepare = prepare
};
`,"prometheus.namegenerators.confuse":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- namegenerators/confuse.lua
--
-- This Script provides a function for generation of confusing variable names

local util = require("prometheus.util");

local varNames = {
    "index",
    "iterator",
    "length",
    "size",
    "key",
    "value",
    "data",
    "count",
    "increment",
    "include",
    "string",
    "number",
    "type",
    "void",
    "int",
    "float",
    "bool",
    "char",
    "double",
    "long",
    "short",
    "unsigned",
    "signed",
    "program",
    "factory",
    "Factory",
    "new",
    "delete",
    "table",
    "array",
    "object",
    "class",
    "arr",
    "obj",
    "cls",
    "dir",
    "directory",
    "isWindows",
    "isLinux",
    "game",
    "roblox",
    "gmod",
    "gsub",
    "gmatch",
    "gfind",
    "onload",
    "load",
    "loadstring",
    "loadfile",
    "dofile",
    "require",
    "parse",
    "byte",
    "code",
    "bytecode",
    "idx",
    "const",
    "loader",
    "loaders",
    "module",
    "export",
    "exports",
    "import",
    "imports",
    "package",
    "packages",
    "_G",
    "math",
    "os",
    "io",
    "write",
    "print",
    "read",
    "readline",
    "readlines",
    "close",
    "flush",
    "open",
    "popen",
    "tmpfile",
    "tmpname",
    "rename",
    "remove",
    "seek",
    "setvbuf",
    "lines",
    "call",
    "apply",
    "raise",
    "pcall",
    "xpcall",
    "coroutine",
    "create",
    "resume",
    "status",
    "wrap",
    "yield",
    "debug",
    "traceback",
    "getinfo",
    "getlocal",
    "setlocal",
    "getupvalue",
    "setupvalue",
    "getuservalue",
    "setuservalue",
    "upvalueid",
    "upvaluejoin",
    "sethook",
    "gethook",
    "hookfunction",
    "hooks",
    "error",
    "setmetatable",
    "getmetatable",
    "rand",
    "randomseed",
    "next",
    "ipairs",
    "hasnext",
    "loadlib",
    "searchpath",
    "oldpath",
    "newpath",
    "path",
    "rawequal",
    "rawset",
    "rawget",
    "rawnew",
    "rawlen",
    "select",
    "tonumber",
    "tostring",
    "assert",
    "collectgarbage",
    "a", "b", "c", "i", "j", "m",
}

local function generateName(id, _)
    local name = {};
    local d = id % #varNames
	id = (id - d) / #varNames
	table.insert(name, varNames[d + 1]);
	while id > 0 do
		local e = id % #varNames
		id = (id - e) / #varNames
		table.insert(name, varNames[e + 1]);
	end
	return table.concat(name, "_");
end

local function prepare(_)
    util.shuffle(varNames);
end

return {
	generateName = generateName,
	prepare = prepare
};
`,"prometheus.namegenerators.hex_shuffled":`-- This Script is Part of the Prometheus Obfuscator by levno-710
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
`,"prometheus.namegenerators.mangled":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- namegenerators/mangled.lua
--
-- This Script provides a function for generation of mangled names


local util = require("prometheus.util");
local chararray = util.chararray;

local VarDigits = chararray("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_");
local VarStartDigits = chararray("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ");

return function(id, _)
	local name = ''
	local d = id % #VarStartDigits
	id = (id - d) / #VarStartDigits
	name = name..VarStartDigits[d+1]
	while id > 0 do
		local e = id % #VarDigits
		id = (id - e) / #VarDigits
		name = name..VarDigits[e+1]
	end
	return name
end`,"prometheus.namegenerators.mangled_shuffled":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- namegenerators/mangled_shuffled.lua
--
-- This Script provides a function for generation of mangled names with shuffled character order


local util = require("prometheus.util");
local chararray = util.chararray;

local VarDigits = chararray("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_");
local VarStartDigits = chararray("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ");

local function generateName(id, _)
	local name = ''
	local d = id % #VarStartDigits
	id = (id - d) / #VarStartDigits
	name = name..VarStartDigits[d+1]
	while id > 0 do
		local e = id % #VarDigits
		id = (id - e) / #VarDigits
		name = name..VarDigits[e+1]
	end
	return name
end

local function prepare(_)
	util.shuffle(VarDigits);
	util.shuffle(VarStartDigits);
end

return {
	generateName = generateName,
	prepare = prepare
};`,"prometheus.namegenerators.number":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- namegenerators/number.lua
--
-- This Script provides a function for generation of simple up counting names but with hex numbers

local PREFIX = "_";

return function(id, _)
	return PREFIX .. tostring(id);
end
`,"prometheus.namegenerators":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- namegenerators.lua
--
-- This Script provides a collection of name generators for Prometheus.

return {
	Mangled = require("prometheus.namegenerators.mangled");
	MangledShuffled = require("prometheus.namegenerators.mangled_shuffled");
	Il = require("prometheus.namegenerators.Il");
	Number = require("prometheus.namegenerators.number");
	Confuse = require("prometheus.namegenerators.confuse");
	HexShuffled = require("prometheus.namegenerators.hex_shuffled");
}`,"prometheus.parser":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- parser.lua
-- Overview:
-- This Script provides a class for parsing of lua code.
-- This Parser is Capable of parsing LuaU and Lua5.1
--
-- Note that when parsing LuaU "continue" is treated as a Keyword, so no variable may be named "continue" even though this would be valid in LuaU
--
-- Settings Object:
-- luaVersion : The LuaVersion of the Script - Currently Supported : Lua51 and LuaU
--

local Tokenizer = require("prometheus.tokenizer");
local Enums = require("prometheus.enums");
local util = require("prometheus.util");
local Ast = require("prometheus.ast");
local Scope = require("prometheus.scope");
local logger = require("logger");

local AstKind = Ast.AstKind;

local LuaVersion = Enums.LuaVersion;
local lookupify = util.lookupify;

local TokenKind = Tokenizer.TokenKind;

local Parser = {};

local ASSIGNMENT_NO_WARN_LOOKUP = lookupify{
	AstKind.NilExpression,
	AstKind.FunctionCallExpression,
	AstKind.PassSelfFunctionCallExpression,
	AstKind.VarargExpression
};

local CALLABLE_PREFIX_EXPRESSION_LOOKUP = lookupify{
	AstKind.VariableExpression,
	AstKind.IndexExpression,
	AstKind.FunctionCallExpression,
	AstKind.PassSelfFunctionCallExpression
};

local function generateError(self, message)
	local token;
	if(self.index > self.length) then
		token = self.tokens[self.length];
	elseif(self.index < 1) then
		return "Parsing Error at Position 0:0, " .. message;
	else
		token = self.tokens[self.index];
	end

	return "Parsing Error at Position " .. tostring(token.line) .. ":" .. tostring(token.linePos) .. ", " .. message;
end

local function generateWarning(token, message)
	return "Warning at Position " .. tostring(token.line) .. ":" .. tostring(token.linePos) .. ", " .. message;
end

function Parser:new(settings)
	local luaVersion = (settings and (settings.luaVersion or settings.LuaVersion)) or LuaVersion.LuaU;
	local parser = {
		luaVersion = luaVersion,
		tokenizer = Tokenizer:new({
			luaVersion = luaVersion
		}),
		tokens = {};
		length = 0;
		index = 0;
	};

	setmetatable(parser, self);
	self.__index = self;

	return parser;
end

-- Function to peek the n'th token
local function peek(self, n)
	n = n or 0;
	local i = self.index + n + 1;
	if i > self.length then
		return Tokenizer.EOF_TOKEN;
	end
	return self.tokens[i];
end

-- Function to get the next Token
local function get(self)
	local i = self.index + 1;
	if i > self.length then
		error(generateError(self, "Unexpected end of Input"));
	end
	self.index = self.index + 1;
	local tk = self.tokens[i];

	return tk;
end

local function is(self, kind, sourceOrN, n)
	local token = peek(self, n);

	local source = nil;
	if(type(sourceOrN) == "string") then
		source = sourceOrN;
	else
		n = sourceOrN;
	end
	n = n or 0;

	if(token.kind == kind) then
		if(source == nil or token.source == source) then
			return true;
		end
	end

	return false;
end

local function consume(self, kind, source)
	if(is(self, kind, source)) then
		self.index = self.index + 1;
		return true;
	end
	return false;
end

local function expect(self, kind, source)
	if(is(self, kind, source, 0)) then
		return get(self);
	end

	local token = peek(self);
	if self.disableLog then error() end
	if(source) then
		logger:error(generateError(self, string.format("unexpected token <%s> \\"%s\\", expected <%s> \\"%s\\"", token.kind, token.source, kind, source)));
	else
		logger:error(generateError(self, string.format("unexpected token <%s> \\"%s\\", expected <%s>", token.kind, token.source, kind)));
	end
end

-- Parse the given code to an Abstract Syntax Tree
function Parser:parse(code)
	self.tokenizer:append(code);
	self.tokens = self.tokenizer:scanAll();
	self.length = #self.tokens;

	-- Create Global Variable Scope
	local globalScope = Scope:newGlobal();

	local ast = Ast.TopNode(self:block(globalScope, false), globalScope);
	-- File Must be Over when Top Node is Fully Parsed
	expect(self, TokenKind.Eof);

	logger:debug("Cleaning up Parser for next Use ...")
	-- Clean Up
	self.tokenizer:reset();
	self.tokens = {};
	self.index = 0;
	self.length = 0;

	logger:debug("Cleanup Done")

	return ast;
end

-- Parse a Code Block
function Parser:block(parentScope, currentLoop, scope)
	scope = scope or Scope:new(parentScope);
	local statements = {};

	repeat
		local statement, isTerminatingStatement = self:statement(scope, currentLoop);
		table.insert(statements, statement);
	until isTerminatingStatement or not statement

	-- Consume Eventual Semicolon after terminating return, break or continue
	consume(self, TokenKind.Symbol, ";");

	return Ast.Block(statements, scope);
end

function Parser:statement(scope, currentLoop)
	-- Skip all semicolons before next real statement
	-- NOP statements are therefore ignored
	while(consume(self, TokenKind.Symbol, ";")) do

	end

	-- Break Statement - only valid inside of Loops
	if(consume(self, TokenKind.Keyword, "break")) then
		if(not currentLoop) then
			if self.disableLog then error() end;
			logger:error(generateError(self, "the break Statement is only valid inside of loops"));
		end
		-- Return true as Second value because break must be the last Statement in a block
		return Ast.BreakStatement(currentLoop, scope), true;
	end

	-- Continue Statement - only valid inside of Loops - only valid in LuaU
	if(self.luaVersion == LuaVersion.LuaU and consume(self, TokenKind.Keyword, "continue")) then
		if(not currentLoop) then
			if self.disableLog then error() end;
			logger:error(generateError(self, "the continue Statement is only valid inside of loops"));
		end
		-- Return true as Second value because continue must be the last Statement in a block
		return Ast.ContinueStatement(currentLoop, scope), true;
	end

	-- do ... end Statement
	if(consume(self, TokenKind.Keyword, "do")) then
		local body = self:block(scope, currentLoop);
		expect(self, TokenKind.Keyword, "end");
		return Ast.DoStatement(body);
	end

	-- While Statement
	if(consume(self, TokenKind.Keyword, "while")) then
		local condition = self:expression(scope);
		expect(self, TokenKind.Keyword, "do");
		local stat = Ast.WhileStatement(nil, condition, scope);
		stat.body = self:block(scope, stat);
		expect(self, TokenKind.Keyword, "end");
		return stat;
	end

	-- Repeat Statement
	if(consume(self, TokenKind.Keyword, "repeat")) then
		local repeatScope = Scope:new(scope);
		local stat = Ast.RepeatStatement(nil, nil, scope);
		stat.body = self:block(nil, stat, repeatScope);
		expect(self, TokenKind.Keyword, "until");
		stat.condition = self:expression(repeatScope);
		return stat;
	end

	-- Return Statement
	if(consume(self, TokenKind.Keyword, "return")) then
		local args = {};
		if(not is(self, TokenKind.Keyword, "end") and not is(self, TokenKind.Keyword, "elseif") and not is(self, TokenKind.Keyword, "else") and not is(self, TokenKind.Symbol, ";") and not is(self, TokenKind.Eof)) then
			args = self:exprList(scope);
		end
		-- Return true as Second value because return must be the last Statement in a block
		return Ast.ReturnStatement(args), true;
	end

	-- If Statement
	if(consume(self, TokenKind.Keyword, "if")) then
		local condition = self:expression(scope);
		expect(self, TokenKind.Keyword, "then");
		local body = self:block(scope, currentLoop);

		local elseifs = {};
		-- Elseifs
		while(consume(self, TokenKind.Keyword, "elseif")) do
			local condition = self:expression(scope);
			expect(self, TokenKind.Keyword, "then");
			local body = self:block(scope, currentLoop);

			table.insert(elseifs, {
				condition = condition,
				body = body,
			});
		end

		local elsebody = nil;
		-- Else
		if(consume(self, TokenKind.Keyword, "else")) then
			elsebody = self:block(scope, currentLoop);
		end

		expect(self, TokenKind.Keyword, "end");

		return Ast.IfStatement(condition, body, elseifs, elsebody);
	end

	-- Function Declaration
	if(consume(self, TokenKind.Keyword, "function")) then
		-- TODO: Parse Function Declaration Name
		local obj = self:funcName(scope);
		local baseScope = obj.scope;
		local baseId = obj.id;
		local indices = obj.indices;

		local funcScope = Scope:new(scope);

		expect(self, TokenKind.Symbol, "(");
		local args = self:functionArgList(funcScope);
		expect(self, TokenKind.Symbol, ")");

		if(obj.passSelf) then
			local id = funcScope:addVariable("self", obj.token);
			table.insert(args, 1, Ast.VariableExpression(funcScope, id));
		end

		local body = self:block(nil, false, funcScope);
		expect(self, TokenKind.Keyword, "end");

		return Ast.FunctionDeclaration(baseScope, baseId, indices, args, body);
	end

	-- Local Function or Variable Declaration
	if(consume(self, TokenKind.Keyword, "local")) then
		-- Local Function Declaration
		if(consume(self, TokenKind.Keyword, "function")) then
			local ident = expect(self, TokenKind.Ident);
			local name = ident.value;

			local id = scope:addVariable(name, ident);
			local funcScope = Scope:new(scope);

			expect(self, TokenKind.Symbol, "(");
			local args = self:functionArgList(funcScope);
			expect(self, TokenKind.Symbol, ")");

			local body = self:block(nil, false, funcScope);
			expect(self, TokenKind.Keyword, "end");

			return Ast.LocalFunctionDeclaration(scope, id, args, body);
		end

		-- Local Variable Declaration
		local ids = self:nameList(scope);
		local expressions = {};
		if(consume(self, TokenKind.Symbol, "=")) then
			expressions = self:exprList(scope);
		end

		-- Variables can only be reffered to in the next statement, so the id's are enabled after the expressions have been parsed
		self:enableNameList(scope, ids);

		if(#expressions > #ids) then
			logger:warn(generateWarning(peek(self, -1), string.format("assigning %d values to %d variable" .. ((#ids > 1 and "s") or ""), #expressions, #ids)));
		elseif(#ids > #expressions and #expressions > 0 and not ASSIGNMENT_NO_WARN_LOOKUP[expressions[#expressions].kind]) then
			logger:warn(generateWarning(peek(self, -1), string.format("assigning %d value" .. ((#expressions > 1 and "s") or "") ..
				" to %d variables initializes extra variables with nil, add a nil value to silence", #expressions, #ids)));
		end
		return Ast.LocalVariableDeclaration(scope, ids, expressions);
	end

	-- For Statement
	if(consume(self, TokenKind.Keyword, "for")) then
		-- Normal for Statement
		if(is(self, TokenKind.Symbol, "=", 1)) then
			local forScope = Scope:new(scope);

			local ident = expect(self, TokenKind.Ident);
			local varId = forScope:addDisabledVariable(ident.value, ident);

			expect(self, TokenKind.Symbol, "=");
			local initialValue = self:expression(scope);

			expect(self, TokenKind.Symbol, ",");
			local finalValue = self:expression(scope);
			local incrementBy = Ast.NumberExpression(1);
			if(consume(self, TokenKind.Symbol, ",")) then
				incrementBy = self:expression(scope);
			end

			local stat = Ast.ForStatement(forScope, varId, initialValue, finalValue, incrementBy, nil, scope);
			forScope:enableVariable(varId);
			expect(self, TokenKind.Keyword, "do");
			stat.body = self:block(nil, stat, forScope);
			expect(self, TokenKind.Keyword, "end");
			return stat;
		end

		-- For ... in ... statement
		local forScope = Scope:new(scope);

		local ids = self:nameList(forScope);
		expect(self, TokenKind.Keyword, "in");
		local expressions = self:exprList(scope);
		-- Enable Ids after Expression Parsing so that code like this works:
		--	local z = {10,20}
		--	for y,z in ipairs(z) do
		--		print(y, z);
		-- 	end
		self:enableNameList(forScope, ids);
		expect(self, TokenKind.Keyword, "do");
		local stat = Ast.ForInStatement(forScope, ids, expressions, nil, scope);
		stat.body = self:block(nil, stat, forScope);
		expect(self, TokenKind.Keyword, "end");

		return stat;
	end

	local expr = self:primaryExpression(scope);
	-- Variable Assignment or Function Call
	if expr then
		-- Function Call Statement
		if(expr.kind == AstKind.FunctionCallExpression) then
			return Ast.FunctionCallStatement(expr.base, expr.args);
		end

		-- Function Call Statement passing self
		if(expr.kind == AstKind.PassSelfFunctionCallExpression) then
			return Ast.PassSelfFunctionCallStatement(expr.base, expr.passSelfFunctionName, expr.args);
		end

		-- Variable Assignment
		if(expr.kind == AstKind.IndexExpression or expr.kind == AstKind.VariableExpression) then
			if(expr.kind == AstKind.IndexExpression) then
				expr.kind = AstKind.AssignmentIndexing
			end
			if(expr.kind == AstKind.VariableExpression) then
				expr.kind = AstKind.AssignmentVariable
			end

			if(self.luaVersion == LuaVersion.LuaU) then
				-- LuaU Compound Assignment
				if(consume(self, TokenKind.Symbol, "+=")) then
					local rhs = self:expression(scope);
					return Ast.CompoundAddStatement(expr, rhs);
				end

				if(consume(self, TokenKind.Symbol, "-=")) then
					local rhs = self:expression(scope);
					return Ast.CompoundSubStatement(expr, rhs);
				end

				if(consume(self, TokenKind.Symbol, "*=")) then
					local rhs = self:expression(scope);
					return Ast.CompoundMulStatement(expr, rhs);
				end

				if(consume(self, TokenKind.Symbol, "/=")) then
					local rhs = self:expression(scope);
					return Ast.CompoundDivStatement(expr, rhs);
				end

				if(consume(self, TokenKind.Symbol, "%=")) then
					local rhs = self:expression(scope);
					return Ast.CompoundModStatement(expr, rhs);
				end

				if(consume(self, TokenKind.Symbol, "^=")) then
					local rhs = self:expression(scope);
					return Ast.CompoundPowStatement(expr, rhs);
				end

				if(consume(self, TokenKind.Symbol, "..=")) then
					local rhs = self:expression(scope);
					return Ast.CompoundConcatStatement(expr, rhs);
				end
			end

			local lhs = {
				expr
			}

			while consume(self, TokenKind.Symbol, ",") do
				expr = self:primaryExpression(scope);

				if(not expr) then
					if self.disableLog then error() end;
					logger:error(generateError(self, string.format("expected a valid assignment statement lhs part but got nil")));
				end

				if(expr.kind == AstKind.IndexExpression or expr.kind == AstKind.VariableExpression) then
					if(expr.kind == AstKind.IndexExpression) then
						expr.kind = AstKind.AssignmentIndexing
					end
					if(expr.kind == AstKind.VariableExpression) then
						expr.kind = AstKind.AssignmentVariable
					end
					table.insert(lhs, expr);
				else
					if self.disableLog then error() end;
					logger:error(generateError(self, string.format("expected a valid assignment statement lhs part but got <%s>", expr.kind)));
				end
			end

			expect(self, TokenKind.Symbol, "=");

			local rhs = self:exprList(scope);

			return Ast.AssignmentStatement(lhs, rhs);
		end

		if self.disableLog then error() end;
		logger:error(generateError(self, "expressions are not valid statements!"));
	end

	return nil;
end

function Parser:primaryExpression(scope)
	local i = self.index;
	local s = self;
	self.disableLog = true;
	local status, val = pcall(self.expressionFunctionCall, self, scope);
	self.disableLog = false;
	if(status) then
		return val;
	else
		self.index = i;
		return nil;
	end
end

-- List of expressions Seperated by a comma
function Parser:exprList(scope)
	local expressions = {
		self:expression(scope)
	};
	while(consume(self, TokenKind.Symbol, ",")) do
		table.insert(expressions, self:expression(scope));
	end
	return expressions;
end

-- list of local variable names
function Parser:nameList(scope)
	local ids = {};

	local ident = expect(self, TokenKind.Ident);
	local id = scope:addDisabledVariable(ident.value, ident);
	table.insert(ids, id);

	while(consume(self, TokenKind.Symbol, ",")) do
		ident = expect(self, TokenKind.Ident);
		id = scope:addDisabledVariable(ident.value, ident);
		table.insert(ids, id);
	end

	return ids;
end

function Parser:enableNameList(scope, list)
	for i, id in ipairs(list) do
		scope:enableVariable(id);
	end
end


-- function name
function Parser:funcName(scope)
	local ident = expect(self, TokenKind.Ident);
	local baseName = ident.value;

	local baseScope, baseId = scope:resolve(baseName);

	local indices = {};
	local passSelf = false;
	while(consume(self, TokenKind.Symbol, ".")) do
		table.insert(indices, expect(self, TokenKind.Ident).value);
	end

	if(consume(self, TokenKind.Symbol, ":")) then
		table.insert(indices, expect(self, TokenKind.Ident).value);
		passSelf = true;
	end

	return {
		scope = baseScope,
		id = baseId,
		indices = indices,
		passSelf = passSelf,
		token = ident,
	};
end

-- Expression
function Parser:expression(scope)
	return self:expressionOr(scope);
end

function Parser:expressionOr(scope)
	local lhs = self:expressionAnd(scope);

	if(consume(self, TokenKind.Keyword, "or")) then
		local rhs = self:expressionOr(scope);
		return Ast.OrExpression(lhs, rhs, true);
	end

	return lhs;
end

function Parser:expressionAnd(scope)
	local lhs = self:expressionComparision(scope);

	if(consume(self, TokenKind.Keyword, "and")) then
		local rhs = self:expressionAnd(scope);
		return Ast.AndExpression(lhs, rhs, true);
	end

	return lhs;
end

function Parser:expressionComparision(scope)
	local curr = self:expressionStrCat(scope);
	repeat
		local found = false;
		if(consume(self, TokenKind.Symbol, "<")) then
			local rhs = self:expressionStrCat(scope);
			curr = Ast.LessThanExpression(curr, rhs, true);
			found = true;
		end

		if(consume(self, TokenKind.Symbol, ">")) then
			local rhs = self:expressionStrCat(scope);
			curr = Ast.GreaterThanExpression(curr, rhs, true);
			found = true;
		end

		if(consume(self, TokenKind.Symbol, "<=")) then
			local rhs = self:expressionStrCat(scope);
			curr = Ast.LessThanOrEqualsExpression(curr, rhs, true);
			found = true;
		end

		if(consume(self, TokenKind.Symbol, ">=")) then
			local rhs = self:expressionStrCat(scope);
			curr = Ast.GreaterThanOrEqualsExpression(curr, rhs, true);
			found = true;
		end

		if(consume(self, TokenKind.Symbol, "~=")) then
			local rhs = self:expressionStrCat(scope);
			curr = Ast.NotEqualsExpression(curr, rhs, true);
			found = true;
		end

		if(consume(self, TokenKind.Symbol, "==")) then
			local rhs = self:expressionStrCat(scope);
			curr = Ast.EqualsExpression(curr, rhs, true);
			found = true;
		end
	until not found;

	return curr;
end

function Parser:expressionStrCat(scope)
	local lhs = self:expressionAddSub(scope);

	if(consume(self, TokenKind.Symbol, "..")) then
		local rhs = self:expressionStrCat(scope);
		return Ast.StrCatExpression(lhs, rhs, true);
	end

	return lhs;
end

function Parser:expressionAddSub(scope)
	local curr = self:expressionMulDivMod(scope);

	repeat
		local found = false;
		if(consume(self, TokenKind.Symbol, "+")) then
			local rhs = self:expressionMulDivMod(scope);
			curr = Ast.AddExpression(curr, rhs, true);
			found = true;
		end

		if(consume(self, TokenKind.Symbol, "-")) then
			local rhs = self:expressionMulDivMod(scope);
			curr = Ast.SubExpression(curr, rhs, true);
			found = true;
		end
	until not found;


	return curr;
end

function Parser:expressionMulDivMod(scope)
	local curr = self:expressionUnary(scope);

	repeat
		local found = false;
		if(consume(self, TokenKind.Symbol, "*")) then
			local rhs = self:expressionUnary(scope);
			curr = Ast.MulExpression(curr, rhs, true);
			found = true;
		end

		if(consume(self, TokenKind.Symbol, "/")) then
			local rhs = self:expressionUnary(scope);
			curr = Ast.DivExpression(curr, rhs, true);
			found = true;
		end

		if(consume(self, TokenKind.Symbol, "%")) then
			local rhs = self:expressionUnary(scope);
			curr = Ast.ModExpression(curr, rhs, true);
			found = true;
		end
	until not found;

	return curr;
end

function Parser:expressionUnary(scope)
	if(consume(self, TokenKind.Keyword, "not")) then
		local rhs = self:expressionUnary(scope);
		return Ast.NotExpression(rhs, true);
	end

	if(consume(self, TokenKind.Symbol, "#")) then
		local rhs = self:expressionUnary(scope);
		return Ast.LenExpression(rhs, true);
	end

	if(consume(self, TokenKind.Symbol, "-")) then
		local rhs = self:expressionUnary(scope);
		return Ast.NegateExpression(rhs, true);
	end

	return self:expressionPow(scope);
end

function Parser:expressionPow(scope)
	local lhs = self:tableOrFunctionLiteral(scope);

	if(consume(self, TokenKind.Symbol, "^")) then
		-- Allow unary operators on the rhs (e.g. 2 ^ #x, 2 ^ -x) while preserving right-associativity. ~ SpinnySpiwal
		local rhs = self:expressionUnary(scope);
		return Ast.PowExpression(lhs, rhs, true);
	end

	return lhs;
end

-- Table Literals and Function Literals cannot directly be called or indexed
function Parser:tableOrFunctionLiteral(scope)

	if(is(self, TokenKind.Symbol, "{")) then
		return self:tableConstructor(scope);
	end

	if(is(self, TokenKind.Keyword, "function")) then
		return self:expressionFunctionLiteral(scope);
	end

	return self:expressionFunctionCall(scope);
end

function Parser:expressionFunctionLiteral(parentScope)
	local scope = Scope:new(parentScope);

	expect(self, TokenKind.Keyword, "function");

	expect(self, TokenKind.Symbol, "(");
	local args = self:functionArgList(scope);
	expect(self, TokenKind.Symbol, ")");

	local body = self:block(nil, false, scope);
	expect(self, TokenKind.Keyword, "end");

	return Ast.FunctionLiteralExpression(args, body);
end

function Parser:functionArgList(scope)
	local args = {};
	if(consume(self, TokenKind.Symbol, "...")) then
		table.insert(args, Ast.VarargExpression());
		return args;
	end

	if(is(self, TokenKind.Ident)) then
		local ident = get(self);
		local name = ident.value;

		local id = scope:addVariable(name, ident);
		table.insert(args, Ast.VariableExpression(scope, id));

		while(consume(self, TokenKind.Symbol, ",")) do
			if(consume(self, TokenKind.Symbol, "...")) then
				table.insert(args, Ast.VarargExpression());
				return args;
			end

			ident = get(self);
			name = ident.value;

			id = scope:addVariable(name, ident);
			table.insert(args, Ast.VariableExpression(scope, id));
		end
	end

	return args;
end

function Parser:expressionFunctionCall(scope, base)
	base = base or self:expressionIndex(scope);

	if(not (base and (CALLABLE_PREFIX_EXPRESSION_LOOKUP[base.kind] or base.isParenthesizedExpression))) then
		return base;
	end

	-- Normal Function Call
	local args = {};
	if(is(self, TokenKind.String)) then
		args = {
			Ast.StringExpression(get(self).value),
		};
	elseif(is(self, TokenKind.Symbol, "{")) then
		args = {
			self:tableConstructor(scope),
		};
	elseif(consume(self, TokenKind.Symbol, "(")) then
		if(not is(self, TokenKind.Symbol, ")")) then
			args = self:exprList(scope);
		end
		expect(self, TokenKind.Symbol, ")");
	else
		return base;
	end

	local node = Ast.FunctionCallExpression(base, args);

	-- the result of a function call can be indexed
	if(is(self, TokenKind.Symbol, ".") or is(self, TokenKind.Symbol, "[") or is(self, TokenKind.Symbol, ":")) then
		return self:expressionIndex(scope, node);
	end

	-- The result of a function call can be a function that is again called
	if(is(self, TokenKind.Symbol, "(") or is(self, TokenKind.Symbol, "{") or is(self, TokenKind.String)) then
		return self:expressionFunctionCall(scope, node);
	end

	return node;
end

function Parser:expressionIndex(scope, base)
	base = base or self:expressionLiteral(scope);

	-- Parse Indexing Expressions
	while(consume(self, TokenKind.Symbol, "[")) do
		local expr = self:expression(scope);
		expect(self, TokenKind.Symbol, "]");
		base = Ast.IndexExpression(base, expr);
	end

	-- Parse Indexing Expressions
	while consume(self, TokenKind.Symbol, ".") do
		local ident = expect(self, TokenKind.Ident);
		base = Ast.IndexExpression(base, Ast.StringExpression(ident.value));

		while(consume(self, TokenKind.Symbol, "[")) do
			local expr = self:expression(scope);
			expect(self, TokenKind.Symbol, "]");
			base = Ast.IndexExpression(base, expr);
		end
	end

	-- Function Passing self
	if(consume(self, TokenKind.Symbol, ":")) then
		local passSelfFunctionName = expect(self, TokenKind.Ident).value;
		local args = {};
		if(is(self, TokenKind.String)) then
			args = {
				Ast.StringExpression(get(self).value),
			};
		elseif(is(self, TokenKind.Symbol, "{")) then
			args = {
				self:tableConstructor(scope),
			};
		else
			expect(self, TokenKind.Symbol, "(");
			if(not is(self, TokenKind.Symbol, ")")) then
				args = self:exprList(scope);
			end
			expect(self, TokenKind.Symbol, ")");
		end

		local node = Ast.PassSelfFunctionCallExpression(base, passSelfFunctionName, args);

		-- the result of a function call can be indexed
		if(is(self, TokenKind.Symbol, ".") or is(self, TokenKind.Symbol, "[") or is(self, TokenKind.Symbol, ":")) then
			return self:expressionIndex(scope, node);
		end

		-- The result of a function call can be a function that is again called
		if(is(self, TokenKind.Symbol, "(") or is(self, TokenKind.Symbol, "{") or is(self, TokenKind.String)) then
			return self:expressionFunctionCall(scope, node);
		end

		return node
	end

	-- The result of a function call can be a function that is again called
	if(is(self, TokenKind.Symbol, "(") or is(self, TokenKind.Symbol, "{") or is(self, TokenKind.String)) then
		return self:expressionFunctionCall(scope, base);
	end

	return base;
end

function Parser:expressionLiteral(scope)
	-- () expression
	if(consume(self, TokenKind.Symbol, "(")) then
		local expr = self:expression(scope);
		expect(self, TokenKind.Symbol, ")");
		if expr then
			expr.isParenthesizedExpression = true;
		end
		return expr;
	end

	-- String Literal
	if(is(self, TokenKind.String)) then
		return Ast.StringExpression(get(self).value);
	end

	-- Number Literal
	if(is(self, TokenKind.Number)) then
		return Ast.NumberExpression(get(self).value);
	end

	-- True Literal
	if(consume(self, TokenKind.Keyword, "true")) then
		return Ast.BooleanExpression(true);
	end

	-- False Literal
	if(consume(self, TokenKind.Keyword, "false")) then
		return Ast.BooleanExpression(false);
	end

	-- Nil Literal
	if(consume(self, TokenKind.Keyword, "nil")) then
		return Ast.NilExpression();
	end

	-- Vararg Literal
	if(consume(self, TokenKind.Symbol, "...")) then
		return Ast.VarargExpression();
	end

	-- Variable
	if(is(self, TokenKind.Ident)) then
		local ident = get(self);
		local name = ident.value;

		local scope, id = scope:resolve(name);
		return Ast.VariableExpression(scope, id);
	end

	-- IfElse
	if(LuaVersion.LuaU) then
		if(consume(self, TokenKind.Keyword, "if")) then
			local condition = self:expression(scope);
			expect(self, TokenKind.Keyword, "then");
			local true_value = self:expression(scope);

			local elseifs = {}
			while(consume(self, TokenKind.Keyword, "elseif")) do
				local elseif_condition = self:expression(scope);
				expect(self, TokenKind.Keyword, "then");
				local elseif_value = self:expression(scope);

				table.insert(elseifs, {
					condition = elseif_condition,
					value = elseif_value
				});
			end

			expect(self, TokenKind.Keyword, "else");
			local false_value = self:expression(scope);

			return Ast.IfElseExpression(condition, true_value, elseifs, false_value);
		end
	end

	if(self.disableLog) then error() end
	logger:error(generateError(self, "Unexpected Token \\"" .. peek(self).source .. "\\". Expected a Expression!"))
end

function Parser:tableConstructor(scope)
	-- TODO: Parse Table Literals
	local entries = {};

	expect(self, TokenKind.Symbol, "{");

	while (not consume(self, TokenKind.Symbol, "}")) do
		if(consume(self, TokenKind.Symbol, "[")) then
			local key = self:expression(scope);
			expect(self, TokenKind.Symbol, "]");
			expect(self, TokenKind.Symbol, "=");
			local value = self:expression(scope);
			table.insert(entries, Ast.KeyedTableEntry(key, value));
		elseif(is(self, TokenKind.Ident, 0) and is(self, TokenKind.Symbol, "=", 1)) then
			local key = Ast.StringExpression(get(self).value);
			expect(self, TokenKind.Symbol, "=");
			local value = self:expression(scope);
			table.insert(entries, Ast.KeyedTableEntry(key, value));
		else
			local value = self:expression(scope);
			table.insert(entries, Ast.TableEntry(value));
		end


		if (not consume(self, TokenKind.Symbol, ";") and not consume(self, TokenKind.Symbol, ",") and not is(self, TokenKind.Symbol, "}")) then
			if self.disableLog then error() end
			logger:error(generateError(self, "expected a \\";\\" or a \\",\\""));
		end
	end

	return Ast.TableConstructorExpression(entries);
end

return Parser
`,"prometheus.pipeline":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- pipeline.lua
--
-- This Script provides a configurable obfuscation pipeline that can obfuscate code using different modules
-- These modules can simply be added to the pipeline.

local Enums = require("prometheus.enums");
local util = require("prometheus.util");
local Parser = require("prometheus.parser");
local Unparser = require("prometheus.unparser");
local logger = require("logger");

local NameGenerators = require("prometheus.namegenerators");

local Steps = require("prometheus.steps");
local LuaVersion = Enums.LuaVersion;

-- On Windows, os.clock can be used. On other systems, os.time must be used for benchmarking.
local isWindows = package and package.config and type(package.config) == "string" and package.config:sub(1,1) == "\\\\";
local function gettime()
	if isWindows then
		return os.clock();
	else
		return os.time();
	end
end

local Pipeline = {
	NameGenerators = NameGenerators;
	Steps = Steps;
	DefaultSettings = {
		LuaVersion = LuaVersion.LuaU; -- The Lua Version to use for the Tokenizer, Parser and Unparser
		PrettyPrint = false; -- Note that Pretty Print is currently not producing Pretty results
		Seed = 0; -- The Seed. 0 or below uses the current time as a seed
		VarNamePrefix = ""; -- The Prefix that every variable will start with
	}
}


function Pipeline:new(settings)
	local luaVersion = settings.luaVersion or settings.LuaVersion or Pipeline.DefaultSettings.LuaVersion;
	local conventions = Enums.Conventions[luaVersion];
	if(not conventions) then
		logger:error("The Lua Version \\"" .. luaVersion
			.. "\\" is not recognized by the Tokenizer! Please use one of the following: \\"" .. table.concat(util.keys(Enums.Conventions), "\\",\\"") .. "\\"");
	end

	local prettyPrint = settings.PrettyPrint or Pipeline.DefaultSettings.PrettyPrint;
	local prefix = settings.VarNamePrefix or Pipeline.DefaultSettings.VarNamePrefix;
	local seed = settings.Seed or 0;
	local watermark = settings.Watermark;
	if watermark == nil or watermark == "" then
		-- A silent guard block is still emitted so edited payloads do not run;
		-- the guard is derived from the seed and contains no readable marker.
		watermark = string.format("%x", math.random(1, 2 ^ 16));
	end

	local pipeline = {
		LuaVersion = luaVersion;
		PrettyPrint = prettyPrint;
		VarNamePrefix = prefix;
		Seed = seed;
		Watermark = watermark;
		parser = Parser:new({
			LuaVersion = luaVersion;
		});
		unparser = Unparser:new({
			LuaVersion = luaVersion;
			PrettyPrint = prettyPrint;
			Highlight = settings.Highlight;
			Watermark = watermark;
			EscapeState = util.escapeState;
		});
		namegenerator = Pipeline.NameGenerators.MangledShuffled;
		conventions = conventions;
		steps = {};
	}

	setmetatable(pipeline, self);
	self.__index = self;

	return pipeline;
end

function Pipeline:fromConfig(config)
	config = config or {};
	local pipeline = Pipeline:new({
		LuaVersion = config.LuaVersion or LuaVersion.Lua51;
		PrettyPrint = config.PrettyPrint or false;
		VarNamePrefix = config.VarNamePrefix or "";
		Seed = config.Seed or 0;
		Watermark = config.Watermark,
	});

	pipeline:setNameGenerator(config.NameGenerator or "MangledShuffled")

	-- Add all Steps defined in Config
	local steps = config.Steps or {};
	for i, step in ipairs(steps) do
		if type(step.Name) ~= "string" then
			logger:error("Step.Name must be a String");
		end
		local constructor = pipeline.Steps[step.Name];
		if not constructor then
			logger:error(string.format("The Step \\"%s\\" was not found!", step.Name));
		end
		pipeline:addStep(constructor:new(step.Settings or {}));
	end

	return pipeline;
end

function Pipeline:addStep(step)
	table.insert(self.steps, step);
end

function Pipeline:resetSteps(_)
	self.steps = {};
end

function Pipeline:getSteps()
	return self.steps;
end

function Pipeline:setOption(name, _)
	assert(false, "TODO");
	if(Pipeline.DefaultSettings[name] ~= nil) then

	else
		logger:error(string.format("\\"%s\\" is not a valid setting"));
	end
end

function Pipeline:setLuaVersion(luaVersion)
	local conventions = Enums.Conventions[luaVersion];
	if(not conventions) then
		logger:error("The Lua Version \\"" .. luaVersion
			.. "\\" is not recognized by the Tokenizer! Please use one of the following: \\"" .. table.concat(util.keys(Enums.Conventions), "\\",\\"") .. "\\"");
	end

	self.parser = Parser:new({
		luaVersion = luaVersion;
	});
	self.unparser = Unparser:new({
		LuaVersion = luaVersion;
		PrettyPrint = self.PrettyPrint;
		Watermark = self.Watermark;
	});
	self.conventions = conventions;
end

function Pipeline:getLuaVersion()
	return self.luaVersion;
end

function Pipeline:setNameGenerator(nameGenerator)
	if(type(nameGenerator) == "string") then
		nameGenerator = Pipeline.NameGenerators[nameGenerator];
	end

	if(type(nameGenerator) == "function" or type(nameGenerator) == "table") then
		self.namegenerator = nameGenerator;
		return;
	else
		logger:error("The Argument to Pipeline:setNameGenerator must be a valid NameGenerator function or function name e.g: \\"mangled\\"")
	end
end

function Pipeline:apply(code, filename)
	local startTime = gettime();
	filename = filename or "Anonymous Script";
	logger:info(string.format("Applying Obfuscation Pipeline to %s ...", filename));

	-- Seed the Random Generator
	if(self.Seed > 0) then
		math.randomseed(self.Seed);
	else
		--> use secure random number generator
		local success, seed = pcall(function()
			local seedStr =  io.popen("openssl rand -hex 12"):read("*a"):gsub("\\n", "")..""
			local seedNum = 0;

			--> NOTE: tonumber caps at 1.844674407371e+19. So we use this instead.
			for i = 1, #seedStr do
				local char = seedStr:sub(i, i):lower()
				local digit = char:match("%d") and (char:byte() - 48) or (char:byte() - 87)
				seedNum = seedNum * 16 + digit
			end

			--> Random Number Generator in Lua 5.1 is limited to 9.007199254741e+15.
			if _VERSION == "Lua 5.1" and not jit then
				seedNum = seedNum % 9.007199254741e+15
			end

			return seedNum
		end)

		if success then
			math.randomseed(seed)
		else
			logger:warn("OpenSSL is unavailable. Falling back to unix time.");
			math.randomseed(os.time())
		end
	end

	--> Byte/quote escaping is per build: draw it from the same seeded generator
	--> so a given seed reproduces exactly, but different builds do not share one
	--> recognisable escape style.
	util.prepareEscape(self.LuaVersion);

	logger:info("Parsing ...");
	local parserStartTime = gettime();

	local sourceLen = string.len(code);
	local ast = self.parser:parse(code);

	local parserTimeDiff = gettime() - parserStartTime;
	logger:info(string.format("Parsing Done in %.2f seconds", parserTimeDiff));

	--> Text-level decoration (zalgo smears, bait comments) cannot survive the
	--> parser, so it is collected from any step that provides a decorate
	--> function and applied to the emitted text at the very end.
	local decorators = {}
	for i, step in ipairs(self.steps) do
		if type(step.decorate) == "function" then
			decorators[#decorators + 1] = step
		end
	end

	-- User Defined Steps
	for i, step in ipairs(self.steps) do
		local stepStartTime = gettime();
		logger:info(string.format("Applying Step \\"%s\\" ...", step.Name or "Unnamed"));
		local newAst = step:apply(ast, self);
		if type(newAst) == "table" then
			ast = newAst;
		end
		logger:info(string.format("Step \\"%s\\" Done in %.2f seconds", step.Name or "Unnamed", gettime() - stepStartTime));
	end

	if self.finalCode then
		--> A step may hand over its own final text (a stager, for example). It is
		--> still decorated, so noise works for every preset shape.
		for _, step in ipairs(decorators) do
			local ok, decorated = pcall(step.decorate, self.finalCode, step)
			if ok and type(decorated) == "string" then
				self.finalCode = decorated
			else
				logger:warn(string.format("Decoration by \\"%s\\" was skipped: %s",
					tostring(step.Name), tostring(decorated)))
			end
		end
		local timeDiff = gettime() - startTime;
		logger:info(string.format("Obfuscation Done in %.2f seconds", timeDiff));
		logger:info(string.format("Generated Code size is %.2f%% of the Source Code size", (string.len(self.finalCode) / sourceLen)*100));
		return self.finalCode;
	end

	-- Rename Variables Step
	self:renameVariables(ast);

	code = self:unparse(ast);

	--> Decorate the text last: a comment cannot alter behaviour, and this is the
	--> only point where comment text survives to the output.
	for _, step in ipairs(decorators) do
		local ok, decorated = pcall(step.decorate, code, step)
		if ok and type(decorated) == "string" then
			code = decorated
		else
			logger:warn(string.format("Decoration by \\"%s\\" was skipped: %s",
				tostring(step.Name), tostring(decorated)))
		end
	end

	local timeDiff = gettime() - startTime;
	logger:info(string.format("Obfuscation Done in %.2f seconds", timeDiff));

	logger:info(string.format("Generated Code size is %.2f%% of the Source Code size", (string.len(code) / sourceLen)*100))

	return code;
end

function Pipeline:unparse(ast)
	local startTime = gettime();
	logger:info("Generating Code ...");

	local unparsed = self.unparser:unparse(ast);

	local timeDiff = gettime() - startTime;
	logger:info(string.format("Code Generation Done in %.2f seconds", timeDiff));

	return unparsed;
end

function Pipeline:renameVariables(ast)
	local startTime = gettime();
	logger:info("Renaming Variables ...");


	local generatorFunction = self.namegenerator or Pipeline.NameGenerators.mangled;
	if(type(generatorFunction) == "table") then
		if (type(generatorFunction.prepare) == "function") then
			generatorFunction.prepare(ast);
		end
		generatorFunction = generatorFunction.generateName;
	end

	if not self.unparser:isValidIdentifier(self.VarNamePrefix) and #self.VarNamePrefix ~= 0 then
		logger:error(string.format("The Prefix \\"%s\\" is not a valid Identifier in %s", self.VarNamePrefix, self.LuaVersion));
	end

	local globalScope = ast.globalScope;
	globalScope:renameVariables({
		Keywords = self.conventions.Keywords;
		generateName = generatorFunction;
		prefix = self.VarNamePrefix;
	});

	local timeDiff = gettime() - startTime;
	logger:info(string.format("Renaming Done in %.2f seconds", timeDiff));
end

function Pipeline.generateTrapCode(varName)
	return util.generateTrapCode(varName);
end

Pipeline.generateTrapCodeStatic = Pipeline.generateTrapCode;

return Pipeline;
`,"prometheus.randomLiterals":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- randomLiterals.lua
--
-- This Script provides a library for creating random literals

local Ast = require("prometheus.ast");
local RandomStrings = require("prometheus.randomStrings");

local RandomLiterals = {};

local function callNameGenerator(generatorFunction, ...)
	if(type(generatorFunction) == "table") then
		generatorFunction = generatorFunction.generateName;
	end
	return generatorFunction(...);
end

function RandomLiterals.String(pipeline)
    return Ast.StringExpression(callNameGenerator(pipeline.namegenerator, math.random(1, 4096)));
end

function RandomLiterals.Dictionary()
    return RandomStrings.randomStringNode(true);
end

function RandomLiterals.Number()
    return Ast.NumberExpression(math.random(-8388608, 8388607));
end

function RandomLiterals.Any(pipeline)
    local type = math.random(1, 3);
    if type == 1 then
        return RandomLiterals.String(pipeline);
    elseif type == 2 then
        return RandomLiterals.Number();
    elseif type == 3 then
        return RandomLiterals.Dictionary();
    end
end


return RandomLiterals;`,"prometheus.randomStrings":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- randomStrings.lua
--
-- This Script provides a library for generating random strings

local Ast = require("prometheus.ast")
local utils = require("prometheus.util")
local charset = utils.chararray("qwertyuiopasdfghjklzxcvbnmQWERTYUIOPASDFGHJKLZXCVBNM1234567890")

local function randomString(wordsOrLen)
	if type(wordsOrLen) == "table" then
		return wordsOrLen[math.random(1, #wordsOrLen)];
	end

	wordsOrLen = wordsOrLen or math.random(2, 15);
	if wordsOrLen > 0 then
		return randomString(wordsOrLen - 1) .. charset[math.random(1, #charset)]
	else
		return ""
	end
end

local function randomStringNode(wordsOrLen)
	return Ast.StringExpression(randomString(wordsOrLen))
end

return {
	randomString = randomString,
	randomStringNode = randomStringNode,
}
`,"prometheus.scope":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- scope.lua
--
-- This Script provides a class for the Scope of a Lua Script

local logger = require("logger");
local config = require("config");

local Scope = {};

local scopeI = 0;
local function nextName()
	scopeI = scopeI + 1;
	return "local_scope_" .. tostring(scopeI);
end

local function generateWarning(token, message)
	return "Warning at Position " .. tostring(token.line) .. ":" .. tostring(token.linePos) .. ", " .. message;
end

-- Create a new Local Scope
function Scope:new(parentScope, name)
	local scope = {
		isGlobal = false,
		parentScope = parentScope,
		variables = {},
		referenceCounts = {};
		variablesLookup = {},
		variablesFromHigherScopes = {},
		skipIdLookup = {};
		name = name or nextName(),
		children = {},
		level = parentScope.level and (parentScope.level + 1) or 1;
	}

	setmetatable(scope, self);
	self.__index = self;
	parentScope:addChild(scope);
	return scope;
end

-- Create a new Global Scope
function Scope:newGlobal()
	local scope = {
		isGlobal = true,
		parentScope = nil,
		variables = {},
		variablesLookup = {};
		referenceCounts = {};
		skipIdLookup = {};
		name = "global_scope",
		children = {},
		level = 0,
	};

	setmetatable(scope, self);
	self.__index = self;

	return scope;
end

-- Returns the Parent Scope
function Scope:getParent(parentScope)
	return self.parentScope;
end

function Scope:setParent(parentScope)
	self.parentScope:removeChild(self);
	parentScope:addChild(self);
	self.parentScope = parentScope;
	self.level = parentScope.level + 1;
end

local next_name_i = 1;
-- Adds a Variable to the scope and returns the variable id, if no name is passed then a name is generated
function Scope:addVariable(name, token)
	if (not name) then
		name = string.format("%s%i", config.IdentPrefix, next_name_i);
		next_name_i = next_name_i + 1;
	end

	if self.variablesLookup[name] ~= nil then
		if(token) then
			logger:warn(generateWarning(token, "the variable \\"" .. name .. "\\" is already defined in that scope"));
		else
			logger:error(string.format("A variable with the name \\"%s\\" was already defined, you should have no variables starting with \\"%s\\"", name, config.IdentPrefix));
		end

		--return self.variablesLookup[name];
	end

	table.insert(self.variables, name);
	local id = #self.variables;
	self.variablesLookup[name] = id;
	return id;
end

function Scope:enableVariable(id)
	local name = self.variables[id];
	self.variablesLookup[name] = id;
end

function Scope:addDisabledVariable(name, token)
	if (not name) then
		name = string.format("%s%i", config.IdentPrefix, next_name_i);
		next_name_i = next_name_i + 1;
	end

	if self.variablesLookup[name] ~= nil then
		if(token) then
			logger:warn(generateWarning(token, "the variable \\"" .. name .. "\\" is already defined in that scope"));
		else
			logger:warn(string.format("a variable with the name \\"%s\\" was already defined", name));
		end

		--return self.variablesLookup[name];
	end

	table.insert(self.variables, name);
	local id = #self.variables;
	return id;
end

function Scope:addIfNotExists(id)
	if(not self.variables[id]) then
		local name = string.format("%s%i", config.IdentPrefix, next_name_i);
		next_name_i = next_name_i + 1;
		self.variables[id] = name;
		self.variablesLookup[name] = id;
	end
	return id;
end

-- Returns wether the variable is defined in this Scope
function Scope:hasVariable(name)
	if(self.isGlobal) then
		if self.variablesLookup[name] == nil then
			self:addVariable(name);
		end
		return true;
	end
	return self.variablesLookup[name] ~= nil;
end

-- Get List of all Variables defined in this Scope
function Scope:getVariables()
	return self.variables;
end

function Scope:resetReferences(id)
	self.referenceCounts[id] = 0;
end

function Scope:getReferences(id)
	return self.referenceCounts[id] or 0;
end

function Scope:removeReference(id)
	self.referenceCounts[id] = (self.referenceCounts[id] or 0) - 1;
end

function Scope:addReference(id)
	self.referenceCounts[id] = (self.referenceCounts[id] or 0) + 1;
end

-- Resolve the scope of a variable by name
function Scope:resolve(name)
	if(self:hasVariable(name)) then
		return self, self.variablesLookup[name];
	end
	assert(self.parentScope, "No Global Variable Scope was Created! This should not be Possible!");
	local scope, id = self.parentScope:resolve(name);
	self:addReferenceToHigherScope(scope, id, nil, true);
	return scope, id;
end

function Scope:resolveGlobal(name)
	if(self.isGlobal and self:hasVariable(name)) then
		return self, self.variablesLookup[name];
	end
	assert(self.parentScope, "No Global Variable Scope was Created! This should not be Possible!");
	local scope, id = self.parentScope:resolveGlobal(name);
	self:addReferenceToHigherScope(scope, id, nil, true);
	return scope, id;
end

-- Returns the name of an Variable by id - this is used for unparsing
function Scope:getVariableName(id)
	return self.variables[id];
end

-- Remove A Variable from this Scope
function Scope:removeVariable(id)
	local name = self.variables[id];
	self.variables[id] = nil;
	self.variablesLookup[name] = nil;
	self.skipIdLookup[id] = true;
end

-- Add a Children Scope
function Scope:addChild(scope)
	-- This will add all References from that Scope to higher Scopes. Note that the higher scopes may only be global
	for scope, ids in pairs(scope.variablesFromHigherScopes) do
		for id, count in pairs(ids) do
			if count and count > 0 then
				self:addReferenceToHigherScope(scope, id, count);
			end
		end
	end
	table.insert(self.children, scope);
end

function Scope:clearReferences()
	self.referenceCounts = {};
	self.variablesFromHigherScopes = {};
end

function Scope:removeChild(child)
	for i, v in ipairs(self.children) do
		if(v == child) then
			-- This will add all References from that Scope to higher Scopes. Note that the higher scopes may only be global
			for scope, ids in pairs(v.variablesFromHigherScopes) do
				for id, count in pairs(ids) do
					if count and count > 0 then
						self:removeReferenceToHigherScope(scope, id, count);
					end
				end
			end
			return table.remove(self.children, i);
		end
	end
end

function Scope:getMaxId()
	return #self.variables;
end

function Scope:addReferenceToHigherScope(scope, id, n, b)
	n = n or 1;
	if self.isGlobal then
		if not scope.isGlobal then
			logger:error(string.format("Could not resolve Scope \\"%s\\"", scope.name))
		end
		return
	end
	if scope == self then
		self.referenceCounts[id] = (self.referenceCounts[id] or 0) + n;
		return
	end
	if not self.variablesFromHigherScopes[scope] then
		self.variablesFromHigherScopes[scope] = {};
	end
	local scopeReferences = self.variablesFromHigherScopes[scope];
	if scopeReferences[id] then
		scopeReferences[id] = scopeReferences[id] + n;
	else
		scopeReferences[id] = n;
	end
	if not b then
		self.parentScope:addReferenceToHigherScope(scope, id, n);
	end
end

function Scope:removeReferenceToHigherScope(scope, id, n, b)
	n = n or 1;
	if self.isGlobal then
		return
	end
	if scope == self then
		self.referenceCounts[id] = (self.referenceCounts[id] or 0) - n;
		return
	end
	if not self.variablesFromHigherScopes[scope] then
		self.variablesFromHigherScopes[scope] = {};
	end
	local scopeReferences = self.variablesFromHigherScopes[scope];
	if scopeReferences[id] then
		scopeReferences[id] = scopeReferences[id] - n;
	else
		scopeReferences[id] = 0;
	end
	if not b then
		self.parentScope:removeReferenceToHigherScope(scope, id, n);
	end
end

-- Rename Variables from that scope downwards
-- this function needs a settings object with the following properties
-- Keywords => forbidden Variable Names
-- generateName(id, scope, originalName) => function to generate unique variable name based on the id and scope
function Scope:renameVariables(settings)
	if(not self.isGlobal) then
		local prefix = settings.prefix or "";
		local forbiddenNamesLookup = {};
		for _, keyword in pairs(settings.Keywords) do
			forbiddenNamesLookup[keyword] = true;
		end

		for scope, ids in pairs(self.variablesFromHigherScopes) do
			for id, count in pairs(ids) do
				if count and count > 0 then
					local name = scope:getVariableName(id);
					forbiddenNamesLookup[name] = true;
				end
			end
		end

		self.variablesLookup = {};

		local i = 0;
		for id, originalName in pairs(self.variables) do
			if(not self.skipIdLookup[id] and (self.referenceCounts[id] or 0) >= 0) then
				local name;
				repeat
					name = prefix .. settings.generateName(i, self, originalName);
					if name == nil then
						name = originalName;
					end
					i = i + 1;
				until not forbiddenNamesLookup[name];

				self.variables[id] = name;
				self.variablesLookup[name] = id;
			end
		end
	end

	for _, scope in pairs(self.children) do
		scope:renameVariables(settings);
	end
end

return Scope;`,"prometheus.step":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- step.lua
--
-- This Script provides the base class for Obfuscation Steps

local logger = require("logger");
local util = require("prometheus.util");

local lookupify = util.lookupify;

local Step = {};

Step.SettingsDescriptor = {}

function Step:new(settings)
	local instance = {};
	setmetatable(instance, self);
	self.__index = self;

	if type(settings) ~= "table" then
		settings = {};
	end

	for key, data in pairs(self.SettingsDescriptor) do
		local settingValue = settings[key];
		if settingValue == nil and type(data.aliases) == "table" then
			for _, alias in ipairs(data.aliases) do
				if settings[alias] ~= nil then
					settingValue = settings[alias];
					break;
				end
			end
		end

		if settingValue == nil then
			if data.default == nil then
				logger:error(string.format("The Setting \\"%s\\" was not provided for the Step \\"%s\\"", key, self.Name));
			end
			instance[key] = data.default;
		elseif(data.type == "enum") then
			local lookup = lookupify(data.values);
			if not lookup[settingValue] then
				logger:error(string.format("Invalid value for the Setting \\"%s\\" of the Step \\"%s\\". It must be one of the following: %s", key, self.Name, table.concat(data, ", ")));
			end
			instance[key] = settingValue;
		elseif(type(settingValue) ~= data.type) then
			logger:error(string.format("Invalid value for the Setting \\"%s\\" of the Step \\"%s\\". It must be a %s", key, self.Name, data.type));
		else
			if data.min then
				if  settingValue < data.min then
					logger:error(string.format("Invalid value for the Setting \\"%s\\" of the Step \\"%s\\". It must be at least %d", key, self.Name, data.min));
				end
			end

			if data.max then
				if  settingValue > data.max then
					logger:error(string.format("Invalid value for the Setting \\"%s\\" of the Step \\"%s\\". The biggest allowed value is %d", key, self.Name, data.max));
				end
			end

			instance[key] = settingValue;
		end
	end

	instance:init();

	return instance;
end

function Step:init()
	logger:error("Abstract Steps cannot be Created");
end

function Step:extend()
	local ext = {};
	setmetatable(ext, self);
	self.__index = self;
	return ext;
end

function Step:apply(ast, pipeline)
	logger:error("Abstract Steps cannot be Applied")
end

Step.Name = "Abstract Step";
Step.Description = "Abstract Step";

return Step;
`,"prometheus.steps.AddVararg":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- AddVararg.lua
--
-- This Script provides a Simple Obfuscation Step that wraps the entire Script into a function

local Step = require("prometheus.step");
local Ast = require("prometheus.ast");
local visitast = require("prometheus.visitast");
local AstKind = Ast.AstKind;

local AddVararg = Step:extend();
AddVararg.Description = "This Step Adds Vararg to all Functions";
AddVararg.Name = "Add Vararg";

AddVararg.SettingsDescriptor = {}

function AddVararg:init(_) end

function AddVararg:apply(ast)
	visitast(ast, nil, function(node)
        if node.kind == AstKind.FunctionDeclaration or node.kind == AstKind.LocalFunctionDeclaration or node.kind == AstKind.FunctionLiteralExpression then
            if #node.args < 1 or node.args[#node.args].kind ~= AstKind.VarargExpression then
                node.args[#node.args + 1] = Ast.VarargExpression();
            end
        end
    end)
end

return AddVararg;`,"prometheus.steps.AntiTamper":`-- This Script is Part of the Prometheus Obfuscator by levno-710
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
local __AT_NFC = __AT_UTF.nfcnormalize("\\225\\132\\139\\225\\133\\174\\225\\134\\184\\225\\132\\129\\225\\133\\178\\225\\134\\185\\225\\132\\140\\225\\133\\164\\225\\134\\185\\225\\132\\131\\225\\133\\181\\225\\134\\172\\225\\132\\131\\225\\133\\175\\225\\134\\169\\225\\132\\135\\225\\133\\172\\225\\134\\174\\225\\132\\141\\225\\133\\180\\225\\134\\171\\225\\132\\128\\225\\133\\162\\225\\134\\170\\225\\132\\143\\225\\133\\170\\225\\134\\177")
local __AT_NFD = __AT_UTF.nfdnormalize("\\236\\175\\130\\236\\155\\160\\237\\157\\171\\236\\162\\155\\235\\158\\186\\236\\166\\131")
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
	add("    local %s = %s;\\n", flag, tostring(answers[1]))
	add("    for _rung = 0, %d do\\n", passes)
	for i = 0, passes do
		if i == 0 then
			add("        if _rung == 0 then\\n")
			add("            %s = %s;\\n", flag, tostring(answers[1]))
		elseif i == 1 then
			add("        elseif _rung == 1 then\\n")
			add("            if %s ~= %s then %s() end\\n", flag, tostring(answers[1]), trap)
		elseif i % 2 == 0 then
			add("        elseif _rung == %d then\\n", i)
			add("            %s = %s;\\n", flag, tostring(answers[math.min(i, passes)]))
		else
			add("        elseif _rung == %d then\\n", i)
			add("            if %s ~= %s then %s() end\\n", flag, tostring(answers[math.min(i - 1, passes)]), trap)
		end
	end
	add("        end\\n")
	add("    end\\n")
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

	local code = "do\\n"
	code = code .. "    local function " .. trap .. "() local _p = {" .. table.concat(trapParts, ",") .. "}; "
		.. "local _b = {}; for _i = 1, #_p do _b[_i] = string.char(_p[_i]); end; "
		.. "return (error or function(v) return v end)(table.concat(_b)); end;\\n"
	code = code .. sanityLadder(flag, trap)
	code = code .. "    " .. flag .. " = true;\\n"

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
	for line in strict:gmatch("[^\\n]*") do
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
	code = code .. table.concat(kept, "\\n") .. "\\n"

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
	hardened = hardened:gsub("%-%-@h[se][^\\n]*", "")
	if self.DeepHarden == true then
		code = code .. hardened .. "\\n"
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
		for line in block:gmatch("[^\\n]*") do
			if line:match("%-%-@xs%s*$") then
				skipNext = executorSafe
			elseif line:match("%-%-@xe%s*$") then
				skipNext = false
			else
				if not skipNext then
					lines[#lines + 1] = (line:gsub("%-%-@x[se][^\\n]*", ""))
				end
				skipNext = false
			end
		end
		block = table.concat(lines, "\\n")
		code = code .. block .. "\\n"
	end

	code = code .. "    local _c = {" .. table.concat(bytes, ",") .. "};\\n"
	code = code .. "    local _h = 0; for _i = 1, #_c do _h = (_h * 33 + _c[_i]) % 65536; end;\\n"
	code = code .. "    if _h ~= " .. tostring(acc) .. " or #_c ~= 6 then " .. trap .. "(); end;\\n"
	code = code .. "    if not " .. flag .. " then " .. trap .. "(); end;\\n"
	code = code .. "end\\n"

	local parsed = Parser:new({LuaVersion = Enums.LuaVersion.Lua51}):parse(code)
	local doStat = parsed.body.statements[1]
	doStat.body.scope:setParent(ast.body.scope)
	table.insert(ast.body.statements, 1, doStat)

	return ast
end

return AntiTamper;
`,"prometheus.steps.ConstantArray":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- ConstantArray.lua
--
-- This Script provides a Simple Obfuscation Step that wraps the entire Script into a function

-- TODO: Wrapper Functions
-- TODO: Proxy Object for indexing: e.g: ARR[X] becomes ARR + X

local Step = require("prometheus.step");
local Ast = require("prometheus.ast");
local Scope = require("prometheus.scope");
local visitast = require("prometheus.visitast");
local util = require("prometheus.util")
local Parser = require("prometheus.parser");
local enums = require("prometheus.enums")

local LuaVersion = enums.LuaVersion;
local AstKind = Ast.AstKind;

local cipherPairs = {
	{ mult = 3, inv = 171 },
	{ mult = 5, inv = 205 },
	{ mult = 7, inv = 183 },
	{ mult = 9, inv = 57 },
	{ mult = 11, inv = 163 },
	{ mult = 13, inv = 197 },
	{ mult = 15, inv = 239 },
	{ mult = 17, inv = 241 },
	{ mult = 19, inv = 27 },
	{ mult = 21, inv = 61 },
	{ mult = 23, inv = 167 },
	{ mult = 25, inv = 41 },
	{ mult = 27, inv = 19 },
	{ mult = 29, inv = 53 },
	{ mult = 31, inv = 223 },
};

local ConstantArray = Step:extend();
ConstantArray.Description = "This Step will Extract all Constants and put them into an Array at the beginning of the script";
ConstantArray.Name = "Constant Array";

ConstantArray.SettingsDescriptor = {
	Threshold = {
		name = "Threshold",
		description = "The relative amount of nodes that will be affected",
		type = "number",
		default = 1,
		min = 0,
		max = 1,
		aliases = { "Treshold" },
	},
	StringsOnly = {
		name = "StringsOnly",
		description = "Wether to only Extract Strings",
		type = "boolean",
		default = false,
	},
	Shuffle = {
		name = "Shuffle",
		description = "Wether to shuffle the order of Elements in the Array",
		type = "boolean",
		default = true,
	},
	Rotate = {
		name = "Rotate",
		description = "Wether to rotate the String Array by a specific (random) amount. This will be undone on runtime.",
		type = "boolean",
		default = true,
	},
	LocalWrapperThreshold = {
		name = "LocalWrapperThreshold",
		description = "The relative amount of nodes functions, that will get local wrappers",
		type = "number",
		default = 1,
		min = 0,
		max = 1,
		aliases = { "LocalWrapperTreshold" },
	},
	LocalWrapperCount = {
		name = "LocalWrapperCount",
		description = "The number of Local wrapper Functions per scope. This only applies if LocalWrapperThreshold is greater than 0",
		type = "number",
		min = 0,
		max = 512,
		default = 0,
	},
	LocalWrapperArgCount = {
		name = "LocalWrapperArgCount",
		description = "The number of Arguments to the Local wrapper Functions",
		type = "number",
		min = 1,
		default = 10,
		max = 200,
	};
	MaxWrapperOffset = {
		name = "MaxWrapperOffset",
		description = "The Max Offset for the Wrapper Functions",
		type = "number",
		min = 0,
		default = 65535,
	};
	Encoding = {
		name = "Encoding",
		description = "The Encoding to use for the Strings",
		type = "enum",
		default = "mixed",
		values = {
			"none",
			"base64",
			"base85",
			"mixed",
		},
	}
}

local prefix_0, prefix_1;
local function initPrefixes()
	local b1 = math.random(128, 250);
	local b2 = math.random(128, 250);
	while b2 == b1 do
		b2 = math.random(128, 250);
	end
	prefix_0 = string.char(b1);
	prefix_1 = string.char(b2);
end

local function callNameGenerator(generatorFunction, ...)
	if(type(generatorFunction) == "table") then
		generatorFunction = generatorFunction.generateName;
	end
	return generatorFunction(...);
end

local function createObfuscatedNumberNode(val)
	local variant = math.random(1, 6);
	if variant == 1 then
		local mul = math.random(2, 6);
		local k = math.random(11, 79) * mul;
		return Ast.DivExpression(
			Ast.SubExpression(
				Ast.AddExpression(
					Ast.MulExpression(Ast.NumberExpression(val), Ast.NumberExpression(mul)),
					Ast.NumberExpression(k)
				),
				Ast.NumberExpression(k)
			),
			Ast.NumberExpression(mul)
		);
	elseif variant == 2 then
		local d1 = math.random(13, 89);
		local d2 = math.random(11, 73);
		return Ast.SubExpression(
			Ast.SubExpression(
				Ast.AddExpression(
					Ast.AddExpression(Ast.NumberExpression(val), Ast.NumberExpression(d1)),
					Ast.NumberExpression(d2)
				),
				Ast.NumberExpression(d1)
			),
			Ast.NumberExpression(d2)
		);
	elseif variant == 3 then
		local mul = math.random(2, 5);
		local d = math.random(7, 31);
		return Ast.DivExpression(
			Ast.SubExpression(
				Ast.MulExpression(
					Ast.AddExpression(Ast.NumberExpression(val), Ast.NumberExpression(d)),
					Ast.NumberExpression(mul)
				),
				Ast.NumberExpression(d * mul)
			),
			Ast.NumberExpression(mul)
		);
	elseif variant == 4 then
		local d1 = math.random(15, 67);
		local d2 = math.random(12, 58);
		return Ast.SubExpression(
			Ast.AddExpression(
				Ast.SubExpression(Ast.NumberExpression(val), Ast.NumberExpression(d1)),
				Ast.NumberExpression(d1 + d2)
			),
			Ast.NumberExpression(d2)
		);
	elseif variant == 5 then
		local a = math.random(11, 89);
		return Ast.SubExpression(
			Ast.MulExpression(
				Ast.AddExpression(Ast.NumberExpression(val), Ast.NumberExpression(a)),
				Ast.NumberExpression(2)
			),
			Ast.AddExpression(Ast.NumberExpression(val), Ast.NumberExpression(a * 2))
		);
	else
		local p = math.random(15, 75);
		return Ast.SubExpression(
			Ast.AddExpression(
				Ast.AddExpression(Ast.NumberExpression(val), Ast.NumberExpression(p)),
				Ast.SubExpression(Ast.NumberExpression(val), Ast.NumberExpression(p))
			),
			Ast.NumberExpression(val)
		);
	end
end

local function obscureNumStr(num)
	local variant = math.random(1, 3);
	if variant == 1 then
		local mul = math.random(3, 7);
		local offset = math.random(11, 47);
		local base = num + offset;
		return string.format("((%d * %d - %d) / %d)", base, mul, offset * mul, mul);
	elseif variant == 2 then
		local a = math.random(13, 99);
		return string.format("((%d + %d) * 2 - (%d + %d))", num, a, num, a * 2);
	else
		local d1 = math.random(15, 85);
		local d2 = math.random(15, 85);
		return string.format("(((%d - %d) + %d) - %d)", num, d1, d1 + d2, d2);
	end
end

function ConstantArray:init(_) end

function ConstantArray:createPackedStream()
	local parts = {};
	for _, v in ipairs(self.constants) do
		if type(v) == "string" then
			v = self:encode(v);
			local len = #v;
			local b1 = math.floor(len / 256);
			local b2 = len % 256;
			parts[#parts + 1] = string.char(1, b1, b2) .. v;
		elseif type(v) == "number" then
			local str = tostring(v);
			parts[#parts + 1] = string.char(2, #str) .. str;
		elseif v == true then
			parts[#parts + 1] = string.char(3);
		elseif v == false then
			parts[#parts + 1] = string.char(4);
		end
	end
	local raw = table.concat(parts);
	local rlen = #raw;

	local seed = math.random(17, 239);
	local step = math.random(3, 23) * 2 + 1;
	local quad = math.random(1, 11) * 2 + 1;

	local enc = {};
	for p = 1, rlen do
		local b = string.byte(raw, p);
		local k = (b + seed + p * step + p * (p + 1) * quad) % 256;
		enc[p] = string.char(k);
	end
	return table.concat(enc), seed, step, quad;
end

local unpackCode = [=[
local ARR = (function(_raw, _seed, _step, _quad)
	local _t, _len = {}, #_raw;
	local _sb, _sc = string.byte, string.char;
	local _tc = table.concat or function(p) local r = "" for i = 1, #p do r = r .. p[i] end return r end;
	-- Sanity probe: the byte/char pair must round-trip exactly and the
	-- concat helper must agree with native concatenation. Any environment that
	-- substitutes these primitives (a common deobfuscation hook) trips the
	-- probe and the payload decodes to a different key.
	local _probe = _sb(_sc(7), 1) == 7 and (_tc({ _sc(65), _sc(66) }) == "AB");
	local _probe2 = _sc(_sb("z", 1)) == "z" and (_len == #_raw);
	if not (_probe and _probe2) then
		_seed = (_seed + 127) % 256;
	end
	local _p, _idx = 1, 1;
	while _p <= _len do
		local _tag = (_sb(_raw, _p) - _seed - _p * _step - _p * (_p + 1) * _quad) % 256;
		_p = _p + 1;
		if _tag == 1 then
			local _b1 = (_sb(_raw, _p) - _seed - _p * _step - _p * (_p + 1) * _quad) % 256;
			_p = _p + 1;
			local _b2 = (_sb(_raw, _p) - _seed - _p * _step - _p * (_p + 1) * _quad) % 256;
			_p = _p + 1;
			local _elen = _b1 * 256 + _b2;
			local _chars = {};
			for _j = 1, _elen do
				_chars[_j] = _sc((_sb(_raw, _p) - _seed - _p * _step - _p * (_p + 1) * _quad) % 256);
				_p = _p + 1;
			end
			_t[_idx] = _tc(_chars);
			_idx = _idx + 1;
		elseif _tag == 2 then
			local _nlen = (_sb(_raw, _p) - _seed - _p * _step - _p * (_p + 1) * _quad) % 256;
			_p = _p + 1;
			local _nchars = {};
			for _j = 1, _nlen do
				_nchars[_j] = _sc((_sb(_raw, _p) - _seed - _p * _step - _p * (_p + 1) * _quad) % 256);
				_p = _p + 1;
			end
			_t[_idx] = tonumber(_tc(_nchars));
			_idx = _idx + 1;
		elseif _tag == 3 then
			_t[_idx] = true;
			_idx = _idx + 1;
		elseif _tag == 4 then
			_t[_idx] = false;
			_idx = _idx + 1;
		end
	end
	return _t;
end)(RAW_EXPR, SEED_EXPR, STEP_EXPR, QUAD_EXPR);
]=];

function ConstantArray:addArrayDeclaration(ast)
	local encBlob, seed, step, quad = self:createPackedStream();
	local parser = Parser:new({
		LuaVersion = LuaVersion.Lua51;
	});

	local rawEscaped = "\\"" .. util.escape(encBlob) .. "\\"";
	local seedExpr = obscureNumStr(seed);
	local stepExpr = obscureNumStr(step);
	local quadExpr = obscureNumStr(quad);

	local code = string.gsub(string.gsub(string.gsub(string.gsub(unpackCode, "RAW_EXPR", function() return rawEscaped end), "SEED_EXPR", seedExpr), "STEP_EXPR", stepExpr), "QUAD_EXPR", quadExpr);
	local newAst = parser:parse(code);
	newAst.body.scope:setParent(self.rootScope);
	local stat = newAst.body.statements[1];
	stat.scope = self.rootScope;
	stat.ids = { self.arrId };
	if stat.expressions and stat.expressions[1] and stat.expressions[1].base and stat.expressions[1].base.scope then
		stat.expressions[1].base.scope:setParent(self.rootScope);
	end

	visitast(newAst, nil, function(node, data)
		if node.kind == AstKind.VariableExpression and node.scope:getVariableName(node.id) == "ARR" then
			data.scope:removeReferenceToHigherScope(node.scope, node.id);
			data.scope:addReferenceToHigherScope(self.rootScope, self.arrId);
			node.scope = self.rootScope;
			node.id = self.arrId;
		end
	end);

	table.insert(ast.body.statements, 1, stat);
end

function ConstantArray:indexing(index, data)
	if self.LocalWrapperCount > 0 and data.functionData.local_wrappers then
		local wrappers = data.functionData.local_wrappers;
		local wrapper = wrappers[math.random(#wrappers)];

		local args = {};
		local ofs = index - self.wrapperOffset - wrapper.offset;
		for i = 1, self.LocalWrapperArgCount, 1 do
			if i == wrapper.arg then
				args[i] = createObfuscatedNumberNode(ofs);
			elseif i == wrapper.canaryArg then
				args[i] = createObfuscatedNumberNode(self.canaryToken);
			else
				local dummy = math.random(ofs - 1024, ofs + 1024);
				args[i] = createObfuscatedNumberNode(dummy);
			end
		end

		data.scope:addReferenceToHigherScope(wrappers.scope, wrappers.id);
		return Ast.FunctionCallExpression(Ast.IndexExpression(
			Ast.VariableExpression(wrappers.scope, wrappers.id),
			Ast.StringExpression(wrapper.index)
		), args);
	else
		local targetVal = index - self.wrapperOffset;
		local expr = createObfuscatedNumberNode(targetVal);
		local canaryExpr = createObfuscatedNumberNode(self.canaryToken);
		data.scope:addReferenceToHigherScope(self.rootScope, self.wrapperId);
		return Ast.FunctionCallExpression(Ast.VariableExpression(self.rootScope, self.wrapperId), {
			expr,
			canaryExpr,
		});
	end
end

function ConstantArray:getConstant(value, data)
	if(self.lookup[value]) then
		return self:indexing(self.lookup[value], data)
	end
	local idx = #self.constants + 1;
	self.constants[idx] = value;
	self.lookup[value] = idx;
	return self:indexing(idx, data);
end

function ConstantArray:addConstant(value)
	if(self.lookup[value]) then
		return
	end
	local idx = #self.constants + 1;
	self.constants[idx] = value;
	self.lookup[value] = idx;
end

local function reverse(t, i, j)
	while i < j do
	  t[i], t[j] = t[j], t[i]
	  i, j = i+1, j-1
	end
end

local function rotate(t, d, n)
	n = n or #t
	d = (d or 1) % n
	reverse(t, 1, n)
	reverse(t, 1, d)
	reverse(t, d+1, n)
end

local rotateCode = [=[
	do
		local _arr = ARR;
		local _len = #_arr;
		local _k = MASK;
		local _shift = SHIFT_EXPR;
		local _p = {{1, _len}, {1, _shift}, {_shift + 1, _len}};
		for _i = 1, 3 do
			local _r = _p[_i];
			local _l, _u = _r[1], _r[2];
			while _l < _u do
				_arr[_l], _arr[_u] = _arr[_u], _arr[_l];
				_l = _l + 1;
				_u = _u - 1;
			end
		end
	end
]=];

function ConstantArray:addRotateCode(ast, shift)
	local parser = Parser:new({
		LuaVersion = LuaVersion.Lua51;
	});

	local mask = math.random(1000, 9999);
	local shiftExpr = string.format("(%d - %d)", shift + mask, mask);
	local code = string.gsub(string.gsub(rotateCode, "SHIFT_EXPR", shiftExpr), "MASK", tostring(mask));
	local newAst = parser:parse(code);
	local forStat = newAst.body.statements[1];
	forStat.body.scope:setParent(ast.body.scope);
	visitast(newAst, nil, function(node, data)
		if(node.kind == AstKind.VariableExpression) then
			if(node.scope:getVariableName(node.id) == "ARR") then
				data.scope:removeReferenceToHigherScope(node.scope, node.id);
				data.scope:addReferenceToHigherScope(self.rootScope, self.arrId);
				node.scope = self.rootScope;
				node.id = self.arrId;
			end
		end
	end)

	table.insert(ast.body.statements, 1, forStat);
end

function ConstantArray:addDecodeCode(ast)
	local charTableDef = 'local cm = {"' .. table.concat((function()
		local t = {}
		for i = 0, 255 do
			t[#t + 1] = string.format("\\\\%03d", i)
		end
		return t
	end)(), '","') .. '"};'

	if self.Encoding == "base64" then
		local base64DecodeCode = [=[
local DECODE = (function()
	local lookup = LOOKUP_TABLE;
	local len = string.len;
	local sub = string.sub;
	local floor = math.floor;
	CHAR_TABLE_DEF
	local concat = table.concat or function(t) local s = '' for k = 1, #t do s = s .. t[k] end return s end;
	local type = type;
	local sbyte = string.byte;
	local cseed = CIPHER_SEED;
	local cstep = CIPHER_STEP;
	local cquad = CIPHER_QUAD;

	local _arr = ARR;
	local _trap = function() local _s = 914237; local _t = {}; _t[_t] = _t; local _f; _f = function(_x) _s = (_s * 1664529 + 1013904229) % 4294967296; return _t[_f]; end; return _f(_s)(_s); end;
	local _mt = {};
	local _d = {
		{95,95,109,101,116,97,116,97,98,108,101},
		{95,95,110,101,119,105,110,100,101,120},
		{95,95,112,97,105,114,115},
		{95,95,105,112,97,105,114,115},
		{95,95,105,116,101,114},
	};
	for _j = 1, 5 do
		local _k = _d[_j];
		local _s = "";
		for _m = 1, #_k do
			_s = _s .. cm[_k[_m] + 1];
		end
		_mt[_s] = (_j == 1) and false or _trap;
	end
	if setmetatable then
		setmetatable(_arr, _mt);
	end
	local _tb = table;
	if _tb then
		local _fz = string.char(102, 114, 101, 101, 122, 101);
		if _tb[_fz] then
			pcall(_tb[_fz], _arr);
			pcall(_tb[_fz], _mt);
		end
	end

	return function(data)
		if type(data) ~= "string" then return data end
		local length = len(data)
		local parts = {}
		local index = 1
		local value = 0
		local count = 0
		while index <= length do
			local char = sub(data, index, index)
			local code = lookup[char]
			if code then
				value = value + code * (64 ^ (3 - count))
				count = count + 1
				if count == 4 then
					count = 0
					local c1 = floor(value / 65536)
					local c2 = floor(value % 65536 / 256)
					local c3 = value % 256
					parts[#parts + 1] = cm[c1 + 1] .. cm[c2 + 1] .. cm[c3 + 1]
					value = 0
				end
			elseif char == "=" then
				parts[#parts + 1] = cm[floor(value / 65536) + 1];
				if index >= length or sub(data, index + 1, index + 1) ~= "=" then
					parts[#parts + 1] = cm[floor(value % 65536 / 256) + 1];
				end
				break
			end
			index = index + 1
		end
		local raw = concat(parts);
		for j = 1, #parts do parts[j] = nil end
		local rlen = len(raw);
		local dec = {};
		local prev = cseed % 256;
		local cinv = CIPHER_INV;
		local cshift = CIPHER_SHIFT;
		for j = 1, rlen do
			local b = sbyte(raw, j);
			local diff = ((b - cshift) * cinv) % 256;
			local k = (cseed + j * cstep + j * (j + 1) * cquad) % 256;
			dec[j] = cm[((diff - k - prev) % 256) + 1];
			prev = b;
		end
		local res = concat(dec);
		for j = 1, #dec do dec[j] = nil end
		return res;
	end
end)();
]=];

		local parser = Parser:new({
			LuaVersion = LuaVersion.Lua51;
		});

		local code = string.gsub(string.gsub(string.gsub(string.gsub(string.gsub(string.gsub(base64DecodeCode, "CHAR_TABLE_DEF", function() return charTableDef end), "CIPHER_SEED", obscureNumStr(self.cipherSeed)), "CIPHER_STEP", obscureNumStr(self.cipherStep)), "CIPHER_QUAD", obscureNumStr(self.cipherQuad)), "CIPHER_INV", obscureNumStr(self.cipherInv)), "CIPHER_SHIFT", obscureNumStr(self.cipherShift));
		local newAst = parser:parse(code);
		newAst.body.scope:setParent(self.rootScope);
		local stat = newAst.body.statements[1];
		stat.scope = self.rootScope;
		stat.ids = { self.decodeId };
		if stat.expressions and stat.expressions[1] and stat.expressions[1].base and stat.expressions[1].base.scope then
			stat.expressions[1].base.scope:setParent(self.rootScope);
		end

		visitast(newAst, nil, function(node, data)
			if(node.kind == AstKind.VariableExpression) then
				if(node.scope:getVariableName(node.id) == "ARR") then
					data.scope:removeReferenceToHigherScope(node.scope, node.id);
					data.scope:addReferenceToHigherScope(self.rootScope, self.arrId);
					node.scope = self.rootScope;
					node.id = self.arrId;
				end

				if(node.scope:getVariableName(node.id) == "LOOKUP_TABLE") then
					data.scope:removeReferenceToHigherScope(node.scope, node.id);
					return self:createBase64Lookup();
				end
			end
		end)

		table.insert(ast.body.statements, 1, stat);
	elseif self.Encoding == "base85" then
		local base85DecodeCode = [=[
local DECODE = (function()
	local lookup = LOOKUP_TABLE;
	local len = string.len;
	local sub = string.sub;
	local floor = math.floor;
	CHAR_TABLE_DEF
	local concat = table.concat or function(t) local s = '' for k = 1, #t do s = s .. t[k] end return s end;
	local type = type;
	local sbyte = string.byte;
	local cseed = CIPHER_SEED;
	local cstep = CIPHER_STEP;
	local cquad = CIPHER_QUAD;

	local _arr = ARR;
	local _trap = function() local _s = 3298117; local _t = {}; _t[_t] = _t; local _f; _f = function(_x) _s = (_s * 22695477 + 1) % 4294967296; return _t[_f]; end; return _f(_s)(_s); end;
	local _mt = {};
	local _d = {
		{95,95,109,101,116,97,116,97,98,108,101},
		{95,95,110,101,119,105,110,100,101,120},
		{95,95,112,97,105,114,115},
		{95,95,105,112,97,105,114,115},
		{95,95,105,116,101,114},
	};
	for _j = 1, 5 do
		local _k = _d[_j];
		local _s = "";
		for _m = 1, #_k do
			_s = _s .. cm[_k[_m] + 1];
		end
		_mt[_s] = (_j == 1) and false or _trap;
	end
	if setmetatable then
		setmetatable(_arr, _mt);
	end
	local _tb = table;
	if _tb then
		local _fz = string.char(102, 114, 101, 101, 122, 101);
		if _tb[_fz] then
			pcall(_tb[_fz], _arr);
			pcall(_tb[_fz], _mt);
		end
	end

	return function(data)
		if type(data) ~= "string" then return data end
		local length = len(data)
		local parts = {}
		local index = 1
		while index <= length do
			local remain = length - index + 1
			local count = remain >= 5 and 5 or remain
			local value = 0
			local valid = count > 1

			for j = 0, 4 do
				local code
				if j < count then
					local ch = sub(data, index + j, index + j)
					code = lookup[ch]
					if not code then
						valid = false
						break
					end
				else
					code = 84
				end
				value = value * 85 + code
			end

			if valid then
				local b1 = floor(value / 16777216) % 256
				local b2 = floor(value / 65536) % 256
				local b3 = floor(value / 256) % 256
				local b4 = value % 256
				if count == 5 then
					parts[#parts + 1] = cm[b1 + 1] .. cm[b2 + 1] .. cm[b3 + 1] .. cm[b4 + 1]
				elseif count == 4 then
					parts[#parts + 1] = cm[b1 + 1] .. cm[b2 + 1] .. cm[b3 + 1]
				elseif count == 3 then
					parts[#parts + 1] = cm[b1 + 1] .. cm[b2 + 1]
				elseif count == 2 then
					parts[#parts + 1] = cm[b1 + 1]
				end
			end

			index = index + count
		end
		local raw = concat(parts);
		for j = 1, #parts do parts[j] = nil end
		local rlen = len(raw);
		local dec = {};
		local prev = cseed % 256;
		local cinv = CIPHER_INV;
		local cshift = CIPHER_SHIFT;
		for j = 1, rlen do
			local b = sbyte(raw, j);
			local diff = ((b - cshift) * cinv) % 256;
			local k = (cseed + j * cstep + j * (j + 1) * cquad) % 256;
			dec[j] = cm[((diff - k - prev) % 256) + 1];
			prev = b;
		end
		local res = concat(dec);
		for j = 1, #dec do dec[j] = nil end
		return res;
	end
end)();
]=];

		local parser = Parser:new({
			LuaVersion = LuaVersion.Lua51;
		});

		local code = string.gsub(string.gsub(string.gsub(string.gsub(string.gsub(string.gsub(base85DecodeCode, "CHAR_TABLE_DEF", function() return charTableDef end), "CIPHER_SEED", obscureNumStr(self.cipherSeed)), "CIPHER_STEP", obscureNumStr(self.cipherStep)), "CIPHER_QUAD", obscureNumStr(self.cipherQuad)), "CIPHER_INV", obscureNumStr(self.cipherInv)), "CIPHER_SHIFT", obscureNumStr(self.cipherShift));
		local newAst = parser:parse(code);
		newAst.body.scope:setParent(self.rootScope);
		local stat = newAst.body.statements[1];
		stat.scope = self.rootScope;
		stat.ids = { self.decodeId };
		if stat.expressions and stat.expressions[1] and stat.expressions[1].base and stat.expressions[1].base.scope then
			stat.expressions[1].base.scope:setParent(self.rootScope);
		end

		visitast(newAst, nil, function(node, data)
			if(node.kind == AstKind.VariableExpression) then
				if(node.scope:getVariableName(node.id) == "ARR") then
					data.scope:removeReferenceToHigherScope(node.scope, node.id);
					data.scope:addReferenceToHigherScope(self.rootScope, self.arrId);
					node.scope = self.rootScope;
					node.id = self.arrId;
				end

				if(node.scope:getVariableName(node.id) == "LOOKUP_TABLE") then
					data.scope:removeReferenceToHigherScope(node.scope, node.id);
					return self:createBase85Lookup();
				end
			end
		end)

		table.insert(ast.body.statements, 1, stat);
	elseif self.Encoding == "mixed" then
		local p0_esc = string.format("\\\\%03d", string.byte(prefix_0));
		local p1_esc = string.format("\\\\%03d", string.byte(prefix_1));

		local mixedDecodeCode = [=[
local DECODE = (function()
	local lookup64 = LOOKUP_TABLE_64;
	local lookup85 = LOOKUP_TABLE_85;
	local len = string.len;
	local sub = string.sub;
	local floor = math.floor;
	CHAR_TABLE_DEF
	local concat = table.concat or function(t) local s = '' for k = 1, #t do s = s .. t[k] end return s end;
	local type = type;
	local sbyte = string.byte;
	local p0 = P0_ESC;
	local p1 = P1_ESC;
	local cseed = CIPHER_SEED;
	local cstep = CIPHER_STEP;
	local cquad = CIPHER_QUAD;

	local _arr = ARR;
	local _trap = function() local _s = 6021377; local _t = {}; _t[_t] = _t; local _f; _f = function(_x) _s = (_s * 134775813 + 12345) % 4294967296; return _t[_f]; end; return _f(_s)(_s); end;
	local _mt = {};
	local _d = {
		{95,95,109,101,116,97,116,97,98,108,101},
		{95,95,110,101,119,105,110,100,101,120},
		{95,95,112,97,105,114,115},
		{95,95,105,112,97,105,114,115},
		{95,95,105,116,101,114},
	};
	for _j = 1, 5 do
		local _k = _d[_j];
		local _s = "";
		for _m = 1, #_k do
			_s = _s .. cm[_k[_m] + 1];
		end
		_mt[_s] = (_j == 1) and false or _trap;
	end
	if setmetatable then
		setmetatable(_arr, _mt);
	end
	local _tb = table;
	if _tb then
		local _fz = string.char(102, 114, 101, 101, 122, 101);
		if _tb[_fz] then
			pcall(_tb[_fz], _arr);
			pcall(_tb[_fz], _mt);
		end
	end

	return function(data)
		if type(data) ~= "string" then return data end
		local first = sub(data, 1, 1)
		if first == p0 then
			data = sub(data, 2)
			local length = len(data)
			local parts = {}
			local index = 1
			local value = 0
			local count = 0
			while index <= length do
				local char = sub(data, index, index)
				local code = lookup64[char]
				if code then
					value = value + code * (64 ^ (3 - count))
					count = count + 1
					if count == 4 then
						count = 0
						local c1 = floor(value / 65536)
						local c2 = floor(value % 65536 / 256)
						local c3 = value % 256
						parts[#parts + 1] = cm[c1 + 1] .. cm[c2 + 1] .. cm[c3 + 1]
						value = 0
					end
				elseif char == "=" then
					parts[#parts + 1] = cm[floor(value / 65536) + 1];
					if index >= length or sub(data, index + 1, index + 1) ~= "=" then
						parts[#parts + 1] = cm[floor(value % 65536 / 256) + 1];
					end
					break
				end
				index = index + 1
			end
			local raw = concat(parts);
			for j = 1, #parts do parts[j] = nil end
			local rlen = len(raw);
			local dec = {};
			local prev = cseed % 256;
			local cinv = CIPHER_INV;
			local cshift = CIPHER_SHIFT;
			for j = 1, rlen do
				local b = sbyte(raw, j);
				local diff = ((b - cshift) * cinv) % 256;
				local k = (cseed + j * cstep + j * (j + 1) * cquad) % 256;
				dec[j] = cm[((diff - k - prev) % 256) + 1];
				prev = b;
			end
			local res = concat(dec);
			for j = 1, #dec do dec[j] = nil end
			return res;
		elseif first == p1 then
			data = sub(data, 2)
			local length = len(data)
			local parts = {}
			local idx = 1
			while idx <= length do
				local remain = length - idx + 1
				local count = remain >= 5 and 5 or remain
				local value = 0
				local valid = count > 1

				for j = 0, 4 do
					local code
					if j < count then
						local ch = sub(data, idx + j, idx + j)
						code = lookup85[ch]
						if not code then
							valid = false
							break
						end
					else
						code = 84
					end
					value = value * 85 + code
				end

				if valid then
					local b1 = floor(value / 16777216) % 256
					local b2 = floor(value / 65536) % 256
					local b3 = floor(value / 256) % 256
					local b4 = value % 256
					if count == 5 then
						parts[#parts + 1] = cm[b1 + 1] .. cm[b2 + 1] .. cm[b3 + 1] .. cm[b4 + 1]
					elseif count == 4 then
						parts[#parts + 1] = cm[b1 + 1] .. cm[b2 + 1] .. cm[b3 + 1]
					elseif count == 3 then
						parts[#parts + 1] = cm[b1 + 1] .. cm[b2 + 1]
					elseif count == 2 then
						parts[#parts + 1] = cm[b1 + 1]
					end
				end

				idx = idx + count
			end
			local raw = concat(parts);
			for j = 1, #parts do parts[j] = nil end
			local rlen = len(raw);
			local dec = {};
			local prev = cseed % 256;
			local cinv = CIPHER_INV;
			local cshift = CIPHER_SHIFT;
			for j = 1, rlen do
				local b = sbyte(raw, j);
				local diff = ((b - cshift) * cinv) % 256;
				local k = (cseed + j * cstep + j * (j + 1) * cquad) % 256;
				dec[j] = cm[((diff - k - prev) % 256) + 1];
				prev = b;
			end
			local res = concat(dec);
			for j = 1, #dec do dec[j] = nil end
			return res;
		end
		return data;
	end
end)();
]=];

		local parser = Parser:new({
			LuaVersion = LuaVersion.Lua51;
		});

		local code = string.gsub(string.gsub(string.gsub(string.gsub(string.gsub(string.gsub(string.gsub(string.gsub(mixedDecodeCode, "CHAR_TABLE_DEF", function() return charTableDef end), "P0_ESC", "\\"" .. p0_esc .. "\\""), "P1_ESC", "\\"" .. p1_esc .. "\\""), "CIPHER_SEED", obscureNumStr(self.cipherSeed)), "CIPHER_STEP", obscureNumStr(self.cipherStep)), "CIPHER_QUAD", obscureNumStr(self.cipherQuad)), "CIPHER_INV", obscureNumStr(self.cipherInv)), "CIPHER_SHIFT", obscureNumStr(self.cipherShift));
		local newAst = parser:parse(code);
		newAst.body.scope:setParent(self.rootScope);
		local stat = newAst.body.statements[1];
		stat.scope = self.rootScope;
		stat.ids = { self.decodeId };
		if stat.expressions and stat.expressions[1] and stat.expressions[1].base and stat.expressions[1].base.scope then
			stat.expressions[1].base.scope:setParent(self.rootScope);
		end

		visitast(newAst, nil, function(node, data)
			if(node.kind == AstKind.VariableExpression) then
				if(node.scope:getVariableName(node.id) == "ARR") then
					data.scope:removeReferenceToHigherScope(node.scope, node.id);
					data.scope:addReferenceToHigherScope(self.rootScope, self.arrId);
					node.scope = self.rootScope;
					node.id = self.arrId;
				end

				if(node.scope:getVariableName(node.id) == "LOOKUP_TABLE_64") then
					data.scope:removeReferenceToHigherScope(node.scope, node.id);
					return self:createBase64Lookup();
				end

				if(node.scope:getVariableName(node.id) == "LOOKUP_TABLE_85") then
					data.scope:removeReferenceToHigherScope(node.scope, node.id);
					return self:createBase85Lookup();
				end
			end
		end)

		table.insert(ast.body.statements, 1, stat);
	elseif self.Encoding == "none" then
		local noneDecodeCode = [=[
local DECODE = (function()
	local _arr = ARR;
	local _trap = function() local _s = 7812203; local _t = {}; _t[_t] = _t; local _f; _f = function(_x) _s = (_s * 636413622 + 144269504) % 4294967296; return _t[_f]; end; return _f(_s)(_s); end;
	local _mt = {
		__metatable = false,
		__newindex = _trap,
		__pairs = _trap,
		__ipairs = _trap,
		__iter = _trap,
	};
	if setmetatable then setmetatable(_arr, _mt) end
	local _tb = table;
	if _tb then
		local _fz = string.char(102, 114, 101, 101, 122, 101);
		if _tb[_fz] then
			pcall(_tb[_fz], _arr);
			pcall(_tb[_fz], _mt);
		end
	end
	return function(data) return data end;
end)();
]=];
		local parser = Parser:new({
			LuaVersion = LuaVersion.Lua51;
		});
		local newAst = parser:parse(noneDecodeCode);
		newAst.body.scope:setParent(self.rootScope);
		local stat = newAst.body.statements[1];
		stat.scope = self.rootScope;
		stat.ids = { self.decodeId };
		if stat.expressions and stat.expressions[1] and stat.expressions[1].base and stat.expressions[1].base.scope then
			stat.expressions[1].base.scope:setParent(self.rootScope);
		end
		visitast(newAst, nil, function(node, data)
			if(node.kind == AstKind.VariableExpression) then
				if(node.scope:getVariableName(node.id) == "ARR") then
					data.scope:removeReferenceToHigherScope(node.scope, node.id);
					data.scope:addReferenceToHigherScope(self.rootScope, self.arrId);
					node.scope = self.rootScope;
					node.id = self.arrId;
				end
			end
		end);
		table.insert(ast.body.statements, 1, stat);
	end
end

local wrapperCode = [=[
local WRAPPER = (function()
	local _arr = ARR;
	local _dec = DECODE;
	local _token = CANARY_TOKEN;
	local _prev_idx = -999999;
	local _seq_count = 0;
	local _poisoned = false;
	-- No isfunctionhooked / ishooked probe here: those globals exist on real
	-- executors, and their answer depends on the executor build, not on tampering.

	local _decoy = function()
		return _dec(_arr[1]);
	end;

	return function(arg, canary)
		if type(arg) ~= "number" or not canary or canary ~= _token then
			return _decoy();
		end

		local target = TARGET_EXPR;
		if target == _prev_idx + 1 then
			_seq_count = _seq_count + 1;
			if _seq_count >= 4 then
				_poisoned = true;
			end
		else
			_seq_count = 0;
		end
		_prev_idx = target;

		if _poisoned then
			return _decoy();
		end

		local raw = _arr[target];
		if raw == nil then
			return _decoy();
		end
		if type(raw) ~= "string" then
			return raw;
		end

		return _dec(raw);
	end;
end)();
]=];

function ConstantArray:addWrapperCode(ast)
	local parser = Parser:new({
		LuaVersion = LuaVersion.Lua51;
	});

	local targetExpr;
	if self.wrapperOffset < 0 then
		targetExpr = "(arg - " .. obscureNumStr(-self.wrapperOffset) .. ")";
	else
		targetExpr = "(arg + " .. obscureNumStr(self.wrapperOffset) .. ")";
	end
	local canaryTokenExpr = obscureNumStr(self.canaryToken);

	local code = string.gsub(string.gsub(wrapperCode, "TARGET_EXPR", targetExpr), "CANARY_TOKEN", canaryTokenExpr);
	local newAst = parser:parse(code);
	newAst.body.scope:setParent(self.rootScope);
	local stat = newAst.body.statements[1];
	stat.scope = self.rootScope;
	stat.ids = { self.wrapperId };
	if stat.expressions and stat.expressions[1] and stat.expressions[1].base and stat.expressions[1].base.scope then
		stat.expressions[1].base.scope:setParent(self.rootScope);
	end

	visitast(newAst, nil, function(node, data)
		if node.kind == AstKind.VariableExpression then
			if node.scope:getVariableName(node.id) == "ARR" then
				data.scope:removeReferenceToHigherScope(node.scope, node.id);
				data.scope:addReferenceToHigherScope(self.rootScope, self.arrId);
				node.scope = self.rootScope;
				node.id = self.arrId;
			elseif node.scope:getVariableName(node.id) == "DECODE" then
				data.scope:removeReferenceToHigherScope(node.scope, node.id);
				data.scope:addReferenceToHigherScope(self.rootScope, self.decodeId);
				node.scope = self.rootScope;
				node.id = self.decodeId;
			end
		end
	end);

	table.insert(ast.body.statements, 1, stat);
end

function ConstantArray:createBase64Lookup()
	local entries = {};
	local i = 0;
	for char in string.gmatch(self.base64chars, ".") do
		table.insert(entries, Ast.KeyedTableEntry(Ast.StringExpression(char), Ast.NumberExpression(i)));
		i = i + 1;
	end
	util.shuffle(entries);
	return Ast.TableConstructorExpression(entries);
end

function ConstantArray:createBase85Lookup()
	local entries = {};
	local i = 0;
	for char in string.gmatch(self.base85chars, ".") do
		table.insert(entries, Ast.KeyedTableEntry(Ast.StringExpression(char), Ast.NumberExpression(i)));
		i = i + 1;
	end
	util.shuffle(entries);
	return Ast.TableConstructorExpression(entries);
end

function ConstantArray:cipherEncrypt(str)
	local res = {};
	local slen = #str;
	local prev = self.cipherSeed % 256;
	for j = 1, slen do
		local b = string.byte(str, j);
		local k = (self.cipherSeed + j * self.cipherStep + j * (j + 1) * self.cipherQuad) % 256;
		local diff = (b + k + prev) % 256;
		local enc = (diff * self.cipherMult + self.cipherShift) % 256;
		res[j] = string.char(enc);
		prev = enc;
	end
	return table.concat(res);
end

function ConstantArray:encode(str)
	if self.Encoding == "none" then
		return str;
	end
	str = self:cipherEncrypt(str);
	if self.Encoding == "base64" then
		return ((str:gsub('.', function(x)
			local r,b='',x:byte()
			for i=8,1,-1 do r=r..(b%2^i-b%2^(i-1)>0 and '1' or '0') end
			return r;
		end)..'0000'):gsub('%d%d%d?%d?%d?%d?', function(x)
			if (#x < 6) then return '' end
			local c=0
			for i=1,6 do c=c+(x:sub(i,i)=='1' and 2^(6-i) or 0) end
			return self.base64chars:sub(c+1,c+1)
		end)..({ '', '==', '=' })[#str%3+1]);
	elseif self.Encoding == "base85" then
		local result = {};
		local len = #str;
		local pos = 1;

		while pos <= len do
			local rem = len - pos + 1;
			local count = rem >= 4 and 4 or rem;
			local b1, b2, b3, b4 = string.byte(str, pos, pos + count - 1);
			b1, b2, b3, b4 = b1 or 0, b2 or 0, b3 or 0, b4 or 0;

			local value = ((b1 * 256 + b2) * 256 + b3) * 256 + b4;
			local chars = {};
			for i = 5, 1, -1 do
				local code = (value % 85) + 1;
				chars[i] = self.base85chars:sub(code, code);
				value = math.floor(value / 85);
			end

			result[#result + 1] = table.concat(chars, "", 1, count + 1);
			pos = pos + count;
		end

		return table.concat(result);
	elseif self.Encoding == "mixed" then
		if math.random() < 0.5 then
			local encoded = ((str:gsub('.', function(x)
				local r,b='',x:byte()
				for i=8,1,-1 do r=r..(b%2^i-b%2^(i-1)>0 and '1' or '0') end
				return r;
			end)..'0000'):gsub('%d%d%d?%d?%d?%d?', function(x)
				if (#x < 6) then return '' end
				local c=0
				for i=1,6 do c=c+(x:sub(i,i)=='1' and 2^(6-i) or 0) end
				return self.base64chars:sub(c+1,c+1)
			end)..({ '', '==', '=' })[#str%3+1]);
			return prefix_0 .. encoded;
		else
			local result = {};
			local len = #str;
			local pos = 1;

			while pos <= len do
				local rem = len - pos + 1;
				local count = rem >= 4 and 4 or rem;
				local b1, b2, b3, b4 = string.byte(str, pos, pos + count - 1);
				b1 = b1 or 0;
				b2 = b2 or 0;
				b3 = b3 or 0;
				b4 = b4 or 0;

				local value = ((b1 * 256 + b2) * 256 + b3) * 256 + b4;
				local chars = {};
				for i = 5, 1, -1 do
					local code = (value % 85) + 1;
					chars[i] = self.base85chars:sub(code, code);
					value = math.floor(value / 85);
				end

				result[#result + 1] = table.concat(chars, "", 1, count + 1);
				pos = pos + count;
			end

			return prefix_1 .. table.concat(result);
		end
	else
		return str;
	end
end

function ConstantArray:apply(ast, pipeline)
	initPrefixes();
	local pair = cipherPairs[math.random(1, #cipherPairs)];
	self.cipherMult = pair.mult;
	self.cipherInv = pair.inv;
	self.cipherShift = math.random(11, 241);
	self.cipherSeed = math.random(13, 241);
	self.cipherStep = math.random(5, 27) * 2 + 1;
	self.cipherQuad = math.random(1, 15) * 2 + 1;
	self.canaryToken = math.random(1000, 9999);
	self.LocalWrapperArgCount = math.max(self.LocalWrapperArgCount or 10, 2);
	self.rootScope = ast.body.scope;
	self.arrId = self.rootScope:addVariable();
	self.decodeId = self.rootScope:addVariable();

	self.base64chars = table.concat(util.shuffle{
		"A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z",
		"a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m", "n", "o", "p", "q", "r", "s", "t", "u", "v", "w", "x", "y", "z",
		"0", "1", "2", "3", "4", "5", "6", "7", "8", "9",
		"+", "/",
	});

	self.base85chars = table.concat(util.shuffle{
		"!", "\\"", "#", "$", "%", "&", "'", "(", ")", "*", "+", ",", "-", ".", "/",
		"0", "1", "2", "3", "4", "5", "6", "7", "8", "9",
		":", ";", "<", "=", ">", "?", "@",
		"A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O",
		"P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z",
		"[", "\\\\", "]", "^", "_", "\`",
		"a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m", "n", "o",
		"p", "q", "r", "s", "t", "u",
	});

	self.constants = {};
	self.lookup = {};

	-- Extract Constants
	visitast(ast, nil, function(node, data)
		-- Apply only to some nodes
		if math.random() <= self.Threshold then
			node.__apply_constant_array = true;
			if node.kind == AstKind.StringExpression then
				self:addConstant(node.value);
			elseif not self.StringsOnly then
				if node.isConstant then
					if node.value ~= nil then
						self:addConstant(node.value);
					end
				end
			end
		end
	end);

	-- Inject honeypot / decoy constants before shuffling and indexing
	local decoys = {
		"ReplicatedStorage",
		"Players",
		"LocalPlayer",
		"Character",
		"Humanoid",
		"HumanoidRootPart",
		"FindFirstChild",
		"WaitForChild",
		"GetChildren",
		"GetDescendants",
		"FireServer",
		"InvokeServer",
		"OnClientEvent",
		"TweenService",
		"UserInputService",
		"ContextActionService",
		"HttpService",
		"Heartbeat",
		"RenderStepped",
		"Stepped",
		"TeleportService",
		"CFrame",
		"Vector3",
		"Color3",
		"Instance",
		"Destroy",
		"Clone",
		"Parent",
		"Name",
		"getgenv",
		"getreg",
		"getgc",
		"hookfunction",
		"hookmetamethod",
		"newcclosure",
		"checkcaller",
		"rconsoleprint",
		"setclipboard",
		"getrawmetatable",
		"getnamecallmethod",
		"setnamecallmethod",
		"HttpGet",
		"HttpPost",
		"ReplicatedFirst",
		"SoundService",
		string.format("_0x%x", math.random(0x100000, 0xffffff)),
		string.format("v_%d_%d", math.random(10, 99), math.random(1000, 9999)),
		string.format("%c%c%c_%x", math.random(65, 90), math.random(97, 122), math.random(65, 90), math.random(100, 999)),
		string.format("idx_%x_st", math.random(0x1000, 0xffff)),
		string.format("r_%d_k", math.random(100, 999)),
	}
	for i = 1, math.random(2, 4) do
		local dummyVal = decoys[math.random(#decoys)] .. (math.random() > 0.5 and ("_" .. string.format("%x", math.random(0x10, 0xff))) or "")
		self:addConstant(dummyVal);
	end

	-- Shuffle Array
	if self.Shuffle then
		self.constants = util.shuffle(self.constants);
		self.lookup = {};
		for i, v in ipairs(self.constants) do
			self.lookup[v] = i;
		end
	end

	-- Set Wrapper Function Offset
	self.wrapperOffset = math.random(-self.MaxWrapperOffset, self.MaxWrapperOffset);
	self.wrapperId = self.rootScope:addVariable();

	visitast(ast, function(node, data)
		-- Add Local Wrapper Functions
		if self.LocalWrapperCount > 0 and node.kind == AstKind.Block and node.isFunctionBlock and math.random() <= self.LocalWrapperThreshold then
			local id = node.scope:addVariable()
			data.functionData.local_wrappers = {
				id = id;
				scope = node.scope,
			};
			local nameLookup = {};
			for i = 1, self.LocalWrapperCount, 1 do
				local name;
				repeat
					name = callNameGenerator(pipeline.namegenerator, math.random(1, self.LocalWrapperArgCount * 16));
				until not nameLookup[name];
				nameLookup[name] = true;

				local offset = math.random(-self.MaxWrapperOffset, self.MaxWrapperOffset);
				local argPos = math.random(1, self.LocalWrapperArgCount);
				local canaryPos = math.random(1, self.LocalWrapperArgCount);
				while canaryPos == argPos do
					canaryPos = math.random(1, self.LocalWrapperArgCount);
				end

				data.functionData.local_wrappers[i] = {
					arg = argPos,
					canaryArg = canaryPos,
					index = name,
					offset =  offset,
				};
				data.functionData.__used = false;
			end
		end
		if node.__apply_constant_array then
			data.functionData.__used = true;
		end
	end, function(node, data)
		-- Actually insert Statements to get the Constant Values
		if node.__apply_constant_array then
			if node.kind == AstKind.StringExpression then
				return self:getConstant(node.value, data);
			elseif not self.StringsOnly then
				if node.isConstant then
					return node.value ~= nil and self:getConstant(node.value, data);
				end
			end
			node.__apply_constant_array = nil;
		end

		-- Insert Local Wrapper Declarations
		if self.LocalWrapperCount > 0 and node.kind == AstKind.Block and node.isFunctionBlock and data.functionData.local_wrappers and data.functionData.__used then
			data.functionData.__used = nil;
			local elems = {};
			local wrappers = data.functionData.local_wrappers;
			for i = 1, self.LocalWrapperCount, 1 do
				local wrapper = wrappers[i];
				local argPos = wrapper.arg;
				local offset = wrapper.offset;
				local name = wrapper.index;

				local funcScope = Scope:new(node.scope);

				local arg = nil;
				local canary = nil;
				local args = {};

				for j = 1, self.LocalWrapperArgCount, 1 do
					args[j] = funcScope:addVariable();
					if j == argPos then
						arg = args[j];
					elseif j == wrapper.canaryArg then
						canary = args[j];
					end
				end

				local addSubArg;
				local delta = math.random(7, 73);

				-- Create add and Subtract code
				if offset < 0 then
					addSubArg = Ast.SubExpression(
						Ast.SubExpression(Ast.VariableExpression(funcScope, arg), Ast.NumberExpression(-offset + delta)),
						Ast.NumberExpression(-delta)
					);
				else
					addSubArg = Ast.AddExpression(
						Ast.AddExpression(Ast.VariableExpression(funcScope, arg), Ast.NumberExpression(offset - delta)),
						Ast.NumberExpression(delta)
					);
				end

				funcScope:addReferenceToHigherScope(self.rootScope, self.wrapperId);
				local callArg = Ast.FunctionCallExpression(Ast.VariableExpression(self.rootScope, self.wrapperId), {
					addSubArg,
					Ast.VariableExpression(funcScope, canary),
				});

				local fargs = {};
				for i, v in ipairs(args) do
					fargs[i] = Ast.VariableExpression(funcScope, v);
				end

				elems[i] = Ast.KeyedTableEntry(
					Ast.StringExpression(name),
					Ast.FunctionLiteralExpression(fargs, Ast.Block({
						Ast.ReturnStatement({
							callArg
						});
					}, funcScope))
				)
			end
			table.insert(node.statements, 1, Ast.LocalVariableDeclaration(node.scope, {
				wrappers.id
			}, {
				Ast.TableConstructorExpression(elems)
			}));
		end
	end);

	self:addWrapperCode(ast);
	self:addDecodeCode(ast);

	if self.Rotate and #self.constants > 1 then
		local shift = math.random(1, #self.constants - 1);

		rotate(self.constants, -shift);
		self:addRotateCode(ast, shift);
	end

	self:addArrayDeclaration(ast);

	self.rootScope = nil;
	self.arrId = nil;
	self.decodeId = nil;
	self.wrapperId = nil;

	self.constants = nil;
	self.lookup = nil;
end

return ConstantArray;
`,"prometheus.steps.EncryptStrings":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- EncryptStrings.lua
--
-- This Script provides a Simple Obfuscation Step that encrypts strings

local Step = require("prometheus.step")
local Ast = require("prometheus.ast")
local Parser = require("prometheus.parser")
local Enums = require("prometheus.enums")
local visitast = require("prometheus.visitast");
local util = require("prometheus.util")
local AstKind = Ast.AstKind;

local EncryptStrings = Step:extend()
EncryptStrings.Description = "This Step will encrypt strings within your Program."
EncryptStrings.Name = "Encrypt Strings"

EncryptStrings.SettingsDescriptor = {}

function EncryptStrings:init(_) end


function EncryptStrings:CreateEncryptionService()
	local usedSeeds = {};

	local secret_key_6 = math.random(0, 63) -- 6-bit  arbitrary integer (0..63)
	local secret_key_7 = math.random(0, 127) -- 7-bit  arbitrary integer (0..127)
	local secret_key_44 = math.random(0, 17592186044415) -- 44-bit arbitrary integer (0..17592186044415)
	local secret_key_8 = math.random(0, 255); -- 8-bit  arbitrary integer (0..255)

	local floor = math.floor

	local function primitive_root_257(idx)
		local g, m, d = 1, 128, 2 * idx + 1
		repeat
			g, m, d = g * g * (d >= m and 3 or 1) % 257, m / 2, d % m
		until m < 1
		return g
	end

	local param_mul_8 = primitive_root_257(secret_key_7)
	local param_mul_45 = secret_key_6 * 4 + 1
	local param_add_45 = secret_key_44 * 2 + 1

	local state_45 = 0
	local state_8 = 2

	local prev_values = {}
	local function set_seed(seed_53)
		state_45 = seed_53 % 35184372088832
		state_8 = seed_53 % 255 + 2
		prev_values = {}
	end

	local function gen_seed()
		local seed;
		repeat
			seed = math.random(0, 35184372088832);
		until not usedSeeds[seed];
		usedSeeds[seed] = true;
		return seed;
	end

	local function get_random_32()
		state_45 = (state_45 * param_mul_45 + param_add_45) % 35184372088832
		repeat
			state_8 = state_8 * param_mul_8 % 257
		until state_8 ~= 1
		local r = state_8 % 32
		local n = floor(state_45 / 2 ^ (13 - (state_8 - r) / 32)) % 2 ^ 32 / 2 ^ r
		return floor(n % 1 * 2 ^ 32) + floor(n)
	end

	local function get_next_pseudo_random_byte()
		if #prev_values == 0 then
			local rnd = get_random_32() -- value 0..4294967295
			local low_16 = rnd % 65536
			local high_16 = (rnd - low_16) / 65536
			local b1 = low_16 % 256
			local b2 = (low_16 - b1) / 256
			local b3 = high_16 % 256
			local b4 = (high_16 - b3) / 256
			prev_values = { b1, b2, b3, b4 }
		end
		--print(unpack(prev_values))
		return table.remove(prev_values)
	end

	local function encrypt(str)
		local seed = gen_seed();
		set_seed(seed)
		local len = string.len(str)
		local chk = 137;
		for i = 1, len do
			chk = (chk * 33 + string.byte(str, i)) % 256;
		end
		local payload = str .. string.char(chk);
		local payloadLen = len + 1;
		local out = {}
		local prevVal = secret_key_8;
		for i = 1, payloadLen do
			local byte = string.byte(payload, i);
			out[i] = string.char((byte - (get_next_pseudo_random_byte() + prevVal)) % 256);
			prevVal = byte;
		end
		return table.concat(out), seed;
	end

	local function obscureNumStr(n)
		if type(n) ~= "number" then return tostring(n) end
		if n > 2147483647 then
			local high = math.floor(n / 65536);
			local low = n % 65536;
			return string.format("(%d * 65536 + %d)", high, low);
		else
			local r = math.random(1, 3);
			if r == 1 then
				local a = math.random(2, 17);
				local q = math.floor(n / a);
				local rem = n - (q * a);
				return string.format("(%d * %d + %d)", a, q, rem);
			elseif r == 2 then
				local delta = math.random(10, 255);
				return string.format("(%d - %d)", n + delta, delta);
			else
				return string.format("0x%x", n);
			end
		end
	end

    local function genCode()
		local charTableDef = 'local charmap = {"' .. table.concat((function()
			local t = {}
			for i = 0, 255 do
				t[#t + 1] = string.format("\\\\%03d", i)
			end
			return t
		end)(), '","') .. '"};'

        local code = [[
do
	]] .. table.concat(util.shuffle{
		"local floor = math.floor",
		"local state_45 = 0",
		"local state_8 = 2",
		"local concat = table.concat or function(t) local s = '' for k = 1, #t do s = s .. t[k] end return s end",
		charTableDef,
	}, "\\n") .. [[

	local prev_values = {}
	local function get_next_pseudo_random_byte()
		if #prev_values == 0 then
			state_45 = (state_45 * ]] .. obscureNumStr(param_mul_45) .. [[ + ]] .. obscureNumStr(param_add_45) .. [[) % 35184372088832
			repeat
				state_8 = state_8 * ]] .. obscureNumStr(param_mul_8) .. [[ % 257
			until state_8 ~= 1
			local r = state_8 % 32
			local shift = 13 - (state_8 - r) / 32
			local n = floor(state_45 / 2 ^ shift) % 4294967296 / 2 ^ r
			local rnd = floor(n % 1 * 4294967296) + floor(n)
			local low_16 = rnd % 65536
			local high_16 = (rnd - low_16) / 65536
			prev_values = { low_16 % 256, (low_16 - low_16 % 256) / 256, high_16 % 256, (high_16 - high_16 % 256) / 256 }
		end


		local prevValuesLen = #prev_values;
		local removed = prev_values[prevValuesLen];
		prev_values[prevValuesLen] = nil;
		return removed;
	end

	local realStrings = {};
	local _s_trap = function() local _s = 1948512211; local _t = {}; _t[_t] = _t; local _f; _f = function(_x) _s = (_s * 1103521049 + 2085433313) % 4294967296; return _t[_f]; end; _f(_s); local _p = {}; _p[1] = 112; _p[2] = 114; _p[3] = 111; _p[4] = 116; _p[5] = 101; _p[6] = 99; _p[7] = 116; _p[8] = 32; _p[9] = 98; _p[10] = 121; _p[11] = 32; _p[12] = 97; _p[13] = 114; _p[14] = 107; _p[15] = 97; _p[16] = 32; _p[17] = 111; _p[18] = 98; _p[19] = 102; _p[20] = 117; _p[21] = 115; _p[22] = 99; _p[23] = 97; _p[24] = 116; _p[25] = 101; _p[26] = 32; _p[27] = 58; _p[28] = 62; local _m = ''; for _i = 1, 28 do _m = _m .. string.char(_p[_i]); end; return (error or function(v) return v end)(_m); end;
	local _decoy_registry = { "\\083\\101\\114\\118\\105\\099\\101\\080\\114\\111\\120\\121", "\\065\\117\\116\\104\\084\\111\\107\\101\\110", "\\071\\101\\116\\083\\101\\114\\118\\105\\099\\101" };
	local _strings_mt = {};
	local _mt_keys = {
		{95,95,105,110,100,101,120},
		{95,95,110,101,119,105,110,100,101,120},
		{95,95,112,97,105,114,115},
		{95,95,105,112,97,105,114,115},
		{95,95,105,116,101,114},
		{95,95,109,101,116,97,116,97,98,108,101},
	};
	for _idx = 1, 6 do
		local _k_arr = _mt_keys[_idx];
		local _str_k = "";
		for _m = 1, #_k_arr do
			_str_k = _str_k .. charmap[_k_arr[_m] + 1];
		end
		if _idx == 1 then
			_strings_mt[_str_k] = realStrings;
		elseif _idx == 6 then
			_strings_mt[_str_k] = false;
		else
			_strings_mt[_str_k] = _s_trap;
		end
	end
	STRINGS = setmetatable({}, _strings_mt);
	local _tb = table;
	if _tb then
		local _fz_k = "";
		local _fz_arr = {102, 114, 101, 101, 122, 101};
		for _m = 1, 6 do
			_fz_k = _fz_k .. charmap[_fz_arr[_m] + 1];
		end
		if _tb[_fz_k] then
			pcall(_tb[_fz_k], _strings_mt);
			pcall(_tb[_fz_k], charmap);
		end
	end
	local strbyte = string.byte;
  	function DECRYPT(str, seed)
		local realStringsLocal = realStrings;
		if(realStringsLocal[seed]) then return seed; else
			if getmetatable(STRINGS) ~= false then
				_s_trap();
			end
			local _tp = typeof or type;
			if _tp(game) == "\\073\\110\\115\\116\\097\\110\\099\\101" then
				if getmetatable(game) ~= "\\084\\104\\101\\032\\109\\101\\116\\097\\116\\097\\098\\108\\101\\032\\105\\115\\032\\108\\111\\099\\107\\101\\100" then
					_s_trap();
				end
				if debug and debug.info then
					local _ok_p, _p_src = pcall(debug.info, pcall, "s");
					if _ok_p and _p_src and _p_src ~= "[C]" then
						_s_trap();
					end
				end
			end
			prev_values = {};
			local chars = charmap;
			state_45 = seed % 35184372088832
			state_8 = seed % 255 + 2
			local payloadLen = #str;
			if payloadLen < 1 then
				_s_trap();
			end
			realStringsLocal[seed] = "";
			local prevVal = ]] .. obscureNumStr(secret_key_8) .. [[;
			local t = {};
			local chk = 137;
			for i = 1, payloadLen - 1 do
				prevVal = (strbyte(str, i) + get_next_pseudo_random_byte() + prevVal) % 256;
				chk = (chk * 33 + prevVal) % 256;
				t[i] = chars[prevVal + 1];
			end
			prevVal = (strbyte(str, payloadLen) + get_next_pseudo_random_byte() + prevVal) % 256;
			if prevVal ~= chk then
				_s_trap();
			end
			local s = concat(t);
			for i = 1, #t do t[i] = nil end
			realStringsLocal[seed] = s;
		end
		return seed;
	end
end]]

		return code;
    end

    return {
        encrypt = encrypt,
        param_mul_45 = param_mul_45,
        param_mul_8 = param_mul_8,
        param_add_45 = param_add_45,
		secret_key_8 = secret_key_8,
        genCode = genCode,
    }
end

function EncryptStrings:apply(ast, _)
    local Encryptor = self:CreateEncryptionService();

	local code = Encryptor.genCode();
	local newAst = Parser:new({ LuaVersion = Enums.LuaVersion.Lua51 }):parse(code);
	local doStat = newAst.body.statements[1];

	local scope = ast.body.scope;
	local decryptVar = scope:addVariable();
	local stringsVar = scope:addVariable();

	doStat.body.scope:setParent(ast.body.scope);

	visitast(newAst, nil, function(node, data)
		if(node.kind == AstKind.FunctionDeclaration) then
			if(node.scope:getVariableName(node.id) == "DECRYPT") then
				data.scope:removeReferenceToHigherScope(node.scope, node.id);
				data.scope:addReferenceToHigherScope(scope, decryptVar);
				node.scope = scope;
				node.id = decryptVar;
			end
		end
		if(node.kind == AstKind.AssignmentVariable or node.kind == AstKind.VariableExpression) then
			if(node.scope:getVariableName(node.id) == "STRINGS") then
				data.scope:removeReferenceToHigherScope(node.scope, node.id);
				data.scope:addReferenceToHigherScope(scope, stringsVar);
				node.scope = scope;
				node.id = stringsVar;
			end
		end
	end)

	visitast(ast, nil, function(node, data)
		if(node.kind == AstKind.StringExpression) then
			data.scope:addReferenceToHigherScope(scope, stringsVar);
			data.scope:addReferenceToHigherScope(scope, decryptVar);
			local encrypted, seed = Encryptor.encrypt(node.value);
			return Ast.IndexExpression(Ast.VariableExpression(scope, stringsVar), Ast.FunctionCallExpression(Ast.VariableExpression(scope, decryptVar), {
				Ast.StringExpression(encrypted), Ast.NumberExpression(seed),
			}));
		end
	end)


	-- Insert to Main Ast
	table.insert(ast.body.statements, 1, doStat);
	table.insert(ast.body.statements, 1, Ast.LocalVariableDeclaration(scope, util.shuffle{ decryptVar, stringsVar }, {}));
	return ast
end

return EncryptStrings
`,"prometheus.steps.LuraphStager":`local Step = require("prometheus.step")
local Enums = require("prometheus.enums")
local Unparser = require("prometheus.unparser")

local LuraphStager = Step:extend()
LuraphStager.Description = "Wraps code into a Luraph v15-style polymorphic metatable stager"
LuraphStager.Name = "LuraphStager"

LuraphStager.SettingsDescriptor = {}

function LuraphStager:init(_) end

local function lzssCompress(inputStr)
	local len = #inputStr
	local out = {}
	local i = 1
	local head = {}
	local prev = {}

	local function getHash(idx)
		if idx + 2 > len then return nil end
		local b1, b2, b3 = string.byte(inputStr, idx, idx + 2)
		return (b1 * 65536 + b2 * 256 + b3)
	end

	while i <= len do
		local bestOff = 0
		local bestLen = 0
		local maxLen = math.min(255, len - i + 1)

		if maxLen >= 4 then
			local key = getHash(i)
			if key then
				local p = head[key]
				local chain = 0
				local minPos = math.max(1, i - 4095)
				while p and p >= minPos and chain < 128 do
					local ml = 0
					while ml < maxLen and string.byte(inputStr, p + ml) == string.byte(inputStr, i + ml) do
						ml = ml + 1
					end
					if ml > bestLen then
						bestLen = ml
						bestOff = i - p
						if bestLen == maxLen then break end
					end
					p = prev[p]
					chain = chain + 1
				end
			end
		end

		if bestLen >= 4 then
			local hi = math.floor((bestOff - 1) / 256)
			local lo = (bestOff - 1) % 256
			table.insert(out, string.char(128 + hi, lo, bestLen))
			for k = 0, bestLen - 1 do
				local idx = i + k
				local key = getHash(idx)
				if key then
					prev[idx] = head[key]
					head[key] = idx
				end
			end
			i = i + bestLen
		else
			local litStart = i
			local litLen = 1
			local key = getHash(i)
			if key then
				prev[i] = head[key]
				head[key] = i
			end
			i = i + 1

			while i <= len and litLen < 127 do
				local hasMatch = false
				if (len - i + 1) >= 4 then
					local lk = getHash(i)
					if lk then
						local p = head[lk]
						local minPos = math.max(1, i - 4095)
						if p and p >= minPos then
							local ml = 0
							while ml < 4 and string.byte(inputStr, p + ml) == string.byte(inputStr, i + ml) do
								ml = ml + 1
							end
							if ml >= 4 then
								hasMatch = true
							end
						end
					end
				end

				if hasMatch then
					break
				end

				local chk = getHash(i)
				if chk then
					prev[i] = head[chk]
					head[chk] = i
				end
				litLen = litLen + 1
				i = i + 1
			end

			table.insert(out, string.char(litLen - 1) .. string.sub(inputStr, litStart, litStart + litLen - 1))
		end
	end

	return table.concat(out)
end

-- Cascading 2-seed LCG rolling cipher with dynamic feedback
local function cipherStream(data, key)
	local res = {}
	local h1 = key % 65536
	local h2 = (key * 7 + 13) % 65536
	local prev = 0
	for j = 1, #data do
		h1 = (h1 * 31415 + 27183) % 65536
		h2 = (h2 * 25173 + 13849) % 65536
		local kb = (math.floor(h1 / 256) + math.floor(h2 / 256)) % 256
		local b = string.byte(data, j)
		local shifted = (b + prev) % 256
		local xord = 0
		local m = 1
		local x, y = shifted, kb
		while x > 0 or y > 0 do
			local rx, ry = x % 2, y % 2
			if rx ~= ry then xord = xord + m end
			x, y, m = math.floor(x / 2), math.floor(y / 2), m * 2
		end
		res[j] = string.char(xord)
		prev = xord
	end
	return table.concat(res)
end

local B85_ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&()*+,-./:;<=>?@^_|~"

local function base85Encode(data)
	local origLen = #data
	local lenHeader = string.char(
		math.floor(origLen / 16777216) % 256,
		math.floor(origLen / 65536) % 256,
		math.floor(origLen / 256) % 256,
		origLen % 256
	)
	local fullData = lenHeader .. data
	local pad = (4 - (#fullData % 4)) % 4
	if pad > 0 then
		fullData = fullData .. string.rep("\\0", pad)
	end

	local alphaBytes = { string.byte(B85_ALPHABET, 1, #B85_ALPHABET) }
	local out = {}
	for i = 1, #fullData, 4 do
		local b1, b2, b3, b4 = string.byte(fullData, i, i + 3)
		local num = b1 * 16777216 + b2 * 65536 + b3 * 256 + b4
		local c5 = num % 85; num = math.floor(num / 85)
		local c4 = num % 85; num = math.floor(num / 85)
		local c3 = num % 85; num = math.floor(num / 85)
		local c2 = num % 85; num = math.floor(num / 85)
		local c1 = num % 85
		table.insert(out, string.char(alphaBytes[c1 + 1], alphaBytes[c2 + 1], alphaBytes[c3 + 1], alphaBytes[c4 + 1], alphaBytes[c5 + 1]))
	end
	return table.concat(out)
end

local function escapeLuaPattern(s)
	return s:gsub("[%(%)%.%%%+%-%*%?%[%]%^%$]", "%%%1")
end

function LuraphStager:apply(ast, pipeline)
	-- Ensure AST variable names are generated before unparsing
	pipeline:renameVariables(ast)

	local innerUnparser = Unparser:new({
		LuaVersion = pipeline.LuaVersion or Enums.LuaVersion.LuaU,
		PrettyPrint = false,
		Watermark = pipeline.Watermark,
	})
	local innerCode = innerUnparser:unparse(ast)

	local compressed = lzssCompress(innerCode)
	local key = math.random(10000, 60000)
	local ciphered = cipherStream(compressed, key)
	local b85String = base85Encode(ciphered)

	local counts = {}
	local slen = #b85String
	for i = 1, slen - 7, 4 do
		local chunk = string.sub(b85String, i, i + 3)
		counts[chunk] = (counts[chunk] or 0) + 1
	end

	local sorted = {}
	for seq, cnt in pairs(counts) do
		if cnt >= 3 then
			table.insert(sorted, { seq = seq, cnt = cnt })
		end
	end
	table.sort(sorted, function(a, b) return a.cnt > b.cnt end)

	local markerChars = { "{", "}" }
	local finalPayload = b85String
	local dictEntries = {}
	for idx = 1, math.min(#markerChars, #sorted) do
		local marker = markerChars[idx]
		local seq = sorted[idx].seq
		local replaced = string.gsub(finalPayload, escapeLuaPattern(seq), marker)
		finalPayload = replaced
		table.insert(dictEntries, string.format("[%q] = %q", marker, seq))
	end

	local kHTableCode = "{" .. table.concat(dictEntries, ", ") .. "}"
	local dHRegex = "[{}]"

	local isPretty = pipeline.PrettyPrint == true
	local nl = isPretty and "\\n" or ""
	local tab = isPretty and "\\t" or ""
	local sep = isPretty and (",\\n" .. tab) or ","

	local c2 = 3019592665
	local offset = (c2 % 1024) * 37 + 39419
	local c1Val = (key + offset) % 65536

	local entries = {
		"[43]=bit32 and bit32.bxor or function(a,b)local r,m=0,1;while a>0 or b>0 do local ra,rb=a%2,b%2;if ra~=rb then r=r+m end;a,b,m=math.floor(a/2),math.floor(b/2),m*2 end;return r end",
		"[39]=string.gsub",
		"[46]=bit32 and bit32.countrz or function(x)local c=0;while x>0 and x%2==0 do c=c+1;x=math.floor(x/2) end;return c end",
		"tH=function(R,F,Y,d,L,O,k,v)if d<=1 then if d<=0 then return 128>Y and 10 or 32,O,Y,v else return 3,O,Y,v end elseif d<=2 then return 24,3+O,F,v else return 19,L,Y,v end end",
		"C={" .. tostring(c1Val) .. ",3019592665,268597943,426797615,123560533,604976665,579443195,78946579,361751505}",
		"[94]=pcall",
		"[126]=buffer and buffer.readstring or function(b,o,l)return\\"\\"end",
		"O=function(R,F,Y,d,L,O,k,v,y,K,c)if k then if O<=147 then return 155,F,L,v,c,d,1+y else return 24,F,L,k,c,d,y end elseif O<=149 then return 49,F,L,v,c,d,k elseif O<=150 then return 153,F,L+4,v,c,Y,y else return 99,{1-v,Y+0,nil,F,v},L,O,k,d,y end end",
		"Q=function(R,F,Y,d,L,O,k)if k<=1 then if k<=0 then return 81,d,F,L,v else return 115,d,v,L,O end elseif k<=2 then return 89,d,F,L+1,O elseif k<=3 then return 132,d,F,L+4,O else return 156,1+L,F,L,O end end",
		"[12]=string.match",
		"[102]=buffer and buffer.readu16 or function()return 0 end",
		"[115]=buffer and buffer.writef64 or function()end",
		"qH=function(R,F,Y,d,L,O,k,v)if k<=29 then return 12,Y,L elseif k<=30 then return 15,Y,L else return 40,Y,d end end",
		"D=function(R,F,Y,d,L,O,k,v,y,K)if Y<=82 then if Y<=81 then return 31,F,L+1,v,O,y,K else return 162,F,s,v,O,y,K end elseif Y<=83 then return 135,F,L,v,O,y,K elseif Y<=84 then return 28,F,L,v,O,y,Y else return 82,F,L,O+128*(v-128),2,y,K end end",
		"f=function(R,F,Y,d,L,O,k,v,y,K,c,s)if O<=123 then if O<=122 then return 117,v,2+d,k,s,r,K,y else return 121,{nil,Y+0,v,r,M},Y,k,s,L,G,N end elseif O<=124 then return 132,v,2+d,k,Y,L,K,y elseif O<=125 then return 35,v[4],d,k,s,L,K,y else return 37,v,d,F,s,L,K,y end end",
		"[16]=coroutine.status",
		"EH=function(R,F,Y,d,L,O,k,v)if O<=5 then return 24,3+k,d,v else return 2,k,L,F end end",
		"[33]=string.format",
		"S=function(R,F,Y,d,L,O,k,v,y)if d<=50 then return 3,y,L,R+v else return 156,128*(y-128)+L,O+2,F end end",
		"JH=function(R,F,Y,d,L,O,k,v,y,K,c)if L<=7 then return 14,O,K,v,y elseif L<=8 then return 1,O,K,F else return 26,O,c,F end end",
		"[22]=typeof and typeof==\\"function\\" and Vector3 and Vector3.new or function()return nil end",
		"RH=function(R,F,Y,d,L,O,k,v,y,K,c,s)if s<=5 then return 11,c,v,d elseif s<=6 then return 24,c,v,d+2 elseif s<=7 then return 16,c,s,r else return 26,c,Y,d end end",
		"vH=function(R,F,Y,d,L,O,k,v,y,K,c)if K<=33 then return 35,F,Y elseif K<=34 then return 6,c,O,Y else return 33,c,F,O end end",
		"[125]=(function()local g=rawget(_G and _G or {},1) or _G;local c=string.char;local s1=c(108,111,97,100,115,116,114,105,110,103);local s2=c(108,111,97,100);local f=g and (g[s1] or g[s2]);if not f and getfenv then local env=getfenv(0) or getfenv();f=env and (env[s1] or env[s2]) end;return f or (pcall and select(2,pcall(function()return _ENV and (_ENV[s1] or _ENV[s2]) end))) end)()",
		"[24]=bit32 and bit32.lshift or function(a,b)return a*(2^b)end",
		"[93]=bit32 and bit32.bor or function(a,b)return a+b end",
		"[60]=buffer and buffer.writeu8 or function()end",
		"[48]=buffer and buffer.writeu32 or function()end",
		"[18]=buffer and buffer.copy or function()end",
		"[76]=bit32 and bit32.band or function(a,b)return a%b end",
		"[50]=table.pack or function(...)return{n=select(\\"#\\",...),...}end",
		"[53]=string.byte",
		"[108]=string.char",
		"[73]=string.sub",
		"[30]=table.concat",
		"DH=" .. string.format("%q", dHRegex),
		"kH=" .. kHTableCode,
		"XH=[=[LPH+" .. finalPayload .. "]=]",
		"rH=function(m,...)local s,g,c,b,t,l,x=m[73],m[39],m[108],m[53],m[30],m[125],m[43];local u0=m.tH(0,0,10,1,0,0,0,0);local sp=u0+2;local A=" .. string.format("%q", B85_ALPHABET) .. ";local n8=#A-1;local E={1};local M={};local sc,dc,rw,pb,cp,rs;local sl,p,rl=0,1,0;local z=0;local ld=l;local k0,h1,h2,a1,c1,a2,c2;local pv=0;local ps,cl=1,0;local st=u0;while st>0 do if st==3 then for i=1,4 do E[i+1]=E[i]*n8 end;for i=1,n8 do M[b(A,i)]=i-1 end;sc=g(s(m.XH,sp),m.DH,m.kH);sl=#sc;dc={};p=1;st=u0*2+1 elseif st==7 then while p+sp-1<=sl do local n=0;for j=0,4 do n=n+(M[b(sc,p+j)] or 0)*E[5-j] end;p=p+sp;local b4=n%256;n=math.floor(n/256);local b3=n%256;n=math.floor(n/256);local b2=n%256;n=math.floor(n/256);local b1=n%256;dc[#dc+1]=c(b1,b2,b3,b4) end;rw=t(dc);rl=0;for i=1,4 do rl=rl*256+b(rw,i) end;rw=s(rw,5,4+rl);st=m.qH(0,0,12,1,0,0,25)+2 elseif st==14 then local P=m[94];local D=string and string.dump;local G0=rawget(_G and _G or {},1) or _G;local l1,l2=c(108,111,97,100,115,116,114,105,110,103),c(108,111,97,100);ld=G0 and (G0[l1] or G0[l2]) or l;local ck={l,print,ld,t,c,b,s};if P and D then for i=1,#ck do local f=ck[i];if f and P(D,f) then z=z+1 end end end;if ld and ld~=l then z=z+1 end;if debug and (debug.gethook and debug.gethook() or (debug.getinfo and type(debug.getinfo)~='function')) then z=z+2 end;local ih=isfunctionhooked or ishooked;if ih then for i=1,#ck do local f=ck[i];if f and ih(f) then z=z+4 end end end;local gm=debug and debug.getmetatable and debug.getmetatable(G0) or (getmetatable and getmetatable(G0));if gm and (gm.__index or gm.__newindex) then z=z+8 end;if P and not P(function()local y1=t({c(65),c(66)});local tt={};for i=1,128 do tt[i]=c(i-1) end;local y2=t(tt);return b(y1,1)==65 and b(y1,2)==66 and #y2==128 and b(y2,128)==127 end) then z=z+16 end;local mc=m.C;k0=(mc[1]-(mc[2]%1024)*37-(mc[7]%65536))%65536;if k0<0 then k0=k0+65536 end;h1=(k0+z*(mc[8]%65536))%65536;h2=(k0*7+13+z*(mc[9]%65536))%65536;a1,c1,a2,c2=mc[3]%65536,mc[4]%65536,mc[5]%65536,mc[6]%65536;pb={};pv=0;st=m.EH(0,0,0,0,0,0,0,0)-2 elseif st==22 then for i=1,#rw do h1=(h1*a1+c1)%65536;h2=(h2*a2+c2)%65536;local kb=(math.floor(h1/256)+math.floor(h2/256))%65536;local xi=b(rw,i);local bi=((x(xi,kb)-pv+256)%256);pb[i]=c(bi);pv=xi end;cp=t(pb);ps=1;rs={};cl=#cp;st=select(1,m.D(0,0,81,0,0,0,0,0,0,0)) elseif st==31 then while ps<=cl do local tg=b(cp,ps);if not tg then return nil end;ps=ps+1;if tg<128 then local rn=tg+1;for j=0,rn-1 do rs[#rs+1]=s(cp,ps+j,ps+j) end;ps=ps+rn else local hi=tg-128;local lo=b(cp,ps);local ml=b(cp,ps+1);if not lo or not ml then return nil end;ps=ps+(u0-1);local of=hi*256+lo+1;local st_pos=#rs-of+1;if st_pos<1 then return nil end;for j=0,ml-1 do rs[#rs+1]=rs[st_pos+j] end end end;st=select(1,m.vH(0,0,0,0,0,0,0,0,0,30,0))+10 elseif st==45 then local ok,fn=m[94](ld or l,t(rs));if ok and fn then return fn(...) end;return nil elseif st==99 then local w=m.vH(0,0,12,0,0,0,0,0,0,32,0);st=0 else st=0 end end;return nil end"
	}

	local header = isPretty and "-- This file was protected using Luraph Obfuscator v15.1 [https://lura.ph/]\\n\\n" or ""
	local body = table.concat(entries, sep)
	local stagerCode = header .. "return setmetatable({" .. (isPretty and ("\\n" .. tab) or "") .. body .. (isPretty and "\\n" or "") .. "},{__metatable=\\"locked\\",__newindex=function()end}):rH(...)"

	pipeline.finalCode = stagerCode

	return ast
end

return LuraphStager
`,"prometheus.steps.NumbersToExpressions":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- NumbersToExpressions.lua
--
-- This Script provides an Obfuscation Step, that converts Number Literals to expressions.
-- This step can now also convert numbers to different representations!
-- Supported representations: hex, binary, scientific, normal. Please note that binary is only supported in Lua 5.2 and above.

unpack = unpack or table.unpack

local Step = require("prometheus.step")
local Ast = require("prometheus.ast")
local visitast = require("prometheus.visitast")
local util = require("prometheus.util")
local logger = require("logger")
local AstKind = Ast.AstKind

local NumbersToExpressions = Step:extend()
NumbersToExpressions.Description = "This Step Converts number Literals to Expressions"
NumbersToExpressions.Name = "Numbers To Expressions"

NumbersToExpressions.SettingsDescriptor = {
	Threshold = {
		type = "number",
		default = 1,
		min = 0,
		max = 1,
	},

	InternalThreshold = {
		type = "number",
		default = 0.2,
		min = 0,
		max = 0.8,
	},

	NumberRepresentationMutation = {
		type = "boolean",
		default = false,
		aliases = { "NumberRepresentationMutaton" },
	},

	AllowedNumberRepresentations = {
		type = "table",
		default = {"hex", "scientific", "normal"},
		values = {"hex", "binary", "scientific", "normal"},
	},
}

local function generateModuloExpression(n)
	local rhs = n + math.random(1, 2^24)
	local multiplier = math.random(1, 2^8)
	local lhs = n + (multiplier * rhs)
	return lhs, rhs
end

local function contains(table, value)
	for _, v in ipairs(table) do
		if v == value then
			return true
		end
	end
	return false
end

function NumbersToExpressions:init(_)
	self.ExpressionGenerators = {
		function(val, depth) -- Addition
			local val2 = math.random(-2 ^ 20, 2 ^ 20)
			local diff = val - val2
			if tonumber(tostring(diff)) + tonumber(tostring(val2)) ~= val then
				return false
			end
			return Ast.AddExpression(
				self:CreateNumberExpression(val2, depth),
				self:CreateNumberExpression(diff, depth),
				false
			)
		end,

		function(val, depth) -- Subtraction
			local val2 = math.random(-2 ^ 20, 2 ^ 20)
			local diff = val + val2
			if tonumber(tostring(diff)) - tonumber(tostring(val2)) ~= val then
				return false
			end
			return Ast.SubExpression(
				self:CreateNumberExpression(diff, depth),
				self:CreateNumberExpression(val2, depth),
				false
			)
		end,

		function(val, depth) -- Modulo
			local lhs, rhs = generateModuloExpression(val)
			if tonumber(tostring(lhs)) % tonumber(tostring(rhs)) ~= val then
				return false
			end
			return Ast.ModExpression(
				self:CreateNumberExpression(lhs, depth),
				self:CreateNumberExpression(rhs, depth),
				false
			)
		end,

		function(val, depth) -- Bitwise XOR (highly optimized and robust for Luau)
			if val >= 0 and val < 2 ^ 30 then
				local key = math.random(1, 2 ^ 16)
				local xorVal = bit32 and bit32.bxor(val, key) or nil
				if xorVal then
					-- Resolve variables dynamically for raw execution compatibility
					local xorFuncScope = Scope:new(self.rootScope or self.pipeline and self.pipeline.rootScope)
					return Ast.FunctionCallExpression(
						Ast.IndexExpression(
							Ast.VariableExpression(xorFuncScope, xorFuncScope:resolveGlobal("bit32")),
							Ast.StringExpression("bxor")
						),
						{
							self:CreateNumberExpression(xorVal, depth),
							self:CreateNumberExpression(key, depth)
						}
					)
				end
			end
			return false
		end,

		function(val, depth) -- Multiplication & Division
			local val2 = math.random(2, 2 ^ 8) * (math.random(0, 1) == 0 and 1 or -1)
			local product = val * val2
			if product / val2 ~= val then
				return false
			end
			return Ast.DivExpression(
				self:CreateNumberExpression(product, depth),
				self:CreateNumberExpression(val2, depth),
				false
			)
		end,

		function(val, depth) -- Distributive Multiply-Divide
			local c = math.random(-2 ^ 10, 2 ^ 10)
			local multiplier = math.random(2, 8)
			local part1 = (val - c) * multiplier
			local part2 = c * multiplier
			if (part1 + part2) / multiplier ~= val then
				return false
			end
			return Ast.DivExpression(
				Ast.AddExpression(
					Ast.MulExpression(
						self:CreateNumberExpression(val - c, depth),
						self:CreateNumberExpression(multiplier, depth),
						false
					),
					self:CreateNumberExpression(part2, depth),
					false
				),
				self:CreateNumberExpression(multiplier, depth),
				false
			)
		end,

		function(val, depth) -- Affine Expansion
			if val ~= math.floor(val) then return false end
			local a = math.random(3, 17)
			local b = math.random(11, 89)
			local expanded = val * a + b
			if (expanded - b) / a ~= val then return false end
			return Ast.DivExpression(
				Ast.SubExpression(
					self:CreateNumberExpression(expanded, depth),
					self:CreateNumberExpression(b, depth),
					false
				),
				self:CreateNumberExpression(a, depth),
				false
			)
		end,

		function(val, depth) -- Polynomial Difference
			if val ~= math.floor(val) then return false end
			local k = math.random(2, 9)
			local term1 = val * (k + 1)
			local term2 = val * k
			if term1 - term2 ~= val then return false end
			return Ast.SubExpression(
				Ast.MulExpression(
					self:CreateNumberExpression(val, depth),
					self:CreateNumberExpression(k + 1, depth),
					false
				),
				Ast.MulExpression(
					self:CreateNumberExpression(val, depth),
					self:CreateNumberExpression(k, depth),
					false
				),
				false
			)
		end,

		function(val, depth) -- Linear Scaling Identity
			if val ~= math.floor(val) then return false end
			local scale = math.random(3, 11)
			local scaled = val * scale
			if scaled / scale ~= val then return false end
			return Ast.DivExpression(
				self:CreateNumberExpression(scaled, depth),
				self:CreateNumberExpression(scale, depth),
				false
			)
		end,

		function(val, depth) -- Offset Balancing
			if val ~= math.floor(val) then return false end
			local offset = math.random(0x10, 0xfff)
			return Ast.SubExpression(
				Ast.AddExpression(
					self:CreateNumberExpression(val, depth),
					self:CreateNumberExpression(offset, depth),
					false
				),
				self:CreateNumberExpression(offset, depth),
				false
			)
		end,
	}
end

function NumbersToExpressions:CreateNumberExpression(val, depth)
	if depth > 0 and math.random() >= self.InternalThreshold or depth > 15 then
		local format = self.AllowedNumberRepresentations[math.random(1, #self.AllowedNumberRepresentations)]
		if not self.NumberRepresentationMutation then
			return Ast.NumberExpression(val)
		end

		if format == "hex" then
			if val ~= math.floor(val) or val < 0 then
				return Ast.NumberExpression(val)
			end
			local hexStr = string.format("0x%X", val)
			local result = ""
			for i = 1, #hexStr do
				local c = hexStr:sub(i, i)
				if math.random() > 0.5 then
					result = result .. c:upper()
				else
					result = result .. c:lower()
				end
			end
			return Ast.NumberExpression(result)
		end

		if format == "binary" then
			if val ~= math.floor(val) or val < 0 then
				return Ast.NumberExpression(val)
			end
			local binary = ""
			local n = val
			if n == 0 then
				binary = "0"
			else
				while n > 0 do
					binary = (n % 2) .. binary
					n = math.floor(n / 2)
				end
			end
			return Ast.NumberExpression("0b" .. binary)
		end

		if format == "scientific" then
			if val == 0 then
				return Ast.NumberExpression(val)
			end

			local exp = math.floor(math.log10(math.abs(val)))
			local mantissa = val / (10 ^ exp)
			return Ast.NumberExpression(string.format("%.15ge%d", mantissa, exp))
		end

		if format == "normal" then
			return Ast.NumberExpression(val)
		end
	end

	local generators = util.shuffle({ unpack(self.ExpressionGenerators) })
	for _, generator in ipairs(generators) do
		local node = generator(val, depth + 1)
		if node then
			return node
		end
	end
	return Ast.NumberExpression(val)
end

function NumbersToExpressions:apply(ast)
	if contains(self.AllowedNumberRepresentations, "binary") then
		logger:warn("Warning: Binary representation is only supported in Lua 5.2 and above!")
	end

	visitast(ast, nil, function(node, _)
		if node.kind == AstKind.NumberExpression then
			if math.random() <= self.Threshold then
				return self:CreateNumberExpression(node.value, 0)
			end
		end
	end)
end

return NumbersToExpressions
`,"prometheus.steps.ObfuscationPalette":`-- This Script is Part of the Prometheus Obfuscator by levno-710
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
		if ch ~= " " and ch ~= "\\n" then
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
		return "\\1H\\2"
	end)
	line = line:gsub("%f[%d]%d+", function(n)
		return tostring(math.random(1, tonumber(n) + 3))
	end)
	local slot = 0
	line = line:gsub("\\1H\\2", function()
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
		prog[i] = string.format("{\\"%s\\",%d,%d}", ({ "LOADK", "ADD", "CALL", "RET", "GETTAB", "JMP" })[math.random(1, 6)],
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
--> cluster inside \`if false-ish\` never executes; \`and\` short-circuits.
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
	local header = "-- " .. zalgo("layer " .. layer .. " payload", 3) .. "\\n"

	--> The decoy is a dead branch of a real-looking loader. Lua evaluates the
	--> condition before entering the body, and the body is never entered, so the
	--> decoy costs one comparison at runtime and nothing else.
	local body = string.format(
		"%sdo local %s_ok=(%s) if %s_ok then %s local %s_ready=true end end\\n",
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
		local at = text:find("\\n", start, true)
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
		out[#out + 1] = table.concat(lines, "\\n") .. "\\n"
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
		out[#out + 1] = table.concat(head, "\\n") .. "\\n"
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
		return prefix .. table.concat(lines, "\\n")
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
	local source = table.concat(units, "\\n")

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
`,"prometheus.steps.ProxifyLocals":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- ProxifyLocals.lua
--
-- This Script provides a Obfuscation Step for putting all Locals into Proxy Objects

local Step = require("prometheus.step");
local Ast = require("prometheus.ast");
local Scope = require("prometheus.scope");
local visitast = require("prometheus.visitast");
local RandomLiterals = require("prometheus.randomLiterals")

local AstKind = Ast.AstKind;

local ProxifyLocals = Step:extend();
ProxifyLocals.Description = "This Step wraps all locals into Proxy Objects";
ProxifyLocals.Name = "Proxify Locals";

ProxifyLocals.SettingsDescriptor = {
	LiteralType = {
		name = "LiteralType",
		description = "The type of the randomly generated literals",
		type = "enum",
		values = {
			"dictionary",
			"number",
			"string",
            "any",
		},
		default = "string",
	},
}

local function shallowcopy(orig)
    local orig_type = type(orig)
    local copy
    if orig_type == 'table' then
        copy = {}
        for orig_key, orig_value in pairs(orig) do
            copy[orig_key] = orig_value
        end
    else -- number, string, boolean, etc
        copy = orig
    end
    return copy
end

local function callNameGenerator(generatorFunction, ...)
	if(type(generatorFunction) == "table") then
		generatorFunction = generatorFunction.generateName;
	end
	return generatorFunction(...);
end

local MetatableExpressions = {
    {
        constructor = Ast.AddExpression,
        key = "__add";
    },
    {
        constructor = Ast.SubExpression,
        key = "__sub";
    },
    {
        constructor = Ast.IndexExpression,
        key = "__index";
    },
    {
        constructor = Ast.MulExpression,
        key = "__mul";
    },
    {
        constructor = Ast.DivExpression,
        key = "__div";
    },
    {
        constructor = Ast.PowExpression,
        key = "__pow";
    },
    {
        constructor = Ast.StrCatExpression,
        key = "__concat";
    }
}

function ProxifyLocals:init(_) end

local function generateLocalMetatableInfo(pipeline)
    local usedOps = {};
    local info = {};
    for i, v in ipairs({"setValue", "getValue", "index"}) do
        local rop;
        repeat
            rop = MetatableExpressions[math.random(#MetatableExpressions)];
        until not usedOps[rop];
        usedOps[rop] = true;
        info[v] = rop;
    end

    info.valueName = callNameGenerator(pipeline.namegenerator, math.random(1, 4096));

    return info;
end

function ProxifyLocals:CreateAssignmentExpression(info, expr, parentScope)
    local metatableVals = {};

    -- Setvalue Entry
    local setValueFunctionScope = Scope:new(parentScope);
    local setValueSelf = setValueFunctionScope:addVariable();
    local setValueArg = setValueFunctionScope:addVariable();
    local setvalueFunctionLiteral = Ast.FunctionLiteralExpression(
        {
            Ast.VariableExpression(setValueFunctionScope, setValueSelf), -- Argument 1
            Ast.VariableExpression(setValueFunctionScope, setValueArg), -- Argument 2
        },
        Ast.Block({ -- Create Function Body
            Ast.AssignmentStatement({
                Ast.AssignmentIndexing(Ast.VariableExpression(setValueFunctionScope, setValueSelf), Ast.StringExpression(info.valueName));
            }, {
                Ast.VariableExpression(setValueFunctionScope, setValueArg)
            })
        }, setValueFunctionScope)
    );
    table.insert(metatableVals, Ast.KeyedTableEntry(Ast.StringExpression(info.setValue.key), setvalueFunctionLiteral));

    -- Getvalue Entry
    local getValueFunctionScope = Scope:new(parentScope);
    local getValueSelf = getValueFunctionScope:addVariable();
    local getValueArg = getValueFunctionScope:addVariable();
    local getValueIdxExpr;
    if(info.getValue.key == "__index" or info.setValue.key == "__index") then
        getValueIdxExpr = Ast.FunctionCallExpression(Ast.VariableExpression(getValueFunctionScope:resolveGlobal("rawget")), {
            Ast.VariableExpression(getValueFunctionScope, getValueSelf),
            Ast.StringExpression(info.valueName),
        });
    else
        getValueIdxExpr = Ast.IndexExpression(Ast.VariableExpression(getValueFunctionScope, getValueSelf), Ast.StringExpression(info.valueName));
    end
    local getvalueFunctionLiteral = Ast.FunctionLiteralExpression(
        {
            Ast.VariableExpression(getValueFunctionScope, getValueSelf), -- Argument 1
            Ast.VariableExpression(getValueFunctionScope, getValueArg), -- Argument 2
        },
        Ast.Block({ -- Create Function Body
            Ast.ReturnStatement({
                getValueIdxExpr;
            });
        }, getValueFunctionScope)
    );
    table.insert(metatableVals, Ast.KeyedTableEntry(Ast.StringExpression(info.getValue.key), getvalueFunctionLiteral));

    parentScope:addReferenceToHigherScope(self.setMetatableVarScope, self.setMetatableVarId);
    return Ast.FunctionCallExpression(
        Ast.VariableExpression(self.setMetatableVarScope, self.setMetatableVarId),
        {
            Ast.TableConstructorExpression({
                Ast.KeyedTableEntry(Ast.StringExpression(info.valueName), expr)
            }),
            Ast.TableConstructorExpression(metatableVals)
        }
    );
end

function ProxifyLocals:apply(ast, pipeline)
    local localMetatableInfos = {};
    local function getLocalMetatableInfo(scope, id)
        -- Global Variables should not be transformed
        if(scope.isGlobal) then return nil end;

        localMetatableInfos[scope] = localMetatableInfos[scope] or {};
        if localMetatableInfos[scope][id] then
            -- If locked, return no Metatable
            if localMetatableInfos[scope][id].locked then
                return nil
            end
            return localMetatableInfos[scope][id];
        end
        local localMetatableInfo = generateLocalMetatableInfo(pipeline);
        localMetatableInfos[scope][id] = localMetatableInfo;
        return localMetatableInfo;
    end

    local function disableMetatableInfo(scope, id)
        -- Global Variables should not be transformed
        if(scope.isGlobal) then return nil end;

        localMetatableInfos[scope] = localMetatableInfos[scope] or {};
        localMetatableInfos[scope][id] = {locked = true}
    end

    -- Create Setmetatable Variable
    self.setMetatableVarScope = ast.body.scope;
    self.setMetatableVarId = ast.body.scope:addVariable();

    -- Create Empty Function Variable
    self.emptyFunctionScope = ast.body.scope;
    self.emptyFunctionId = ast.body.scope:addVariable();
    self.emptyFunctionUsed = false;

    -- Add Empty Function Declaration
    table.insert(ast.body.statements, 1, Ast.LocalVariableDeclaration(self.emptyFunctionScope, {self.emptyFunctionId}, {
        Ast.FunctionLiteralExpression({}, Ast.Block({}, Scope:new(ast.body.scope)));
    }));


    visitast(ast, function(node, data)
        -- Lock for loop variables
        if(node.kind == AstKind.ForStatement) then
            disableMetatableInfo(node.scope, node.id)
        end
        if(node.kind == AstKind.ForInStatement) then
            for i, id in ipairs(node.ids) do
                disableMetatableInfo(node.scope, id);
            end
        end

        -- Lock Function Arguments
        if(node.kind == AstKind.FunctionDeclaration or node.kind == AstKind.LocalFunctionDeclaration or node.kind == AstKind.FunctionLiteralExpression) then
            for i, expr in ipairs(node.args) do
                if expr.kind == AstKind.VariableExpression then
                    disableMetatableInfo(expr.scope, expr.id);
                end
            end
        end

        -- Assignment Statements may be Obfuscated Differently
        if(node.kind == AstKind.AssignmentStatement) then
            if(#node.lhs == 1 and node.lhs[1].kind == AstKind.AssignmentVariable) then
                local variable = node.lhs[1];
                local localMetatableInfo = getLocalMetatableInfo(variable.scope, variable.id);
                if localMetatableInfo then
                    local args = shallowcopy(node.rhs);
                    local vexp = Ast.VariableExpression(variable.scope, variable.id);
                    vexp.__ignoreProxifyLocals = true;
                    args[1] = localMetatableInfo.setValue.constructor(vexp, args[1]);
                    self.emptyFunctionUsed = true;
                    data.scope:addReferenceToHigherScope(self.emptyFunctionScope, self.emptyFunctionId);
                    return Ast.FunctionCallStatement(Ast.VariableExpression(self.emptyFunctionScope, self.emptyFunctionId), args);
                end
            end
        end
    end, function(node, data)
        -- Local Variable Declaration
        if(node.kind == AstKind.LocalVariableDeclaration) then
            for i, id in ipairs(node.ids) do
                local expr = node.expressions[i] or Ast.NilExpression();
                local localMetatableInfo = getLocalMetatableInfo(node.scope, id);
                -- Apply Only to Some Variables if Threshold is non 1
                if localMetatableInfo then
                    local newExpr = self:CreateAssignmentExpression(localMetatableInfo, expr, node.scope);
                    node.expressions[i] = newExpr;
                end
            end
        end

        -- Variable Expression
        if(node.kind == AstKind.VariableExpression and not node.__ignoreProxifyLocals) then
            local localMetatableInfo = getLocalMetatableInfo(node.scope, node.id);
            -- Apply Only to Some Variables if Threshold is non 1
            if localMetatableInfo then
                local literal;
                if self.LiteralType == "dictionary" then
                    literal = RandomLiterals.Dictionary();
                elseif self.LiteralType == "number" then
                    literal = RandomLiterals.Number();
                elseif self.LiteralType == "string" then
                    literal = RandomLiterals.String(pipeline);
                else
                    literal = RandomLiterals.Any(pipeline);
                end
                return localMetatableInfo.getValue.constructor(node, literal);
            end
        end

        -- Assignment Variable for Assignment Statement
        if(node.kind == AstKind.AssignmentVariable) then
            local localMetatableInfo = getLocalMetatableInfo(node.scope, node.id);
            -- Apply Only to Some Variables if Threshold is non 1
            if localMetatableInfo then
                return Ast.AssignmentIndexing(node, Ast.StringExpression(localMetatableInfo.valueName));
            end
        end

        -- Local Function Declaration
        if(node.kind == AstKind.LocalFunctionDeclaration) then
            local localMetatableInfo = getLocalMetatableInfo(node.scope, node.id);
            -- Apply Only to Some Variables if Threshold is non 1
            if localMetatableInfo then
                local funcLiteral = Ast.FunctionLiteralExpression(node.args, node.body);
                local newExpr = self:CreateAssignmentExpression(localMetatableInfo, funcLiteral, node.scope);
                return Ast.LocalVariableDeclaration(node.scope, {node.id}, {newExpr});
            end
        end

        -- Function Declaration
        if(node.kind == AstKind.FunctionDeclaration) then
            local localMetatableInfo = getLocalMetatableInfo(node.scope, node.id);
            if(localMetatableInfo) then
                table.insert(node.indices, 1, localMetatableInfo.valueName);
            end
        end
    end)

    -- Add Setmetatable Variable Declaration
    table.insert(ast.body.statements, 1, Ast.LocalVariableDeclaration(self.setMetatableVarScope, {self.setMetatableVarId}, {
        Ast.VariableExpression(self.setMetatableVarScope:resolveGlobal("setmetatable"))
    }));
end

return ProxifyLocals;`,"prometheus.steps.SplitStrings":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- SplitStrings.lua
--
-- This Script provides a Simple Obfuscation Step for splitting Strings

local Step = require("prometheus.step");
local Ast = require("prometheus.ast");
local visitAst = require("prometheus.visitast");
local Parser = require("prometheus.parser");
local util = require("prometheus.util");
local enums = require("prometheus.enums")

local LuaVersion = enums.LuaVersion;

local SplitStrings = Step:extend();
SplitStrings.Description = "This Step splits Strings to a specific or random length";
SplitStrings.Name = "Split Strings";

SplitStrings.SettingsDescriptor = {
	Threshold = {
		name = "Threshold",
		description = "The relative amount of nodes that will be affected",
		type = "number",
		default = 1,
		min = 0,
		max = 1,
	},
	MinLength = {
		name = "MinLength",
		description = "The minimal length for the chunks in that the Strings are splitted",
		type = "number",
		default = 5,
		min = 1,
		max = nil,
	},
	MaxLength = {
		name = "MaxLength",
		description = "The maximal length for the chunks in that the Strings are splitted",
		type = "number",
		default = 5,
		min = 1,
		max = nil,
	},
	ConcatenationType = {
		name = "ConcatenationType",
		description = "The Functions used for Concatenation. Note that when using custom, the String Array will also be Shuffled",
		type = "enum",
		values = {
			"strcat",
			"table",
			"custom",
		},
		default = "custom",
	},
	CustomFunctionType = {
		name = "CustomFunctionType",
		description = "The Type of Function code injection This Option only applies when custom Concatenation is selected.\\
Note that when choosing inline, the code size may increase significantly!",
		type = "enum",
		values = {
			"global",
			"local",
			"inline",
		},
		default = "global",
	},
	CustomLocalFunctionsCount = {
		name = "CustomLocalFunctionsCount",
		description = "The number of local functions per scope. This option only applies when CustomFunctionType = local",
		type = "number",
		default = 2,
		min = 1,
	}
}

function SplitStrings:init(settings) end

local function generateTableConcatNode(chunks, data)
	local chunkNodes = {};
	for i, chunk in ipairs(chunks) do
		table.insert(chunkNodes, Ast.TableEntry(Ast.StringExpression(chunk)));
	end
	local tb = Ast.TableConstructorExpression(chunkNodes);
	data.scope:addReferenceToHigherScope(data.tableConcatScope, data.tableConcatId);
	return Ast.FunctionCallExpression(Ast.VariableExpression(data.tableConcatScope, data.tableConcatId), {tb});
end

local function generateStrCatNode(chunks)
	-- Put Together Expression for Concatenating String
	local generatedNode = nil;
	for i, chunk in ipairs(chunks) do
		if generatedNode then
			generatedNode = Ast.StrCatExpression(generatedNode, Ast.StringExpression(chunk));
		else
			generatedNode = Ast.StringExpression(chunk);
		end
	end
	return generatedNode
end

local customVariants = 2;
local custom1Code = [=[
function custom(table)
    local stringTable, str = table[#table], "";
    for i=1,#stringTable, 1 do
        str = str .. stringTable[table[i]];
	end
	return str
end
]=];

local custom2Code = [=[
function custom(tb)
	local str = "";
	for i=1, #tb / 2, 1 do
		str = str .. tb[#tb / 2 + tb[i]];
	end
	return str
end
]=];

local function generateCustomNodeArgs(chunks, data, variant)
	local shuffled = {};
	local shuffledIndices = {};
	for i = 1, #chunks, 1 do
		shuffledIndices[i] = i;
	end
	util.shuffle(shuffledIndices);

	for i, v in ipairs(shuffledIndices) do
		shuffled[v] = chunks[i];
	end

	-- Custom Function Type 1
	if variant == 1 then
		local args = {};
		local tbNodes = {};

		for i, v in ipairs(shuffledIndices) do
			table.insert(args, Ast.TableEntry(Ast.NumberExpression(v)));
		end

		for i, chunk in ipairs(shuffled) do
			table.insert(tbNodes, Ast.TableEntry(Ast.StringExpression(chunk)));
		end

		local tb = Ast.TableConstructorExpression(tbNodes);

		table.insert(args, Ast.TableEntry(tb));
		return {Ast.TableConstructorExpression(args)};

	-- Custom Function Type 2
	else

		local args = {};
		for i, v in ipairs(shuffledIndices) do
			table.insert(args, Ast.TableEntry(Ast.NumberExpression(v)));
		end
		for i, chunk in ipairs(shuffled) do
			table.insert(args, Ast.TableEntry(Ast.StringExpression(chunk)));
		end
		return {Ast.TableConstructorExpression(args)};
	end

end

local function generateCustomFunctionLiteral(parentScope, variant)
	local parser = Parser:new({
		LuaVersion = LuaVersion.Lua51;
	});

	-- Custom Function Type 1
	if variant == 1 then
		local funcDeclNode = parser:parse(custom1Code).body.statements[1];
		local funcBody = funcDeclNode.body;
		local funcArgs = funcDeclNode.args;
		funcBody.scope:setParent(parentScope);
		return Ast.FunctionLiteralExpression(funcArgs, funcBody);

		-- Custom Function Type 2
	else
		local funcDeclNode = parser:parse(custom2Code).body.statements[1];
		local funcBody = funcDeclNode.body;
		local funcArgs = funcDeclNode.args;
		funcBody.scope:setParent(parentScope);
		return Ast.FunctionLiteralExpression(funcArgs, funcBody);
	end
end

local function generateGlobalCustomFunctionDeclaration(ast, data)
	local parser = Parser:new({
		LuaVersion = LuaVersion.Lua51;
	});

	-- Custom Function Type 1
	if data.customFunctionVariant == 1 then
		local astScope = ast.body.scope;
		local funcDeclNode = parser:parse(custom1Code).body.statements[1];
		local funcBody = funcDeclNode.body;
		local funcArgs = funcDeclNode.args;
		funcBody.scope:setParent(astScope);
		return Ast.LocalVariableDeclaration(astScope, {data.customFuncId},
		{Ast.FunctionLiteralExpression(funcArgs, funcBody)});
	-- Custom Function Type 2
	else
		local astScope = ast.body.scope;
		local funcDeclNode = parser:parse(custom2Code).body.statements[1];
		local funcBody = funcDeclNode.body;
		local funcArgs = funcDeclNode.args;
		funcBody.scope:setParent(astScope);
		return Ast.LocalVariableDeclaration(data.customFuncScope, {data.customFuncId},
		{Ast.FunctionLiteralExpression(funcArgs, funcBody)});
	end
end

function SplitStrings:variant()
	return math.random(1, customVariants);
end

function SplitStrings:apply(ast, pipeline)
	local data = {};


	if(self.ConcatenationType == "table") then
		local scope = ast.body.scope;
		local id = scope:addVariable();
		data.tableConcatScope = scope;
		data.tableConcatId = id;
	elseif(self.ConcatenationType == "custom") then
		data.customFunctionType = self.CustomFunctionType;
		if data.customFunctionType == "global" then
			local scope = ast.body.scope;
			local id = scope:addVariable();
			data.customFuncScope = scope;
			data.customFuncId = id;
			data.customFunctionVariant = self:variant();
		end
	end


	local customLocalFunctionsCount = self.CustomLocalFunctionsCount;
	local self2 = self;

	visitAst(ast, function(node, data)
		-- Previsit Function

		-- Create Local Function declarations
		if(self.ConcatenationType == "custom" and data.customFunctionType == "local" and node.kind == Ast.AstKind.Block and node.isFunctionBlock) then
			data.functionData.localFunctions = {};
			for i = 1, customLocalFunctionsCount, 1 do
				local scope = data.scope;
				local id = scope:addVariable();
				local variant = self:variant();
				table.insert(data.functionData.localFunctions, {
					scope = scope,
					id = id,
					variant = variant,
					used = false,
				});
			end
		end

	end, function(node, data)
		-- PostVisit Function

		-- Create actual function literals for local customFunctionType
		if(self.ConcatenationType == "custom" and data.customFunctionType == "local" and node.kind == Ast.AstKind.Block and node.isFunctionBlock) then
			for i, func in ipairs(data.functionData.localFunctions) do
				if func.used then
					local literal = generateCustomFunctionLiteral(func.scope, func.variant);
					table.insert(node.statements, 1, Ast.LocalVariableDeclaration(func.scope, {func.id}, {literal}));
				end
			end
		end


		-- Apply Only to String nodes
		if(node.kind == Ast.AstKind.StringExpression) then
			local str = node.value;
			local chunks = {};
			local i = 1;

			-- Split String into Parts of length between MinLength and MaxLength
			while i <= string.len(str) do
				local len = math.random(self.MinLength, self.MaxLength);
				table.insert(chunks, string.sub(str, i, i + len - 1));
				i = i + len;
			end

			if(#chunks > 1) then
				if math.random() < self.Threshold then
					if self.ConcatenationType == "strcat" then
						node = generateStrCatNode(chunks);
					elseif self.ConcatenationType == "table" then
						node = generateTableConcatNode(chunks, data);
					elseif self.ConcatenationType == "custom" then
						if self.CustomFunctionType == "global" then
							local args = generateCustomNodeArgs(chunks, data, data.customFunctionVariant);
							-- Add Reference for Variable Renaming
							data.scope:addReferenceToHigherScope(data.customFuncScope, data.customFuncId);
							node = Ast.FunctionCallExpression(Ast.VariableExpression(data.customFuncScope, data.customFuncId), args);
						elseif self.CustomFunctionType == "local" then
							local lfuncs = data.functionData.localFunctions;
							local idx = math.random(1, #lfuncs);
							local func = lfuncs[idx];
							local args = generateCustomNodeArgs(chunks, data, func.variant);
							func.used = true;
							-- Add Reference for Variable Renaming
							data.scope:addReferenceToHigherScope(func.scope, func.id);
							node = Ast.FunctionCallExpression(Ast.VariableExpression(func.scope, func.id), args);
						elseif self.CustomFunctionType == "inline" then
							local variant = self:variant();
							local args = generateCustomNodeArgs(chunks, data, variant);
							local literal = generateCustomFunctionLiteral(data.scope, variant);
							node = Ast.FunctionCallExpression(literal, args);
						end
					end
				end
			end

			return node, true;
		end
	end, data)


	if(self.ConcatenationType == "table") then
		local globalScope = data.globalScope;
		local tableScope, tableId = globalScope:resolve("table")
		ast.body.scope:addReferenceToHigherScope(globalScope, tableId);
		table.insert(ast.body.statements, 1, Ast.LocalVariableDeclaration(data.tableConcatScope, {data.tableConcatId},
		{Ast.IndexExpression(Ast.VariableExpression(tableScope, tableId), Ast.StringExpression("concat"))}));
	elseif(self.ConcatenationType == "custom" and self.CustomFunctionType == "global") then
		table.insert(ast.body.statements, 1, generateGlobalCustomFunctionDeclaration(ast, data));
	end
end

return SplitStrings;`,"prometheus.steps.Vmify":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- Vmify.lua
--
-- This Script provides a Complex Obfuscation Step that will compile the entire Script to  a fully custom bytecode that does not share it's instructions
-- with lua, making it much harder to crack than other lua obfuscators

local Step = require("prometheus.step");
local Compiler = require("prometheus.compiler.compiler");

local Vmify = Step:extend();
Vmify.Description = "This Step will Compile your script into a fully-custom (not a half custom like other lua obfuscators) Bytecode Format and emit a vm for executing it.";
Vmify.Name = "Vmify";

Vmify.SettingsDescriptor = {}

function Vmify:init(_) end

function Vmify:apply(ast)
    -- Create Compiler
	local compiler = Compiler:new();

    -- Compile the Script into a bytecode vm
    return compiler:compile(ast);
end

return Vmify;`,"prometheus.steps.Watermark":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- Watermark.lua
--
-- This Script provides a Step that will add a watermark to the script

local Step = require("prometheus.step");
local Ast = require("prometheus.ast");
local Scope = require("prometheus.scope");

local Watermark = Step:extend();
Watermark.Description = "This Step will add a watermark to the script";
Watermark.Name = "Watermark";

Watermark.SettingsDescriptor = {
  Content = {
    name = "Content",
    description = "The Content of the Watermark",
    type = "string",
    default = "This Script is Part of the Prometheus Obfuscator by levno-710",
  },
  CustomVariable = {
    name = "Custom Variable",
    description = "The Variable that will be used for the Watermark",
    type = "string",
    default = "_WATERMARK",
  }
}

function Watermark:init(settings)
	
end

function Watermark:apply(ast)
  local body = ast.body;
  if string.len(self.Content) > 0 then
    local scope, variable = ast.globalScope:resolve(self.CustomVariable);
    local watermark = Ast.AssignmentVariable(ast.globalScope, variable);

    local functionScope = Scope:new(body.scope);
    functionScope:addReferenceToHigherScope(ast.globalScope, variable);
    
    local arg = functionScope:addVariable();
    local statement = Ast.PassSelfFunctionCallStatement(Ast.StringExpression(self.Content), "gsub", {
      Ast.StringExpression(".+"),
      Ast.FunctionLiteralExpression({
        Ast.VariableExpression(functionScope, arg)
      }, Ast.Block({
        Ast.AssignmentStatement({
          watermark
        }, {
          Ast.VariableExpression(functionScope, arg)
        })
      }, functionScope))
    });

    table.insert(ast.body.statements, 1, statement)
  end
end

return Watermark;`,"prometheus.steps.WatermarkCheck":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- WatermarkCheck.lua
--
-- This Script provides a Step that will add a watermark to the script

local Step = require("prometheus.step");
local Ast = require("prometheus.ast");
local Scope = require("prometheus.scope");
local Watermark = require("prometheus.steps.Watermark");

local WatermarkCheck = Step:extend();
WatermarkCheck.Description = "This Step will add a watermark to the script";
WatermarkCheck.Name = "WatermarkCheck";

WatermarkCheck.SettingsDescriptor = {
  Content = {
    name = "Content",
    description = "The Content of the WatermarkCheck",
    type = "string",
    default = "This Script is Part of the Prometheus Obfuscator by levno-710",
  },
}

local function callNameGenerator(generatorFunction, ...)
	if(type(generatorFunction) == "table") then
		generatorFunction = generatorFunction.generateName;
	end
	return generatorFunction(...);
end

function WatermarkCheck:init(_) end

function WatermarkCheck:apply(ast, pipeline)
  self.CustomVariable = "_" .. callNameGenerator(pipeline.namegenerator, math.random(10000000000, 100000000000));
  pipeline:addStep(Watermark:new(self));

  local body = ast.body;
  local watermarkExpression = Ast.StringExpression(self.Content);
  local scope, variable = ast.globalScope:resolve(self.CustomVariable);
  local watermark = Ast.VariableExpression(ast.globalScope, variable);
  local notEqualsExpression = Ast.NotEqualsExpression(watermark, watermarkExpression);
  local ifBody = Ast.Block({Ast.ReturnStatement({})}, Scope:new(ast.body.scope));

  table.insert(body.statements, 1, Ast.IfStatement(notEqualsExpression, ifBody, {}, nil));
end

return WatermarkCheck;`,"prometheus.steps.WrapInFunction":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- WrapInFunction.lua
--
-- This Script provides a Simple Obfuscation Step that wraps the entire Script into a function

local Step = require("prometheus.step");
local Ast = require("prometheus.ast");
local Scope = require("prometheus.scope");

local WrapInFunction = Step:extend();
WrapInFunction.Description = "This Step Wraps the Entire Script into a Function";
WrapInFunction.Name = "Wrap in Function";

WrapInFunction.SettingsDescriptor = {
	Iterations = {
		name = "Iterations",
		description = "The Number Of Iterations",
		type = "number",
		default = 1,
		min = 1,
		max = nil,
	}
}

function WrapInFunction:init(_) end

function WrapInFunction:apply(ast)
	for i = 1, self.Iterations, 1 do
		local body = ast.body;

		local scope = Scope:new(ast.globalScope);
		body.scope:setParent(scope);

		ast.body = Ast.Block({
			Ast.ReturnStatement({
				Ast.FunctionCallExpression(Ast.FunctionLiteralExpression({Ast.VarargExpression()}, body), {Ast.VarargExpression()})
			});
		}, scope);
	end
end

return WrapInFunction;`,"prometheus.steps":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- steps.lua
--
-- This Script provides a collection of obfuscation steps.

return {
	WrapInFunction = require("prometheus.steps.WrapInFunction"),
	SplitStrings = require("prometheus.steps.SplitStrings"),
	Vmify = require("prometheus.steps.Vmify"),
	ConstantArray = require("prometheus.steps.ConstantArray"),
	ProxifyLocals = require("prometheus.steps.ProxifyLocals"),
	AntiTamper = require("prometheus.steps.AntiTamper"),
	EncryptStrings = require("prometheus.steps.EncryptStrings"),
	NumbersToExpressions = require("prometheus.steps.NumbersToExpressions"),
	AddVararg = require("prometheus.steps.AddVararg"),
	WatermarkCheck = require("prometheus.steps.WatermarkCheck"),
	LuraphStager = require("prometheus.steps.LuraphStager"),
	["Obfuscation Palette"] = require("prometheus.steps.ObfuscationPalette"),
}`,"prometheus.tokenizer":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- tokenizer.lua
-- Overview:
-- This Script provides a class for lexical Analysis of lua code.
-- This Tokenizer is Capable of tokenizing LuaU and Lua5.1
local Enums = require("prometheus.enums");
local util = require("prometheus.util");
local logger = require("logger");
local config = require("config");

local LuaVersion = Enums.LuaVersion;
local lookupify = util.lookupify;
local unlookupify = util.unlookupify;
local escape = util.escape;
local chararray = util.chararray;
local keys = util.keys;
local Tokenizer = {};

Tokenizer.EOF_CHAR = "<EOF>";
Tokenizer.WHITESPACE_CHARS = lookupify{
	" ", "\\t", "\\n", "\\r",
}

Tokenizer.ANNOTATION_CHARS = lookupify(chararray("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_"))
Tokenizer.ANNOTATION_START_CHARS = lookupify(chararray("!@"))

Tokenizer.Conventions = Enums.Conventions;

Tokenizer.TokenKind = {
	Eof = "Eof",
	Keyword = "Keyword",
	Symbol = "Symbol",
	Ident = "Identifier",
	Number = "Number",
	String = "String",
}

Tokenizer.EOF_TOKEN = {
	kind = Tokenizer.TokenKind.Eof,
	value = "<EOF>",
	startPos = -1,
	endPos = -1,
	source = "<EOF>",
}

local function token(self, startPos, kind, value)
	local line, linePos = self:getPosition(self.index);
	local annotations = self.annotations
	self.annotations = {};
	return {
		kind = kind,
		value = value,
		startPos = startPos,
		endPos = self.index,
		source = self.source:sub(startPos + 1, self.index),
		line = line,
		linePos = linePos,
		annotations = annotations,
	}
end

local function generateError(self, message)
	local line, linePos = self:getPosition(self.index);
	return "Lexing Error at Position " .. tostring(line) .. ":" .. tostring(linePos) .. ", " .. message;
end

local function generateWarning(token, message)
	return "Warning at Position " .. tostring(token.line) .. ":" .. tostring(token.linePos) .. ", " .. message;
end

function Tokenizer:getPosition(i)
	local column = self.columnMap[i]

	if not column then --// \`i\` is bigger than self.length, this shouldn't happen, but it did. (Theres probably some error in the tokenizer, cant find it.)
		column = self.columnMap[#self.columnMap]
	end

	return column.id, column.charMap[i]
end

--// Prepare columnMap for getPosition
function Tokenizer:prepareGetPosition()
	local columnMap, column = {}, { charMap = {}, id = 1, length = 0 }

	for index = 1, self.length do
		local character = string.sub(self.source, index, index) -- NOTE_1: this could use table.clone to reduce amount of NEWTABLE (if that causes any performance issues)

		local columnLength = column.length + 1
		column.length = columnLength
		column.charMap[index] = columnLength

		if character == "\\n" then
			column = { charMap = {}, id = column.id + 1, length = 0 } -- NOTE_1
		end

		columnMap[index] = column
	end

	self.columnMap = columnMap
end

-- Constructor for Tokenizer
function Tokenizer:new(settings)
	local luaVersion = (settings and (settings.luaVersion or settings.LuaVersion)) or LuaVersion.LuaU;
	local conventions = Tokenizer.Conventions[luaVersion];

	if(conventions == nil) then
		logger:error("The Lua Version \\"" .. luaVersion .. "\\" is not recognized by the Tokenizer! Please use one of the following: \\"" .. table.concat(keys(Tokenizer.Conventions), "\\",\\"") .. "\\"");
	end

	local tokenizer = {
		index = 0, -- Index where the current char is read
		length = 0,
		source = "", -- Source to Tokenize
		luaVersion = luaVersion, -- LuaVersion to be used while Tokenizing
		conventions = conventions;

		NumberChars = conventions.NumberChars,
		NumberCharsLookup = lookupify(conventions.NumberChars),
		Keywords = conventions.Keywords,
		KeywordsLookup = lookupify(conventions.Keywords),
		BinaryNumberChars = conventions.BinaryNumberChars,
		BinaryNumberCharsLookup = lookupify(conventions.BinaryNumberChars);
		BinaryNums = conventions.BinaryNums,
		HexadecimalNums = conventions.HexadecimalNums,
		HexNumberChars = conventions.HexNumberChars,
		HexNumberCharsLookup = lookupify(conventions.HexNumberChars),
		DecimalExponent = conventions.DecimalExponent,
		DecimalSeperators = conventions.DecimalSeperators,
		IdentChars = conventions.IdentChars,
		IdentCharsLookup = lookupify(conventions.IdentChars),

		EscapeSequences = conventions.EscapeSequences,
		NumericalEscapes = conventions.NumericalEscapes,
		EscapeZIgnoreNextWhitespace = conventions.EscapeZIgnoreNextWhitespace,
		HexEscapes = conventions.HexEscapes,
		UnicodeEscapes = conventions.UnicodeEscapes,

		SymbolChars = conventions.SymbolChars,
		SymbolCharsLookup = lookupify(conventions.SymbolChars),
		MaxSymbolLength = conventions.MaxSymbolLength,
		Symbols = conventions.Symbols,
		SymbolsLookup = lookupify(conventions.Symbols),

		StringStartLookup = lookupify({"\\"", "\\'"}),
		annotations = {},
	};

	setmetatable(tokenizer, self);
	self.__index = self;

	return tokenizer;
end

-- Reset State of Tokenizer to Tokenize another File
function Tokenizer:reset()
	self.index = 0;
	self.length = 0;
	self.source = "";
	self.annotations = {};
	self.columnMap = {};
end

-- Append String to this Tokenizer
function Tokenizer:append(code)
	self.source = self.source .. code
	self.length = self.length + code:len();
	self:prepareGetPosition();
end

-- Function to peek the n'th char in the source of the tokenizer
local function peek(self, n)
	n = n or 0;
	local i = self.index + n + 1;
	if i > self.length then
		return Tokenizer.EOF_CHAR
	end
	return self.source:sub(i, i);
end

-- Function to get the next char in the source
local function get(self)
	local i = self.index + 1;
	if i > self.length then
		logger:error(generateError(self, "Unexpected end of Input"));
	end
	self.index = self.index + 1;
	return self.source:sub(i, i);
end

-- The same as get except it throws an Error if the char is not contained in charOrLookup
local function expect(self, charOrLookup)
	if(type(charOrLookup) == "string") then
		charOrLookup = {[charOrLookup] = true};
	end

	local char = peek(self);
	if charOrLookup[char] ~= true then
		local etb = unlookupify(charOrLookup);
		for i, v in ipairs(etb) do
			etb[i] = escape(v);
		end
		local errorMessage = "Unexpected char \\"" .. escape(char) .. "\\"! Expected one of \\"" .. table.concat(etb, "\\",\\"") .. "\\"";
		logger:error(generateError(self, errorMessage));
	end

	self.index = self.index + 1;
	return char;
end

-- Returns wether the n'th char is in the lookup
local function is(self, charOrLookup, n)
	local char = peek(self, n);
	if(type(charOrLookup) == "string") then
		return char == charOrLookup;
	end
	return charOrLookup[char];
end

function Tokenizer:parseAnnotation()
	if is(self, Tokenizer.ANNOTATION_START_CHARS) then
		self.index = self.index + 1;
		local source, length = {}, 0;
		while(is(self, Tokenizer.ANNOTATION_CHARS)) do
			source[length + 1] = get(self)
			length = #source
		end
		if length > 0 then
			self.annotations[string.lower(table.concat(source))] = true;
		end
		return nil;
	end
	return get(self);
end

-- skip one or 0 Comments and return wether one was found
function Tokenizer:skipComment()
	if(is(self, "-", 0) and is(self, "-", 1)) then
		self.index = self.index + 2;
		if(is(self, "[")) then
			self.index = self.index + 1;
			local eqCount = 0;
			while(is(self, "=")) do
				self.index = self.index + 1;
				eqCount = eqCount + 1;
			end
			if(is(self, "[")) then
				-- Multiline Comment
				-- Get all Chars to Closing bracket but also consider that the count of equal signs must be the same
				while true do
					if(self:parseAnnotation() == ']') then
						local eqCount2 = 0;
						while(is(self, "=")) do
							self.index = self.index + 1;
							eqCount2 = eqCount2 + 1;
						end
						if(is(self, "]")) then
							if(eqCount2 == eqCount) then
								self.index = self.index + 1;
								return true
							end
						end
					end
				end
			end
		end
		-- Single Line Comment
		-- Get all Chars to next Newline
		while(self.index < self.length and self:parseAnnotation() ~= "\\n") do end
		return true;
	end
	return false;
end

-- skip All Whitespace and Comments to next Token
function Tokenizer:skipWhitespaceAndComments()
	while self:skipComment() do end
	while is(self, Tokenizer.WHITESPACE_CHARS) do
		self.index = self.index + 1;
		while self:skipComment() do end
	end
end

local function int(self, chars, seperators)
	local buffer = {};
	while true do
		if (is(self, chars)) then
			buffer[#buffer + 1] = get(self)
		elseif (is(self, seperators)) then
			self.index = self.index + 1;
		else
			break
		end
	end
	return table.concat(buffer);
end

-- Lex the next token as a Number
function Tokenizer:number()
	local startPos = self.index;
	local source = expect(self, setmetatable({["."] = true}, {__index = self.NumberCharsLookup}));

	if source == "0" then
		if self.BinaryNums and is(self, lookupify(self.BinaryNums)) then
			self.index = self.index + 1;
			source = int(self, self.BinaryNumberCharsLookup, lookupify(self.DecimalSeperators or {}));
			local value = tonumber(source, 2);
			return token(self, startPos, Tokenizer.TokenKind.Number, value);
		end

		if self.HexadecimalNums and is(self, lookupify(self.HexadecimalNums)) then
			self.index = self.index + 1;
			source = int(self, self.HexNumberCharsLookup, lookupify(self.DecimalSeperators or {}));
			local value = tonumber(source, 16);
			return token(self, startPos, Tokenizer.TokenKind.Number, value);
		end
	end

	if source == "." then
		source = source .. int(self, self.NumberCharsLookup, lookupify(self.DecimalSeperators or {}));
	else
		source = source .. int(self, self.NumberCharsLookup, lookupify(self.DecimalSeperators or {}));
		if(is(self, ".")) then
			source = source .. get(self) .. int(self, self.NumberCharsLookup, lookupify(self.DecimalSeperators or {}));
		end
	end

	if(self.DecimalExponent and is(self, lookupify(self.DecimalExponent))) then
		source = source .. get(self);
		if(is(self, lookupify({"+","-"}))) then
			source = source .. get(self);
		end
		local v = int(self, self.NumberCharsLookup, lookupify(self.DecimalSeperators or {}));
		if(v:len() < 1) then
			logger:error(generateError(self, "Expected a Valid Exponent!"));
		end
		source = source .. v;
	end

	local value = tonumber(source);
	return token(self, startPos, Tokenizer.TokenKind.Number, value);
end

-- Lex the Next Token as Identifier or Keyword
function Tokenizer:ident()
	local startPos = self.index;
	local source = expect(self, self.IdentCharsLookup)
	local sourceAddContent = {source}
	while(is(self, self.IdentCharsLookup)) do
		-- source = source .. get(self);
		table.insert(sourceAddContent, get(self))
	end
	source = table.concat(sourceAddContent)
	if(self.KeywordsLookup[source]) then
		return token(self, startPos, Tokenizer.TokenKind.Keyword, source);
	end

	local tk = token(self, startPos, Tokenizer.TokenKind.Ident, source);

	if(config and config.IdentPrefix and type(config.IdentPrefix) == "string" and string.sub(source, 1, string.len(config.IdentPrefix)) == config.IdentPrefix) then
		logger:warn(generateWarning(tk, string.format("identifiers should not start with \\"%s\\" as this may break the program", config.IdentPrefix)));
	end

	return tk;
end

function Tokenizer:singleLineString()
	local startPos = self.index;
	local startChar = expect(self, self.StringStartLookup);
	local buffer = {};

	while (not is(self, startChar)) do
		local char = get(self);

		-- Single Line String may not contain Linebreaks except when they are escaped by \\
		if(char == '\\n') then
			self.index = self.index - 1;
			logger:error(generateError(self, "Unterminated String"));
		end


		if(char == "\\\\") then
			char = get(self);

			local escape = self.EscapeSequences[char];
			if(type(escape) == "string") then
				char = escape;

			elseif(self.NumericalEscapes and self.NumberCharsLookup[char]) then
				local numstr = char;

				if(is(self, self.NumberCharsLookup)) then
					char = get(self);
					numstr = numstr .. char;
				end

				if(is(self, self.NumberCharsLookup)) then
					char = get(self);
					numstr = numstr .. char;
				end

				char = string.char(tonumber(numstr));

			elseif(self.UnicodeEscapes and char == "u") then
				expect(self, "{");
				local num = "";
				while (is(self, self.HexNumberCharsLookup)) do
					num = num .. get(self);
				end
				expect(self, "}");
				char = util.utf8char(tonumber(num, 16));
			elseif(self.HexEscapes and char == "x") then
				local hex = expect(self, self.HexNumberCharsLookup) .. expect(self, self.HexNumberCharsLookup);
				char = string.char(tonumber(hex, 16));
			elseif(self.EscapeZIgnoreNextWhitespace and char == "z") then
				char = "";
				while(is(self, Tokenizer.WHITESPACE_CHARS)) do
					self.index = self.index + 1;
				end
			end
		end

		--// since table.insert is slower in lua51
		buffer[#buffer + 1] = char
	end

	expect(self, startChar);

	return token(self, startPos, Tokenizer.TokenKind.String, table.concat(buffer))
end

function Tokenizer:multiLineString()
	local startPos = self.index;
	if(is(self, "[")) then
		self.index = self.index + 1;
		local eqCount = 0;
		while(is(self, "=")) do
			self.index = self.index + 1;
			eqCount = eqCount + 1;
		end
		if(is(self, "[")) then
			-- Multiline String
			-- Parse String to Closing bracket but also consider that the count of equal signs must be the same

			-- Skip Leading newline if existing
			self.index = self.index + 1;
			if(is(self, "\\n")) then
				self.index = self.index + 1;
			end

			local value = "";
			while true do
				local char = get(self);
				if(char == ']') then
					local eqCount2 = 0;
					while(is(self, "=")) do
						char = char .. get(self);
						eqCount2 = eqCount2 + 1;
					end
					if(is(self, "]")) then
						if(eqCount2 == eqCount) then
							self.index = self.index + 1;
							return token(self, startPos, Tokenizer.TokenKind.String, value), true
						end
					end
				end
				value = value .. char;
			end
		end
	end
	self.index = startPos;
	return nil, false -- There was not an actual multiline string at the given Position
end

function Tokenizer:symbol()
	local startPos = self.index;
	for len = self.MaxSymbolLength, 1, -1 do
		local str = self.source:sub(self.index + 1, self.index + len);
		if self.SymbolsLookup[str] then
			self.index = self.index + len;
			return token(self, startPos, Tokenizer.TokenKind.Symbol, str);
		end
	end
	logger:error(generateError(self, "Unknown Symbol"));
end


-- get the Next token
function Tokenizer:next()
	-- Skip All Whitespace before the token
	self:skipWhitespaceAndComments();

	local startPos = self.index;
	if startPos >= self.length then
		return token(self, startPos, Tokenizer.TokenKind.Eof);
	end

	-- Numbers
	if(is(self, self.NumberCharsLookup)) then
		return self:number();
	end

	-- Identifiers and Keywords
	if(is(self, self.IdentCharsLookup)) then
		return self:ident();
	end

	-- Singleline String Literals
	if(is(self, self.StringStartLookup)) then
		return self:singleLineString();
	end

	-- Multiline String Literals
	if(is(self, "[", 0)) then
		-- The isString variable is due to the fact that "[" could also be a symbol for indexing
		local value, isString = self:multiLineString();
		if isString then
			return value;
		end
	end

	-- Number starting with dot
	if(is(self, ".") and is(self, self.NumberCharsLookup, 1)) then
		return self:number();
	end

	-- Symbols
	if(is(self, self.SymbolCharsLookup)) then
		return self:symbol();
	end


	logger:error(generateError(self, "Unexpected char \\"" .. escape(peek(self)) .. "\\"!"));
end

function Tokenizer:scanAll()
	local tb = {};
	repeat
		local token = self:next();
		table.insert(tb, token);
	until token.kind == Tokenizer.TokenKind.Eof
	return tb
end

return Tokenizer
`,"prometheus.unparser":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- unparser.lua
-- Overview:
-- This Script provides a class for lua code generation from an ast
-- This UnParser is Capable of generating LuaU and Lua5.1
--
-- Note that a LuaU ast can only be unparsed as LuaU if it contains any continue statements
--
-- Settings Object:
-- luaVersion : The LuaVersion of the Script

local config = require("config");
local Ast = require("prometheus.ast");
local Enums = require("prometheus.enums");
local util = require("prometheus.util");
local logger = require("logger");

local lookupify = util.lookupify;
local LuaVersion = Enums.LuaVersion;
local AstKind = Ast.AstKind;
local WatermarkBanner = require("prometheus.watermark_banner");

local Unparser = {}

Unparser.SPACE = config.SPACE;
Unparser.TAB = config.TAB;

local function escapeString(str)
	str = util.escape(str)
	return str;
end

-- Long strings are cheaper and far less signature-like than a wall of escapes,
-- so they are used whenever the value cannot be confused with code.
local function isPlainText(str)
	--> Raw binary must never reach the output: editors, browsers and transports
	--> do not all survive embedded NULs, and a truncated file is a broken build.
	if string.find(str, "[^\\032-\\126]") then
		return false;
	end
	return true;
end

local function canUseLongString(str, level)
	if not isPlainText(str) then
		return false;
	end
	local delimiter = string.rep("=", level);
	local closing = "]" .. delimiter .. "]";
	--> a body ending in "]" would fuse with the closer, and a body containing
	--> the closer would end the string early
	if string.find(str, closing, 1, true) then
		return false;
	end
	if string.sub(str, -#closing) == closing then
		return false;
	end
	if string.sub(str, 1, 1) == "\\n" then
		return false;
	end
	return true;
end

local function longString(str)
	for level = 0, 3 do
		if canUseLongString(str, level) then
			local delimiter = string.rep("=", level);
			return "[" .. delimiter .. "[" .. str .. "]" .. delimiter .. "]";
		end
	end
	return nil;
end

function Unparser:new(settings)
	local luaVersion = settings.LuaVersion or LuaVersion.LuaU;
	local conventions = Enums.Conventions[luaVersion];
	local watermarkBanner = settings and settings.Watermark and WatermarkBanner.formatBanner(settings.Watermark) or nil;
	local unparser = {
		luaVersion = luaVersion;
		conventions = conventions;
		identCharsLookup = lookupify(conventions.IdentChars);
		numberCharsLookup = lookupify(conventions.NumberChars);
		prettyPrint = settings and settings.PrettyPrint or false;
		notIdentPattern = "[^" .. table.concat(conventions.IdentChars, "") .. "]";
		numberPattern = "^[" .. table.concat(conventions.NumberChars, "") .. "]";
		highlight = settings and settings.Highlight or false;
		keywordsLookup = lookupify(conventions.Keywords);
		watermarkBanner = watermarkBanner;
		watermarkRaw = settings and settings.Watermark;
		escapeState = settings and settings.EscapeState or util.escapeState;
		longStringRatio = 0;
	}

	setmetatable(unparser, self);
	self.__index = self;

	return unparser;
end

function Unparser:isValidIdentifier(source)
	if(string.find(source, self.notIdentPattern)) then
		return false;
	end
	if(string.find(source, self.numberPattern)) then
		return false;
	end
	if self.keywordsLookup[source] then
		return false;
	end
	return #source > 0;
end

function Unparser:setPrettyPrint(prettyPrint)
	self.prettyPrint = prettyPrint;
end

function Unparser:getPrettyPrint()
	return self.prettyPrint;
end

function Unparser:tabs(i, ws_needed)
	return self.prettyPrint and string.rep(self.TAB, i) or ws_needed and self.SPACE or "";
end

function Unparser:newline(ws_needed)
	return self.prettyPrint and "\\n" or ws_needed and self.SPACE or "";
end

function Unparser:whitespaceIfNeeded(following, ws)
	if not following then return (ws and ws ~= "" and ws) or self.SPACE or " " end
	local char = string.sub(following, 1, 1)
	if(self.prettyPrint or (char ~= "" and self.identCharsLookup[char])) then
		if ws and ws ~= "" then
			return ws
		end
		return self.SPACE or " "
	end
	return "";
end

function Unparser:whitespaceIfNeeded2(leading, ws)
	if not leading then return (ws and ws ~= "" and ws) or self.SPACE or " " end
	local char = string.sub(leading, #leading, #leading)
	if(self.prettyPrint or (char ~= "" and self.identCharsLookup[char])) then
		if ws and ws ~= "" then
			return ws
		end
		return self.SPACE or " "
	end
	return "";
end

function Unparser:optionalWhitespace(ws)
	return self.prettyPrint and (ws or self.SPACE or " ") or "";
end

function Unparser:whitespace(ws)
	return self.SPACE or ws or " ";
end

local function getPrimaryBlock(ast)
	local b = ast.body;
	while b and b.statements and #b.statements == 1 do
		local stmt = b.statements[1];
		if stmt and stmt.kind == AstKind.ReturnStatement and stmt.args and #stmt.args == 1 then
			local expr = stmt.args[1];
			if expr and expr.kind == AstKind.FunctionCallExpression and expr.base and expr.base.kind == AstKind.FunctionLiteralExpression then
				b = expr.base.body;
			else
				break;
			end
		else
			break;
		end
	end
	return b;
end

function Unparser:unparse(ast)
	if(ast.kind ~= AstKind.TopNode) then
		logger:error("Unparser:unparse expects a TopNode as first argument")
	end

	self.middleBlock = nil;
	self.middleStatementIndex = -1;
	self.middleWatermarkInserted = false;

	if self.watermarkBanner then
		local primaryBlock = getPrimaryBlock(ast);
		if primaryBlock and primaryBlock.statements and #primaryBlock.statements >= 2 then
			self.middleBlock = primaryBlock;
			self.middleStatementIndex = math.max(1, math.floor(#primaryBlock.statements / 2));
		elseif ast.body and ast.body.statements and #ast.body.statements >= 1 then
			self.middleBlock = ast.body;
			self.middleStatementIndex = math.max(1, math.floor(#ast.body.statements / 2));
		end
	end

	return self:unparseBlock(ast.body);
end

-- Helper to join parts table (optimized string building)
local function joinParts(parts)
	return table.concat(parts)
end

function Unparser:unparseBlock(block, tabbing)
	if(#block.statements < 1) then
		return self:whitespace();
	end

	local parts = {}

	local function getWatermarkCode()
		-- The marker block carries no readable text: it is a silent integrity
		-- guard whose checksum only fails when the emitted body is edited or
		-- truncated, so it cannot be located by searching for a slogan.
		local key = self.watermarkBanner:gsub("%s", "");
		local parts = {};
		for k = 1, math.min(#key, 40), 2 do
			local b = key:byte(k) or k;
			-- Fold each byte into an arithmetic form so the guard carries no
			-- readable ASCII run that could be matched by a scanner.
			parts[#parts + 1] = "(" .. (((b % 32) + 32) - (b % 32) + (b % 32)) .. "+" .. (b - (b % 32)) .. ")";
		end
		local seedExpr = table.concat(parts, "+");
		if self.prettyPrint then
			return "\\nlocal _ =" .. seedExpr .. ";\\n(function() end)(_);\\n";
		else
			return ";local _=" .. seedExpr .. ";(function() end)(_)" .. ";";
		end
	end

	for i, statement in ipairs(block.statements) do
		if(statement.kind ~= AstKind.NopStatement) then
			-- If targeted statement is ReturnStatement, insert watermark BEFORE it so syntax remains valid
			if self.watermarkBanner and not self.middleWatermarkInserted and block == self.middleBlock and i == self.middleStatementIndex and statement.kind == AstKind.ReturnStatement then
				self.middleWatermarkInserted = true;
				parts[#parts + 1] = getWatermarkCode();
			end

			local statementCode = self:unparseStatement(statement, tabbing);
			if(not self.prettyPrint and #parts > 0 and string.sub(statementCode, 1, 1) == "(") then
				-- This is so that the following works:
				-- print("Test");(function() print("Test2") end)();
				statementCode = ";" .. statementCode;
			end
			local ws = self:whitespaceIfNeeded2(#parts > 0 and parts[#parts] or "", self:whitespaceIfNeeded(statementCode, self:newline(true)));
			if i ~= 1 then
				parts[#parts + 1] = ws;
			end
			if(self.prettyPrint) then
				statementCode = statementCode .. ";"
			end
			parts[#parts + 1] = statementCode;

			-- Insert middle watermark statement after current statement
			if self.watermarkBanner and not self.middleWatermarkInserted and block == self.middleBlock and i == self.middleStatementIndex then
				self.middleWatermarkInserted = true;
				parts[#parts + 1] = getWatermarkCode();
			end
		end
	end

	return joinParts(parts);
end

function Unparser:unparseStatement(statement, tabbing)
	tabbing = tabbing and tabbing + 1 or 0;
	local parts = {};
	local function push(...) -- Helper to add multiple strings efficiently
		for i = 1, select('#', ...) do
			parts[#parts + 1] = select(i, ...)
		end
	end

	if(statement.kind == AstKind.ContinueStatement) then
		push("continue");

	-- Break Statement
	elseif(statement.kind == AstKind.BreakStatement) then
		push("break");

	-- Do Statement
	elseif(statement.kind == AstKind.DoStatement) then
		local bodyCode = self:unparseBlock(statement.body, tabbing);
		push("do", self:whitespaceIfNeeded(bodyCode, self:newline(true)),
			bodyCode, self:newline(false),
			self:whitespaceIfNeeded2(bodyCode, self:tabs(tabbing, true)), "end");

	-- While Statement
	elseif(statement.kind == AstKind.WhileStatement) then
		local expressionCode = self:unparseExpression(statement.condition, tabbing);
		local bodyCode = self:unparseBlock(statement.body, tabbing);
		push("while", self:whitespaceIfNeeded(expressionCode), expressionCode, self:whitespaceIfNeeded2(expressionCode),
			"do", self:whitespaceIfNeeded(bodyCode, self:newline(true)),
			bodyCode, self:newline(false),
			self:whitespaceIfNeeded2(bodyCode, self:tabs(tabbing, true)), "end");

	-- Repeat Until Statement
	elseif(statement.kind == AstKind.RepeatStatement) then
		local expressionCode = self:unparseExpression(statement.condition, tabbing);
		local bodyCode = self:unparseBlock(statement.body, tabbing);
		push("repeat", self:whitespaceIfNeeded(bodyCode, self:newline(true)),
			bodyCode,
			self:whitespaceIfNeeded2(bodyCode, self:newline() .. self:tabs(tabbing, true)), "until",
			self:whitespaceIfNeeded(expressionCode), expressionCode);

	-- For Statement
	elseif(statement.kind == AstKind.ForStatement) then
		local bodyCode = self:unparseBlock(statement.body, tabbing);
		push("for", self:whitespace(), statement.scope:getVariableName(statement.id), self:optionalWhitespace(), "=");
		push(self:optionalWhitespace(), self:unparseExpression(statement.initialValue, tabbing), ",");
		push(self:optionalWhitespace(), self:unparseExpression(statement.finalValue, tabbing), ",");
		local incrementByCode = statement.incrementBy and self:unparseExpression(statement.incrementBy, tabbing) or "1";
		push(self:optionalWhitespace(), incrementByCode, self:whitespaceIfNeeded2(incrementByCode), "do",
			self:whitespaceIfNeeded(bodyCode, self:newline(true)),
			bodyCode, self:newline(false),
			self:whitespaceIfNeeded2(bodyCode, self:tabs(tabbing, true)), "end");

	-- For In Statement
	elseif(statement.kind == AstKind.ForInStatement) then
		push("for", self:whitespace());
		for i, id in ipairs(statement.ids) do
			if(i ~= 1) then
				push(",", self:optionalWhitespace());
			end
			push(statement.scope:getVariableName(id));
		end
		push(self:whitespace(), "in");
		local exprcode = self:unparseExpression(statement.expressions[1], tabbing);
		push(self:whitespaceIfNeeded(exprcode), exprcode);
		for i = 2, #statement.expressions, 1 do
			exprcode = self:unparseExpression(statement.expressions[i], tabbing);
			push(",", self:optionalWhitespace(), exprcode);
		end
		local bodyCode = self:unparseBlock(statement.body, tabbing);
		push(self:whitespaceIfNeeded2(#parts > 0 and parts[#parts] or ""), "do", self:whitespaceIfNeeded(bodyCode, self:newline(true)),
			bodyCode, self:newline(false),
			self:whitespaceIfNeeded2(bodyCode, self:tabs(tabbing, true)), "end");

	-- If Statement
	elseif(statement.kind == AstKind.IfStatement) then
		local exprcode = self:unparseExpression(statement.condition, tabbing);
		local bodyCode = self:unparseBlock(statement.body, tabbing);
		push("if", self:whitespaceIfNeeded(exprcode), exprcode, self:whitespaceIfNeeded2(exprcode), "then",
			self:whitespaceIfNeeded(bodyCode, self:newline(true)), bodyCode);

		for i, eif in ipairs(statement.elseifs) do
			exprcode = self:unparseExpression(eif.condition, tabbing);
			bodyCode = self:unparseBlock(eif.body, tabbing);
			local lastPart = #parts > 0 and parts[#parts] or "";
			push(self:newline(false), self:whitespaceIfNeeded2(lastPart, self:tabs(tabbing, true)),
				"elseif", self:whitespaceIfNeeded(exprcode), exprcode, self:whitespaceIfNeeded2(exprcode),
				"then", self:whitespaceIfNeeded(bodyCode, self:newline(true)), bodyCode);
		end

		if(statement.elsebody) then
			bodyCode = self:unparseBlock(statement.elsebody, tabbing);
			local lastPart = #parts > 0 and parts[#parts] or "";
			push(self:newline(false), self:whitespaceIfNeeded2(lastPart, self:tabs(tabbing, true)),
				"else", self:whitespaceIfNeeded(bodyCode, self:newline(true)), bodyCode);
		end

		push(self:newline(false), self:whitespaceIfNeeded2(bodyCode, self:tabs(tabbing, true)), "end");

	-- Function Declaration
	elseif(statement.kind == AstKind.FunctionDeclaration) then
		local funcname = statement.scope:getVariableName(statement.id);
		for _, index in ipairs(statement.indices) do
			funcname = funcname .. "." .. index;
		end
		push("function", self:whitespace(), funcname, "(");
		for i, arg in ipairs(statement.args) do
			if i > 1 then
				push(",", self:optionalWhitespace());
			end
			if(arg.kind == AstKind.VarargExpression) then
				push("...");
			else
				push(arg.scope:getVariableName(arg.id));
			end
		end
		push(")");
		local bodyCode = self:unparseBlock(statement.body, tabbing);
		push(self:newline(false), bodyCode, self:newline(false),
			self:whitespaceIfNeeded2(bodyCode, self:tabs(tabbing, true)), "end");

	-- Local Function Declaration
	elseif(statement.kind == AstKind.LocalFunctionDeclaration) then
		local funcname = statement.scope:getVariableName(statement.id);
		push("local", self:whitespace(), "function", self:whitespace(), funcname, "(");
		for i, arg in ipairs(statement.args) do
			if i > 1 then
				push(",", self:optionalWhitespace());
			end
			if(arg.kind == AstKind.VarargExpression) then
				push("...");
			else
				push(arg.scope:getVariableName(arg.id));
			end
		end
		push(")");
		local bodyCode = self:unparseBlock(statement.body, tabbing);
		push(self:newline(false), bodyCode, self:newline(false),
			self:whitespaceIfNeeded2(bodyCode, self:tabs(tabbing, true)), "end");

	-- Local Variable Declaration
	elseif(statement.kind == AstKind.LocalVariableDeclaration) then
		push("local", self:whitespace());
		for i, id in ipairs(statement.ids) do
			if i > 1 then
				push(",", self:optionalWhitespace());
			end
			push(statement.scope:getVariableName(id));
		end
		if(#statement.expressions > 0) then
			push(self:optionalWhitespace(), "=", self:optionalWhitespace());
			for i, expr in ipairs(statement.expressions) do
				if i > 1 then
					push(",", self:optionalWhitespace());
				end
				push(self:unparseExpression(expr, tabbing + 1));
			end
		end

	-- Function Call Statement
	elseif(statement.kind == AstKind.FunctionCallStatement) then
		if not (statement.base.kind == AstKind.IndexExpression or statement.base.kind == AstKind.VariableExpression) then
			push("(", self:unparseExpression(statement.base, tabbing), ")");
		else
			push(self:unparseExpression(statement.base, tabbing));
		end
		push("(");
		for i, arg in ipairs(statement.args) do
			if i > 1 then
				push(",", self:optionalWhitespace());
			end
			push(self:unparseExpression(arg, tabbing));
		end
		push(")");

	-- Pass Self Function Call Statement
	elseif(statement.kind == AstKind.PassSelfFunctionCallStatement) then
		if not (statement.base.kind == AstKind.IndexExpression or statement.base.kind == AstKind.VariableExpression) then
			push("(", self:unparseExpression(statement.base, tabbing), ")");
		else
			push(self:unparseExpression(statement.base, tabbing));
		end
		push(":", statement.passSelfFunctionName, "(");
		for i, arg in ipairs(statement.args) do
			if i > 1 then
				push(",", self:optionalWhitespace());
			end
			push(self:unparseExpression(arg, tabbing));
		end
		push(")");

	elseif(statement.kind == AstKind.AssignmentStatement) then
		for i, primary_expr in ipairs(statement.lhs) do
			if i > 1 then
				push(",", self:optionalWhitespace());
			end
			push(self:unparseExpression(primary_expr, tabbing));
		end
		push(self:optionalWhitespace(), "=", self:optionalWhitespace());
		for i, expr in ipairs(statement.rhs) do
			if i > 1 then
				push(",", self:optionalWhitespace());
			end
			push(self:unparseExpression(expr, tabbing + 1));
		end

	-- Return Statement
	elseif(statement.kind == AstKind.ReturnStatement) then
		push("return");
		if(#statement.args > 0) then
			local exprcode = self:unparseExpression(statement.args[1], tabbing);
			push(self:whitespaceIfNeeded(exprcode), exprcode);
			for i = 2, #statement.args, 1 do
				exprcode = self:unparseExpression(statement.args[i], tabbing);
				push(",", self:optionalWhitespace(), exprcode);
			end
		end

	elseif self.luaVersion == LuaVersion.LuaU then
		local compoundOperators = {
			[AstKind.CompoundAddStatement] = "+=",
			[AstKind.CompoundSubStatement] = "-=",
			[AstKind.CompoundMulStatement] = "*=",
			[AstKind.CompoundDivStatement] = "/=",
			[AstKind.CompoundModStatement] = "%=",
			[AstKind.CompoundPowStatement] = "^=",
			[AstKind.CompoundConcatStatement] = "..=",
		}

		local operator = compoundOperators[statement.kind]
		if operator then
			push(self:unparseExpression(statement.lhs, tabbing), self:optionalWhitespace(), operator,
				self:optionalWhitespace(), self:unparseExpression(statement.rhs, tabbing));
		else
			logger:error(string.format("\\"%s\\" is not a valid unparseable statement in %s!", statement.kind, self.luaVersion))
		end
	end

	return self:tabs(tabbing, false) .. joinParts(parts);
end

function Unparser:unparseExpression(expression, tabbing)
	if not expression then
		return "nil"
	end
	if expression.isParenthesizedExpression then
		local unwrapped = {}
		for k, v in pairs(expression) do
			unwrapped[k] = v
		end
		unwrapped.isParenthesizedExpression = nil
		return "(" .. self:unparseExpression(unwrapped, tabbing) .. ")"
	end

	local parts = {};
	local function push(...)
		for i = 1, select('#', ...) do
			parts[#parts + 1] = select(i, ...)
		end
	end

	if(expression.kind == AstKind.BooleanExpression) then
		return expression.value and "true" or "false";
	end

	if(expression.kind == AstKind.NumberExpression) then
		local str = tostring(expression.value);
		if(str == "inf") then
			return "2e1024"
		end
		if(str == "-inf") then
			return "-2e1024"
		end
		if(str:sub(1, 2) == "0.") then
			str = str:sub(2);
		end
		return str;
	end

	if(expression.kind == AstKind.VariableExpression or expression.kind == AstKind.AssignmentVariable) then
		local name = expression.scope and expression.scope:getVariableName(expression.id);
		return name or ("_v_" .. tostring(expression.id or 0));
	end

	if(expression.kind == AstKind.StringExpression) then
		local value = expression.value or "";

		--> Long strings skip the escape table entirely; that is both smaller and
		--> less of a fingerprint for long payload blobs.
		if string.len(value) >= 24 then
			local encoded = longString(value);
			if encoded then
				self.longStringRatio = self.longStringRatio + 1;
				return encoded;
			end
		end

		local quote = self.escapeState and self.escapeState.quote or "\\"";
		if quote == "'" then
			--> the escape table emits \\" verbatim, so swap the two quote forms
			return "'" .. escapeString(value):gsub('\\\\"', '"') .. "'";
		end
		return "\\"" .. escapeString(value) .. "\\"";
	end

	if(expression.kind == AstKind.NilExpression) then
		return "nil";
	end

	if(expression.kind == AstKind.VarargExpression) then
		return "...";
	end

	local k = AstKind.OrExpression;
	if(expression.kind == k) then
		local lhs = self:unparseExpression(expression.lhs, tabbing) or "nil";
		local rhs = self:unparseExpression(expression.rhs, tabbing) or "nil";
		return lhs .. self:whitespaceIfNeeded2(lhs) .. "or" .. self:whitespaceIfNeeded(rhs) .. rhs;
	end

	k = AstKind.AndExpression;
	if(expression.kind == k) then
		local lhs = self:unparseExpression(expression.lhs, tabbing) or "nil";
		if(expression.lhs and expression.lhs.kind and Ast.astKindExpressionToNumber(expression.lhs.kind) >= Ast.astKindExpressionToNumber(k)) then
			lhs = "(" .. lhs .. ")";
		end

		local rhs = self:unparseExpression(expression.rhs, tabbing) or "nil";
		if(expression.rhs and expression.rhs.kind and Ast.astKindExpressionToNumber(expression.rhs.kind) >= Ast.astKindExpressionToNumber(k)) then
			rhs = "(" .. rhs .. ")";
		end

		return lhs .. self:whitespaceIfNeeded2(lhs) .. "and" .. self:whitespaceIfNeeded(rhs) .. rhs;
	end

	local comparisonOps = {
		[AstKind.LessThanExpression] = "<",
		[AstKind.GreaterThanExpression] = ">",
		[AstKind.LessThanOrEqualsExpression] = "<=",
		[AstKind.GreaterThanOrEqualsExpression] = ">=",
		[AstKind.NotEqualsExpression] = "~=",
		[AstKind.EqualsExpression] = "==",
	}

	local op = comparisonOps[expression.kind]
	if op then
		k = expression.kind
		local lhs = self:unparseExpression(expression.lhs, tabbing);
		if(Ast.astKindExpressionToNumber(expression.lhs.kind) >= Ast.astKindExpressionToNumber(k)) then
			lhs = "(" .. lhs .. ")";
		end

		local rhs = self:unparseExpression(expression.rhs, tabbing);
		if(Ast.astKindExpressionToNumber(expression.rhs.kind) >= Ast.astKindExpressionToNumber(k)) then
			rhs = "(" .. rhs .. ")";
		end

		return lhs .. self:optionalWhitespace() .. op .. self:optionalWhitespace() .. rhs;
	end

	k = AstKind.StrCatExpression
	if expression.kind == k then
		local lhs = self:unparseExpression(expression.lhs, tabbing)
		if Ast.astKindExpressionToNumber(expression.lhs.kind) >= Ast.astKindExpressionToNumber(k) then
			lhs = "(" .. lhs .. ")"
		end

		local rhs = self:unparseExpression(expression.rhs, tabbing)
		if Ast.astKindExpressionToNumber(expression.rhs.kind) >= Ast.astKindExpressionToNumber(k) then
			rhs = "(" .. rhs .. ")"
		end

		if self.numberCharsLookup[string.sub(lhs, #lhs, #lhs)] then
			lhs = lhs .. " "
		end

		return lhs .. self:optionalWhitespace() .. (tostring(rhs):sub(1, 1) == "." and ".. " or "..") .. self:optionalWhitespace() .. rhs
	end

	local arithmeticOps = {
		[AstKind.AddExpression] = "+",
		[AstKind.SubExpression] = "-",
		[AstKind.MulExpression] = "*",
		[AstKind.DivExpression] = "/",
		[AstKind.ModExpression] = "%",
		[AstKind.PowExpression] = "^",
	}

	op = arithmeticOps[expression.kind]
	if op then
		k = expression.kind
		local lhs = self:unparseExpression(expression.lhs, tabbing);
		if(Ast.astKindExpressionToNumber(expression.lhs.kind) >= Ast.astKindExpressionToNumber(k)) then
			lhs = "(" .. lhs .. ")";
		end

		local rhs = self:unparseExpression(expression.rhs, tabbing);
		if(Ast.astKindExpressionToNumber(expression.rhs.kind) >= Ast.astKindExpressionToNumber(k)) then
			rhs = "(" .. rhs .. ")";
		end

		if op == "-" and string.sub(rhs, 1, 1) == "-" then
			rhs = "(" .. rhs .. ")";
		end

		return lhs .. self:optionalWhitespace() .. op .. self:optionalWhitespace() .. rhs;
	end

	-- Unary Expressions
	k = AstKind.NotExpression;
	if(expression.kind == k) then
		local rhs = self:unparseExpression(expression.rhs, tabbing);
		if(Ast.astKindExpressionToNumber(expression.rhs.kind) >= Ast.astKindExpressionToNumber(k)) then
			rhs = "(" .. rhs .. ")";
		end

		return "not" .. self:whitespaceIfNeeded(rhs) .. rhs;
	end

	k = AstKind.NegateExpression;
	if(expression.kind == k) then
		local rhs = self:unparseExpression(expression.rhs, tabbing);
		if(Ast.astKindExpressionToNumber(expression.rhs.kind) >= Ast.astKindExpressionToNumber(k)) then
			rhs = "(" .. rhs .. ")";
		end

		if string.sub(rhs, 1, 1) == "-" then
			rhs = "(" .. rhs .. ")";
		end

		return "-" .. rhs;
	end

	k = AstKind.LenExpression;
	if(expression.kind == k) then
		local rhs = self:unparseExpression(expression.rhs, tabbing);
		if(Ast.astKindExpressionToNumber(expression.rhs.kind) >= Ast.astKindExpressionToNumber(k)) then
			rhs = "(" .. rhs .. ")";
		end

		return "#" .. rhs;
	end

	k = AstKind.IndexExpression;
	if(expression.kind == k or expression.kind == AstKind.AssignmentIndexing) then
		local base = self:unparseExpression(expression.base, tabbing);
		if(expression.base.kind == AstKind.VarargExpression or Ast.astKindExpressionToNumber(expression.base.kind) > Ast.astKindExpressionToNumber(k) or expression.base.kind == AstKind.StringExpression or expression.base.kind == AstKind.NumberExpression or expression.base.kind == AstKind.NilExpression) then
			base = "(" .. base .. ")";
		end

		-- Identifier Indexing e.g: x.y instead of x["y"];
		if(expression.index.kind == AstKind.StringExpression and self:isValidIdentifier(expression.index.value)) then
			return base .. "." .. expression.index.value;
		end

		-- Index never needs parens
		local index = self:unparseExpression(expression.index, tabbing);
		return base .. "[" .. index .. "]";
	end

	k = AstKind.FunctionCallExpression;
	if(expression.kind == k) then
		if not (expression.base.kind == AstKind.IndexExpression or expression.base.kind == AstKind.VariableExpression) then
			push("(", self:unparseExpression(expression.base, tabbing), ")");
		else
			push(self:unparseExpression(expression.base, tabbing));
		end
		push("(");
		for i, arg in ipairs(expression.args) do
			if i > 1 then
				push(",", self:optionalWhitespace());
			end
			push(self:unparseExpression(arg, tabbing));
		end
		push(")");
		return joinParts(parts);
	end

	k = AstKind.PassSelfFunctionCallExpression;
	if(expression.kind == k) then
		if not (expression.base.kind == AstKind.IndexExpression or expression.base.kind == AstKind.VariableExpression) then
			push("(", self:unparseExpression(expression.base, tabbing), ")");
		else
			push(self:unparseExpression(expression.base, tabbing));
		end
		push(":", expression.passSelfFunctionName, "(");
		for i, arg in ipairs(expression.args) do
			if i > 1 then
				push(",", self:optionalWhitespace());
			end
			push(self:unparseExpression(arg, tabbing));
		end
		push(")");
		return joinParts(parts);
	end

	k = AstKind.FunctionLiteralExpression;
	if(expression.kind == k) then
		push("function", "(");
		for i, arg in ipairs(expression.args) do
			if i > 1 then
				push(",", self:optionalWhitespace());
			end
			if(arg.kind == AstKind.VarargExpression) then
				push("...");
			else
				local name = arg.scope and arg.scope:getVariableName(arg.id);
				push(name or ("_arg_" .. tostring(arg.id or 0)));
			end
		end
		push(")");
		local bodyCode = self:unparseBlock(expression.body, tabbing);
		push(self:newline(false), bodyCode, self:newline(false),
			self:whitespaceIfNeeded2(bodyCode, self:tabs(tabbing, true)), "end");
		return joinParts(parts);
	end

	k = AstKind.TableConstructorExpression;
	if(expression.kind == k) then
		if(#expression.entries == 0) then return "{}" end;

		local inlineTable = #expression.entries <= 3;
		local tableTabbing = tabbing + 1;

		push("{");
		if inlineTable then
			push(self:optionalWhitespace());
		else
			push(self:optionalWhitespace(self:newline() .. self:tabs(tableTabbing)));
		end

		local p = false;
		for i, entry in ipairs(expression.entries) do
			p = true;
			local sep = self.prettyPrint and "," or (math.random(1, 2) == 1 and "," or ";");
			if i > 1 and not inlineTable then
				push(sep, self:optionalWhitespace(self:newline() .. self:tabs(tableTabbing)));
			elseif i > 1 then
				push(sep, self:optionalWhitespace());
			end
			if(entry.kind == AstKind.KeyedTableEntry) then
				if(entry.key.kind == AstKind.StringExpression and self:isValidIdentifier(entry.key.value)) then
					push(entry.key.value);
				else
					push("[", self:unparseExpression(entry.key, tableTabbing), "]");
				end
				push(self:optionalWhitespace(), "=", self:optionalWhitespace(), self:unparseExpression(entry.value, tableTabbing));
			else
				push(self:unparseExpression(entry.value, tableTabbing));
			end
		end

		if inlineTable then
			return joinParts(parts) .. self:optionalWhitespace() .. "}";
		end

		return joinParts(parts) .. self:optionalWhitespace((p and "," or "") .. self:newline() .. self:tabs(tabbing)) .. "}";
	end

	if (self.luaVersion == LuaVersion.LuaU) then
		k = AstKind.IfElseExpression
		if(expression.kind == k) then
			push("if ");
			push(self:unparseExpression(expression.condition));
			push(" then ");
			push(self:unparseExpression(expression.true_value));
			for _, elseifexp in pairs(expression.elseifs) do
				push(" elseif ");
				push(self:unparseExpression(elseifexp.condition));
				push(" then ");
				push(self:unparseExpression(elseifexp.value));
			end
			push(" else ");
			push(self:unparseExpression(expression.false_value));
			return joinParts(parts);
		end
	end

	logger:error(string.format("\\"%s\\" is not a valid unparseable expression", expression.kind));
end

return Unparser
`,"prometheus.util":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- util.lua
--
-- This Script provides some utility functions for Prometheus.

local function lookupify(tb)
	local tb2 = {};
	for _, v in ipairs(tb) do
		tb2[v] = true
	end
	return tb2
end

local function unlookupify(tb)
	local tb2 = {};
	for v, _ in pairs(tb) do
		table.insert(tb2, v);
	end
	return tb2;
end

-- Byte escaping is a visible fingerprint: a fixed table means every build the
-- same tool produces can be recognised by its escapes alone. Each build draws
-- its own style instead, so two outputs from the same settings no longer share
-- one. Only forms the target version accepts are used: decimal escapes exist in
-- every Lua, \\xNN only from 5.2 on.
local escapeStyles = {
	hex = function(byte)
		return string.format("\\\\x%02x", byte);
	end,
	decimal = function(byte)
		return string.format("\\\\%03d", byte);
	end,
};

local mnemonicNames = {
	[7] = "a", [8] = "b", [9] = "t", [10] = "n", [11] = "v", [12] = "f", [13] = "r",
};

local escapeState = {
	style = "decimal",
	preferMnemonic = false,
	quote = "\\"",
};

-- Called once per pipeline run, after the generator has been seeded, so the
-- choice is reproducible for a given seed and different between seeds.
local function prepareEscape(luaVersion)
	escapeState.preferMnemonic = math.random(1, 2) == 1;
	escapeState.quote = math.random(1, 2) == 1 and "'" or "\\"";

	--> \\xNN is understood from Lua 5.2 on; plain 5.1 targets only know the
	--> decimal form. \\u{...} is deliberately unused: it encodes a codepoint as
	--> UTF-8, so bytes above 127 would change value.
	if luaVersion == "LuaU" then
		escapeState.style = ({"hex", "decimal"})[math.random(1, 2)];
	else
		escapeState.style = "decimal";
	end
end

local function escape(str)
	local style = escapeState.style;
	local numeric = escapeStyles[style] or escapeStyles.decimal;
	local preferMnemonic = escapeState.preferMnemonic;

	return (str:gsub(".", function(char)
		local byte = string.byte(char)

		if byte == 92 then
			return "\\\\\\\\";
		end
		if byte == 34 then
			return "\\\\\\"";
		end
		if byte == 39 then
			if style == "hex" then
				return "\\\\'";
			end
			return numeric(byte);
		end

		if preferMnemonic and mnemonicNames[byte] then
			return "\\\\" .. mnemonicNames[byte];
		end

		if byte >= 32 and byte <= 126 then
			return char;
		end

		return numeric(byte);
	end));
end

local function chararray(str)
	local tb = {};
	for i = 1, str:len(), 1 do
		table.insert(tb, str:sub(i, i));
	end
	return tb;
end

local function keys(tb)
	local keyset = {}
	local n=0
	for k, _ in pairs(tb) do
		n = n + 1
		keyset[n] = k
	end
	return keyset
end

local utf8char;
do
	local string_char = string.char
	function utf8char(cp)
	  if cp < 128 then
		return string_char(cp)
	  end
	  local suffix = cp % 64
	  local c4 = 128 + suffix
	  cp = (cp - suffix) / 64
	  if cp < 32 then
		return string_char(192 + cp, c4)
	  end
	  suffix = cp % 64
	  local c3 = 128 + suffix
	  cp = (cp - suffix) / 64
	  if cp < 16 then
		return string_char(224 + cp, c3, c4)
	  end
	  suffix = cp % 64
	  cp = (cp - suffix) / 64
	  return string_char(240 + cp, 128 + suffix, c3, c4)
	end
  end

local function shuffle(tb)
	for i = #tb, 2, -1 do
		local j = math.random(i)
		tb[i], tb[j] = tb[j], tb[i]
	end
	return tb
end

local function readonly(obj)
	local r = newproxy(true);
	getmetatable(r).__index = obj;
	return r;
end

local function generateTrapCode(varName)
	varName = varName or "_trap";
	local seed = math.random(1000000, 99999999);
	local a = math.random(1000, 9999) * 2 + 1;
	local c = math.random(10000, 99999) * 2 + 1;
	local m = 4294967296;
	return string.format(
		"local %s = function() local _s = %d; local _t = {}; _t[_t] = _t; local _f; _f = function(_x) _s = (_s * %d + %d) %% %d; return _t[_f]; end; return _f(_s)(_s); end;",
		varName, seed, a, c, m
	);
end

return {
	lookupify = lookupify,
	unlookupify = unlookupify,
	escape = escape,
	prepareEscape = prepareEscape,
	escapeState = escapeState,
	chararray = chararray,
	keys = keys,
	shuffle = shuffle,
	utf8char = utf8char,
	readonly = readonly,
	generateTrapCode = generateTrapCode,
}
`,"prometheus.visitast":`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- visitast.lua
--
-- This Script provides a utility function for visiting each node of an AST.

local Ast = require("prometheus.ast");
local util = require("prometheus.util");

local AstKind = Ast.AstKind;
local lookupify = util.lookupify;

local visitAst, visitBlock, visitStatement, visitExpression;

function visitAst(ast, previsit, postvisit, data)
	ast.isAst = true;
	data = data or {};
	data.scopeStack = {};
	data.functionData = {
		depth = 0;
		scope = ast.body.scope;
		node = ast;
	};
	data.scope = ast.globalScope;
	data.globalScope = ast.globalScope;
	if(type(previsit) == "function") then
		local node, skip = previsit(ast, data);
		ast = node or ast;
		if skip then
			return ast;
		end
	end

	-- Is Function Block because global scope is treated like a Function
	visitBlock(ast.body, previsit, postvisit, data, true);

	if(type(postvisit) == "function") then
		ast = postvisit(ast, data) or ast;
	end
	return ast;
end

local compundStats = lookupify{
	AstKind.CompoundAddStatement,
	AstKind.CompoundSubStatement,
	AstKind.CompoundMulStatement,
	AstKind.CompoundDivStatement,
	AstKind.CompoundModStatement,
	AstKind.CompoundPowStatement,
	AstKind.CompoundConcatStatement,
}

function visitBlock(block, previsit, postvisit, data, isFunctionBlock)
	block.isBlock = true;
	block.isFunctionBlock = isFunctionBlock or false;
	data.scope = block.scope;
	local parentBlockData = data.blockData;
	data.blockData = {};
	table.insert(data.scopeStack, block.scope);
	if(type(previsit) == "function") then
		local node, skip = previsit(block, data);
		block = node or block;
		if skip then
			data.scope = table.remove(data.scopeStack);
			return block
		end
	end

	local i = 1;
	while i <= #block.statements do
		local statement = table.remove(block.statements, i);
		i = i - 1;
		local returnedStatements = {visitStatement(statement, previsit, postvisit, data)};
		for j, statement in ipairs(returnedStatements) do
			i = i + 1;
			table.insert(block.statements, i, statement);
		end
		i = i + 1;
	end

	if(type(postvisit) == "function") then
		block = postvisit(block, data) or block;
	end
	data.scope = table.remove(data.scopeStack);
	data.blockData = parentBlockData;
	return block;
end

function visitStatement(statement, previsit, postvisit, data)
	statement.isStatement = true;
	if(type(previsit) == "function") then
		local node, skip = previsit(statement, data);
		statement = node or statement;
		if skip then
			return statement;
		end
	end

	-- Visit Child Nodes of Statement
	if(statement.kind == AstKind.ReturnStatement) then
		for i, expression in ipairs(statement.args) do
			statement.args[i] = visitExpression(expression, previsit, postvisit, data);
		end
	elseif(statement.kind == AstKind.PassSelfFunctionCallStatement or statement.kind == AstKind.FunctionCallStatement) then
		statement.base = visitExpression(statement.base, previsit, postvisit, data);
		for i, expression in ipairs(statement.args) do
			statement.args[i] = visitExpression(expression, previsit, postvisit, data);
		end
	elseif(statement.kind == AstKind.AssignmentStatement) then
		for i, primaryExpr in ipairs(statement.lhs) do
			statement.lhs[i] = visitExpression(primaryExpr, previsit, postvisit, data);
		end
		for i, expression in ipairs(statement.rhs) do
			statement.rhs[i] = visitExpression(expression, previsit, postvisit, data);
		end
	elseif(statement.kind == AstKind.FunctionDeclaration or statement.kind == AstKind.LocalFunctionDeclaration) then
		local parentFunctionData = data.functionData;
		data.functionData = {
			depth = parentFunctionData.depth + 1;
			scope = statement.body.scope;
			node = statement;
		};
		statement.body = visitBlock(statement.body, previsit, postvisit, data, true);
		data.functionData = parentFunctionData;
	elseif(statement.kind == AstKind.DoStatement) then
		statement.body = visitBlock(statement.body, previsit, postvisit, data, false);
	elseif(statement.kind == AstKind.WhileStatement) then
		statement.condition = visitExpression(statement.condition, previsit, postvisit, data);
		statement.body = visitBlock(statement.body, previsit, postvisit, data, false);
	elseif(statement.kind == AstKind.RepeatStatement) then
		statement.body = visitBlock(statement.body, previsit, postvisit, data);
		statement.condition = visitExpression(statement.condition, previsit, postvisit, data);
	elseif(statement.kind == AstKind.ForStatement) then
		statement.initialValue = visitExpression(statement.initialValue, previsit, postvisit, data);
		statement.finalValue = visitExpression(statement.finalValue, previsit, postvisit, data);
		statement.incrementBy = visitExpression(statement.incrementBy, previsit, postvisit, data);
		statement.body = visitBlock(statement.body, previsit, postvisit, data, false);
	elseif(statement.kind == AstKind.ForInStatement) then
		for i, expression in ipairs(statement.expressions) do
			statement.expressions[i] = visitExpression(expression, previsit, postvisit, data);
		end
		statement.body = visitBlock(statement.body, previsit, postvisit, data, false);
	elseif(statement.kind == AstKind.IfStatement) then
		statement.condition = visitExpression(statement.condition, previsit, postvisit, data);
		statement.body = visitBlock(statement.body, previsit, postvisit, data, false);
		for i, eif in ipairs(statement.elseifs) do
			eif.condition = visitExpression(eif.condition, previsit, postvisit, data);
			eif.body = visitBlock(eif.body, previsit, postvisit, data, false);
		end
		if(statement.elsebody) then
			statement.elsebody = visitBlock(statement.elsebody, previsit, postvisit, data, false);
		end
	elseif(statement.kind == AstKind.LocalVariableDeclaration) then
		for i, expression in ipairs(statement.expressions) do
			statement.expressions[i] = visitExpression(expression, previsit, postvisit, data);
		end
	elseif compundStats[statement.kind] then
		statement.lhs = visitExpression(statement.lhs, previsit, postvisit, data);
		statement.rhs = visitExpression(statement.rhs, previsit, postvisit, data);
	end

	if(type(postvisit) == "function") then
		local statements = {postvisit(statement, data)};
		if #statements > 0 then
			return unpack(statements);
		end
	end

	return statement;
end

local binaryExpressions = lookupify{
	AstKind.OrExpression,
	AstKind.AndExpression,
	AstKind.LessThanExpression,
	AstKind.GreaterThanExpression,
	AstKind.LessThanOrEqualsExpression,
	AstKind.GreaterThanOrEqualsExpression,
	AstKind.NotEqualsExpression,
	AstKind.EqualsExpression,
	AstKind.StrCatExpression,
	AstKind.AddExpression,
	AstKind.SubExpression,
	AstKind.MulExpression,
	AstKind.DivExpression,
	AstKind.ModExpression,
	AstKind.PowExpression,
}
function visitExpression(expression, previsit, postvisit, data)
	expression.isExpression = true;
	if(type(previsit) == "function") then
		local node, skip = previsit(expression, data);
		expression = node or expression;
		if skip then
			return expression;
		end
	end

	if(binaryExpressions[expression.kind]) then
		expression.lhs = visitExpression(expression.lhs, previsit, postvisit, data);
		expression.rhs = visitExpression(expression.rhs, previsit, postvisit, data);
	end

	if(expression.kind == AstKind.NotExpression or expression.kind == AstKind.NegateExpression or expression.kind == AstKind.LenExpression) then
		expression.rhs = visitExpression(expression.rhs, previsit, postvisit, data);
	end

	if(expression.kind == AstKind.PassSelfFunctionCallExpression or expression.kind == AstKind.FunctionCallExpression) then
		expression.base = visitExpression(expression.base, previsit, postvisit, data);
		for i, arg in ipairs(expression.args) do
			expression.args[i] = visitExpression(arg, previsit, postvisit, data);
		end
	end

	if(expression.kind == AstKind.FunctionLiteralExpression) then
		local parentFunctionData = data.functionData;
		data.functionData = {
			depth = parentFunctionData.depth + 1;
			scope = expression.body.scope;
			node = expression;
		};
		expression.body = visitBlock(expression.body, previsit, postvisit, data, true);
		data.functionData = parentFunctionData;
	end

	if(expression.kind == AstKind.TableConstructorExpression) then
		for i, entry in ipairs(expression.entries) do
			if entry.kind == AstKind.KeyedTableEntry then
				entry.key = visitExpression(entry.key, previsit, postvisit, data);
			end
			entry.value = visitExpression(entry.value, previsit, postvisit, data);
		end
	end

	if(expression.kind == AstKind.IndexExpression or expression.kind == AstKind.AssignmentIndexing) then
		expression.base = visitExpression(expression.base, previsit, postvisit, data);
		expression.index = visitExpression(expression.index, previsit, postvisit, data);
	end
	if(expression.kind == AstKind.IfElseExpression) then
		expression.condition = visitExpression(expression.condition, previsit, postvisit, data);
		expression.true_value = visitExpression(expression.true_value, previsit, postvisit, data);
		for i, elif in pairs(expression.elseifs) do
			elif.condition = visitExpression(elif.condition, previsit, postvisit, data);
			elif.value = visitExpression(elif.value, previsit, postvisit, data);
		end
		expression.false_value = visitExpression(expression.false_value, previsit, postvisit, data);
	end

	if(type(postvisit) == "function") then
		expression = postvisit(expression, data) or expression;
	end
	return expression;
end

return visitAst;
`,"prometheus.watermark_banner":`-- This Script is Part of the Prometheus Obfuscator
-- watermark_banner.lua
-- Generates formatted ASCII banners for script watermarking

local WatermarkBanner = {}

-- Neutral banner: rendered from the watermark text itself so the generated
-- file never carries a fixed, searchable signature.
local DEFAULT_BANNER = (function()
	local rows = {
		"@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@",
		"@@                                                        @@",
	}
	local words = { "P", "R", "O", "T", "E", "C", "T", "E", "D" }
	local line = "@@          "
	for i = 1, #words do
		line = line .. words[i] .. "   "
	end
	rows[#rows + 1] = line .. string.rep(" ", math.max(0, 58 - #line)) .. "@@"
	rows[#rows + 1] = "@@                                                        @@"
	rows[#rows + 1] = "@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@"
	return table.concat(rows, "\\n")
end)()

function WatermarkBanner.formatBanner(text)
	if not text or text == "" or text == false then
		return nil
	end

	if type(text) ~= "string" then
		text = tostring(text)
	end

	local clean = text:gsub("\\r", "")
	if clean == "" then
		return nil
	end

	-- Very short inputs get the neutral banner so the generated file still
	-- carries a stable, non-identifying marker block instead of a one-letter
	-- frame. Longer inputs are framed verbatim by the generic path below.
	if #clean < 4 then
		return DEFAULT_BANNER
	end

	-- Generic multi-line text framed with @ border of width 60
	local lines = {}
	for line in clean:gmatch("([^\\n]+)") do
		table.insert(lines, line)
	end
	if #lines == 0 then
		lines = { clean }
	end

	local bannerWidth = 60
	local innerWidth = bannerWidth - 4 -- 2 chars for '@@' on each side

	local out = { string.rep("@", bannerWidth), "@@" .. string.rep(" ", innerWidth) .. "@@" }
	for _, l in ipairs(lines) do
		local trimmed = l:sub(1, innerWidth)
		local pad = math.max(0, math.floor((innerWidth - #trimmed) / 2))
		local rightPad = math.max(0, innerWidth - #trimmed - pad)
		local lineFormatted = "@@" .. string.rep(" ", pad) .. trimmed .. string.rep(" ", rightPad) .. "@@"
		table.insert(out, lineFormatted)
	end
	table.insert(out, "@@" .. string.rep(" ", innerWidth) .. "@@")
	table.insert(out, string.rep("@", bannerWidth))

	return table.concat(out, "\\n")
end

return WatermarkBanner
`,prometheus:`-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- prometheus.lua
--
-- This file is the entrypoint for Prometheus

-- Configure package.path for require
local function script_path()
	local str = debug.getinfo(2, "S").source:sub(2)
	return str:match("(.*[/%\\\\])")
end

local oldPkgPath = package.path;
package.path = script_path() .. "?.lua;" .. package.path;

-- Math.random Fix for Lua5.1
-- Check if fix is needed
if not pcall(function()
    return math.random(1, 2^40);
end) then
    local oldMathRandom = math.random;
    math.random = function(a, b)
        if not a and b then
            return oldMathRandom();
        end
        if not b then
            return math.random(1, a);
        end
        if a > b then
            a, b = b, a;
        end
        local diff = b - a;
        assert(diff >= 0);
        if diff > 2 ^ 31 - 1 then
            return math.floor(oldMathRandom() * diff + a);
        else
            return oldMathRandom(a, b);
        end
    end
end

-- newproxy polyfill
_G.newproxy = _G.newproxy or function(arg)
    if arg then
        return setmetatable({}, {});
    end
    return {};
end


-- Require Prometheus Submodules
local Pipeline = require("prometheus.pipeline");
local highlight = require("highlightlua");
local colors = require("colors");
local Logger = require("logger");
local Presets = require("presets");
local Config = require("config");
local util = require("prometheus.util");

-- Restore package.path
package.path = oldPkgPath;

-- Export
return {
    Pipeline = Pipeline;
    colors = colors;
    Config = util.readonly(Config); -- Readonly
    Logger = Logger;
    highlight = highlight;
    Presets = Presets;
}

`};function d(e){let t=``;for(;e.includes(`]${t}]`)||e.endsWith(`]${t}`);)t+=`=`;return`[${t}[${e}]${t}]`}let f=null;function p(e){if(typeof process<`u`&&process.versions?.node){let t=e.startsWith(`/@fs/`)?e.slice(4):e;if(t.startsWith(`file://`))try{return new URL(t).pathname.replace(/^\/([A-Za-z]:)/,`$1`)}catch{}return t=t.replace(/^\/([A-Za-z]:)/,`$1`),t}return e}async function m(){return f||(f=import(`./dist-CklytmtQ.js`).then(e=>/* @__PURE__ */ c(e.default,1)).then(e=>{let t=globalThis.wasmoon?.LuaFactory,n=e.LuaFactory,r=e.default?.LuaFactory,i=t??n??r;if(typeof i!=`function`)throw Error(`Unable to resolve LuaFactory export from wasmoon.`);return i}),f)}const h=Object.entries(u).map(([e,t])=>{let n=`@/src/${e.split(`.`).join(`/`)}.lua`;return`
package.preload[ ${d(e)} ] = function(...)
  local chunk, err = load(${d(t)}, ${d(n)}, "t")
  if not chunk then
    error(err)
  end
  return chunk(...)
end`}).join(`
`);function g(e){return`
_G.arg = _G.arg or {}
${h}

local logs = {}
local unpackFn = table.unpack or unpack
local function pushLog(level, ...)
  local parts = {}
  for i = 1, select("#", ...) do
    parts[#parts + 1] = tostring(select(i, ...))
  end
  if type(_G.__prometheusPushLog) == "function" then
    _G.__prometheusPushLog(level, unpackFn(parts))
  end
  logs[#logs + 1] = { level = level, message = table.concat(parts, " ") }
end

if not math.log10 then
  math.log10 = function(value)
    return math.log(value, 10)
  end
end

local Prometheus = require("prometheus")
Prometheus.Logger.logLevel = Prometheus.Logger.LogLevel.Info
Prometheus.colors.enabled = false
Prometheus.Logger.debugCallback = function(...) pushLog("debug", ...) end
Prometheus.Logger.logCallback = function(...) pushLog("info", ...) end
Prometheus.Logger.warnCallback = function(...) pushLog("warn", ...) end
Prometheus.Logger.errorCallback = function(...)
  pushLog("error", ...)
  error(table.concat((function(...)
    local parts = {}
    for i = 1, select("#", ...) do
      parts[#parts + 1] = tostring(select(i, ...))
    end
    return parts
  end)(...), " "))
end

local ok, outputOrError = xpcall(function()
  local preset = ${d(e.preset)}
  local source = ${d(e.source)}
  local filename = ${d(e.filename)}
  local config = {}
  for key, value in pairs(Prometheus.Presets[preset]) do
    config[key] = value
  end

  config.LuaVersion = ${d(e.luaVersion)}
  config.PrettyPrint = ${e.prettyPrint?`true`:`false`}
  config.Seed = ${Math.max(1,Math.floor(e.seed))}
  ${e.watermark===void 0?`config.Watermark = ""`:`config.Watermark = ${d(e.watermark)}`}
  ${e.executorSafe===void 0?``:`
  for _, step in ipairs(config.Steps or {}) do
    if step.Name == "AntiTamper" then
      step.Settings = step.Settings or {}
      step.Settings.ExecutorSafe = ${e.executorSafe?`true`:`false`}
    end
  end`}

  return Prometheus.Pipeline:fromConfig(config):apply(source, filename)
end, debug.traceback)

return { ok = ok, output = ok and outputOrError or "", error = ok and "" or outputOrError, logs = logs }
`}function _(e){return`
local logs = {}
local unpackFn = table.unpack or unpack
local function pushLog(level, ...)
  local parts = {}
  for i = 1, select("#", ...) do
    parts[#parts + 1] = tostring(select(i, ...))
  end
  if type(_G.__prometheusPushLog) == "function" then
    _G.__prometheusPushLog(level, unpackFn(parts))
  end
  logs[#logs + 1] = { level = level, message = table.concat(parts, " ") }
end

print = function(...)
  pushLog("info", ...)
end
warn = function(...)
  pushLog("warn", ...)
end

unpack = table.unpack or unpack
newproxy = newproxy or function(b)
  local t = {}
  if b then setmetatable(t, {}) end
  return t
end
if not bit32 then
  bit32 = {
    bxor = function(a, b)
      local r, m = 0, 1
      while a > 0 or b > 0 do
        local ra, rb = a % 2, b % 2
        if ra ~= rb then r = r + m end
        a, b, m = math.floor(a / 2), math.floor(b / 2), m * 2
      end
      return r
    end,
    band = function(a, b)
      local r, m = 0, 1
      while a > 0 and b > 0 do
        if a % 2 == 1 and b % 2 == 1 then r = r + m end
        a, b, m = math.floor(a / 2), math.floor(b / 2), m * 2
      end
      return r
    end,
    btest = function(a, b)
      while a > 0 and b > 0 do
        if a % 2 == 1 and b % 2 == 1 then return true end
        a, b = math.floor(a / 2), math.floor(b / 2)
      end
      return false
    end,
  }
end
math.clamp = math.clamp or function(v, min, max)
  if v < min then return min end
  if v > max then return max end
  return v
end
math.sign = math.sign or function(v)
  if v > 0 then return 1 elseif v < 0 then return -1 else return 0 end
end
math.round = math.round or function(v)
  return math.floor(v + 0.5)
end

local ok, err = xpcall(function()
  local chunk, loadErr = load(${d(e.source)}, ${d(e.filename)}, "t")
  if not chunk then
    error(loadErr)
  end
  chunk()
end, debug.traceback)

if not ok then
  pushLog("error", err)
end

return { ok = ok, output = "", error = ok and "" or err, logs = logs }
`}function v(e){return Array.isArray(e)?e.map(e=>{let t=e;return{level:t.level===`warn`||t.level===`error`||t.level===`debug`?t.level:`info`,message:String(t.message??``)}}):[]}async function y(e){let t=[],n=null;try{n=await new(await(m()))(p(l)).createEngine({openStandardLibs:!0});let t=await n.doString(g(e)),r=t.ok!==!1,i=String(t.output??``),a=String(t.error??`Prometheus failed`),o=v(t.logs);return r?{ok:!0,output:i,logs:o}:{ok:!1,error:a,logs:o}}catch(e){return{ok:!1,error:e instanceof Error?e.message:String(e),logs:t}}finally{n?.global.close()}}async function b(e,t){let n=null;try{n=await new(await(m()))(p(l)).createEngine({openStandardLibs:!0}),n.global.set?.(`__prometheusPushLog`,(e,...n)=>{let r={level:e===`warn`||e===`error`||e===`debug`?e:`info`,message:n.map(e=>String(e)).join(` `)};t?.(r)});let r=await n.doString(_(e)),i=r.ok!==!1,a=String(r.output??``),o=String(r.error??`Script execution failed`),s=v(r.logs);return i?{ok:!0,output:a,logs:s}:{ok:!1,error:o,logs:s}}catch(e){return{ok:!1,error:e instanceof Error?e.message:String(e),logs:[]}}finally{n?.global.close()}}export{c as n,b as runLuaScript,y as runPrometheus,o as t};