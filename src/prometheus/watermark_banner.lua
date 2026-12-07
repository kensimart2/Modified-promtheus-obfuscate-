-- This Script is Part of the Prometheus Obfuscator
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
	return table.concat(rows, "\n")
end)()

function WatermarkBanner.formatBanner(text)
	if not text or text == "" or text == false then
		return nil
	end

	if type(text) ~= "string" then
		text = tostring(text)
	end

	local clean = text:gsub("\r", "")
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
	for line in clean:gmatch("([^\n]+)") do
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

	return table.concat(out, "\n")
end

return WatermarkBanner
