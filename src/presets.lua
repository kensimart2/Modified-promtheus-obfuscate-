-- This Script is Part of the Prometheus Obfuscator by levno-710
--
-- presets.lua
--
-- This Script provides the predefined obfuscation presets for Prometheus

return {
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
					ExecutorSafe = true,
					EngineGrid = true,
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
					LocalWrapperThreshold = 0.5,
					LocalWrapperCount = 1,
					LocalWrapperArgCount = 4,
					MaxWrapperOffset = 128,
				},
			},
			{
				Name = "Obfuscation Palette",
				Settings = {
					Decoys = 2,
					Intensity = 2,
				},
			},
			{ Name = "WrapInFunction", Settings = {} },
		},
	},
}
