-- This Script is Part of the Prometheus Obfuscator by levno-710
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
-- every Lua, \xNN only from 5.2 on.
local escapeStyles = {
	hex = function(byte)
		return string.format("\\x%02x", byte);
	end,
	decimal = function(byte)
		return string.format("\\%03d", byte);
	end,
};

local mnemonicNames = {
	[7] = "a", [8] = "b", [9] = "t", [10] = "n", [11] = "v", [12] = "f", [13] = "r",
};

local escapeState = {
	style = "decimal",
	preferMnemonic = false,
	quote = "\"",
};

-- Called once per pipeline run, after the generator has been seeded, so the
-- choice is reproducible for a given seed and different between seeds.
local function prepareEscape(luaVersion)
	escapeState.preferMnemonic = math.random(1, 2) == 1;
	escapeState.quote = math.random(1, 2) == 1 and "'" or "\"";

	--> \xNN is understood from Lua 5.2 on; plain 5.1 targets only know the
	--> decimal form. \u{...} is deliberately unused: it encodes a codepoint as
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
			return "\\\\";
		end
		if byte == 34 then
			return "\\\"";
		end
		if byte == 39 then
			if style == "hex" then
				return "\\'";
			end
			return numeric(byte);
		end

		if preferMnemonic and mnemonicNames[byte] then
			return "\\" .. mnemonicNames[byte];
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
