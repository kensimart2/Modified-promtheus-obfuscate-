-- This Script is Part of the Prometheus Obfuscator by levno-710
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
