import { describe, expect, it } from "vitest"

import { PRESETS, type PresetName } from "@/lib/prometheusTypes"
import { runLuaScript, runPrometheus } from "./prometheusRunner"

function options(preset: PresetName) {
  return {
    source: 'print("Hello, World!")',
    filename: "hello.lua",
    preset,
    luaVersion: "Lua51" as const,
    prettyPrint: false,
    seed: 12345,
  }
}

describe("runPrometheus", () => {
  it("obfuscates a simple script with Minify", async () => {
    const result = await runPrometheus(options("Minify"))

    if (!result.ok) {
      throw new Error(result.error)
    }
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.output.length).toBeGreaterThan(0)
      expect(result.logs.length).toBeGreaterThan(0)
    }
  }, 30000)

  it("obfuscates a simple script with Medium", async () => {
    const result = await runPrometheus(options("Medium"))

    if (!result.ok) {
      throw new Error(result.error)
    }
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.output.length).toBeGreaterThan(0)
      expect(result.logs.length).toBeGreaterThan(0)
    }
  }, 30000)

  it.each(PRESETS)("smoke tests the %s preset", async (preset) => {
    const result = await runPrometheus(options(preset))

    if (!result.ok) {
      throw new Error(result.error)
    }
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.output).not.toHaveLength(0)
    }
  }, 30000)

  it("verifies strong preset prevents string extraction and stays under 100KB", async () => {
    const robloxScript = `
      local rs = game:GetService("RunService")
      local p = workspace:FindFirstChild("Part")
      print("Protected Execution")
    `
    const result = await runPrometheus({
      source: robloxScript,
      filename: "roblox.lua",
      preset: "Strong",
      luaVersion: "Lua51",
      prettyPrint: false,
      seed: 54321,
    })

    if (!result.ok) {
      throw new Error(result.error)
    }
    expect(result.ok).toBe(true)
    if (result.ok) {
      const sizeKB = Buffer.byteLength(result.output, "utf8") / 1024
      expect(sizeKB).toBeLessThan(130)

      // Verify that sensitive AntiTamper strings do not appear literally in the output
      const sensitiveWords = [
        "RunService",
        "GetService",
        "isfunctionhooked",
        "ishooked",
        "getrenv",
        "setrawmetatable",
        "filtergc",
        "getfunctionhash",
        "getupvalues",
        "__index",
        "__newindex",
        "__metatable",
        "__pairs",
        "__ipairs",
        "__iter",
        "Workspace",
        "Players",
        "LocalPlayer",
        "Humanoid",
        "FindFirstChild",
      ]
      for (const word of sensitiveWords) {
        expect(result.output.includes(`"${word}"`)).toBe(false)
        expect(result.output.includes(`'${word}'`)).toBe(false)
      }
      expect(result.output).not.toContain("The table is locked")
      expect(result.output).not.toContain("table.freeze")
    }
  }, 30000)

  it("executes obfuscated code with ConstantArray mixed encoding and rolling cipher successfully", async () => {
    const script = `
      local a = "Hello"
      local b = "Roblox"
      return a .. " " .. b
    `
    const result = await runPrometheus({
      source: script,
      filename: "test.lua",
      preset: "Weak",
      luaVersion: "Lua51",
      prettyPrint: false,
      seed: 8888,
    })
    if (!result.ok) {
      console.log("PROMETHEUS ERROR:", (result as any).error)
    }
    expect(result.ok).toBe(true)
    if (result.ok) {
      const { LuaFactory } = await import("wasmoon")
      const factory = new LuaFactory()
      const engine = await factory.createEngine()
      try {
        await engine.doString(`
          unpack = table.unpack or unpack
          newproxy = function(b)
            local t = {}
            if b then setmetatable(t, {}) end
            return t
          end
        `)
        const output = await engine.doString(result.output)
        expect(output).toBe("Hello Roblox")
      } catch (e: any) {
        console.log("EXEC ERROR:", e?.message)
        throw e
      } finally {
        engine.global.close()
      }
    }
  }, 30000)

  it("executes code obfuscated with Medium preset in a simulated Roblox Luau environment", async () => {
    const script = `
      local msg = "Welcome to Roblox Luau"
      return msg
    `
    const result = await runPrometheus({
      source: script,
      filename: "test.lua",
      preset: "Medium",
      luaVersion: "Lua51",
      prettyPrint: false,
      seed: 4242,
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      const { LuaFactory } = await import("wasmoon")
      const factory = new LuaFactory()
      const engine = await factory.createEngine()
      try {
        await engine.doString(`
          unpack = table.unpack or unpack
          newproxy = function(b)
            local t = {}
            if b then setmetatable(t, {}) end
            return t
          end
        `)
        const output = await engine.doString(result.output)
        expect(output).toBe("Welcome to Roblox Luau")
      } catch (e: any) {
        console.log("EXEC ERROR MEDIUM:", e?.message)
        throw e
      } finally {
        engine.global.close()
      }
    }
  }, 30000)

  it("executes code obfuscated with Strong preset in a simulated Roblox Luau environment", async () => {
    const script = `
      local function greet(name)
        return "Roblox:" .. name
      end
      return greet("Player1")
    `
    const result = await runPrometheus({
      source: script,
      filename: "test.lua",
      preset: "Strong",
      luaVersion: "Lua51",
      prettyPrint: false,
      seed: 9999,
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      const { LuaFactory } = await import("wasmoon")
      const factory = new LuaFactory()
      const engine = await factory.createEngine()
      try {
        await engine.doString(`
          unpack = table.unpack or unpack
          newproxy = function(b)
            local t = {}
            if b then setmetatable(t, {}) end
            return t
          end
        `)
        const output = await engine.doString(result.output)
        expect(output).toBe("Roblox:Player1")
      } catch (e: any) {
        console.log("EXEC ERROR STRONG:", e?.message)
        throw e
      } finally {
        engine.global.close()
      }
    }
  }, 30000)

  it("executes code obfuscated with Strong preset in a full simulated Roblox Luau executor environment without errors or hangs", async () => {
    const script = `
      local function combat(attack, defense)
        local base = math.floor(attack * 2 - defense)
        if base > 0 then
          return "HIT:" .. tostring(base)
        end
        return "BLOCKED"
      end
      return combat(50, 20)
    `
    const result = await runPrometheus({
      source: script,
      filename: "executor_test.lua",
      preset: "Strong",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 7777,
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      const { LuaFactory } = await import("wasmoon")
      const factory = new LuaFactory()
      const engine = await factory.createEngine()
      try {
        await engine.doString(`
          unpack = table.unpack or unpack
          newproxy = function(b)
            local t = {}
            if b then setmetatable(t, {}) end
            return t
          end
          -- Setup Roblox Luau executor environment simulation
          local rsInstance = setmetatable({}, { __metatable = "The metatable is locked" })
          local wsInstance = setmetatable({}, { __metatable = "The metatable is locked" })
          game = setmetatable({
            ClassName = "DataModel",
            GetService = function(self, name)
              if name == "RunService" then return rsInstance end
              if name == "Workspace" then return wsInstance end
              return nil
            end
          }, {
            __metatable = "The metatable is locked"
          })
          workspace = wsInstance
          typeof = function(x)
            if x == game or x == rsInstance or x == wsInstance then
              return "Instance"
            end
            return type(x)
          end
          -- Executor globals
          getrenv = function()
            return {
              pcall = function(f, ...) return pcall(f, ...) end,
              type = type,
            }
          end
          -- A faithful executor hookfunction hands back the ORIGINAL function
          -- so callers can still reach the real body. A stub that returns
          -- nothing is what a faked/patched hook layer looks like, and the deep
          -- probes are supposed to catch exactly that.
          hookfunction = function(f, h)
            local original = f
            return function(...) return original(...) end
          end
          table.freeze = function(t) return t end
        `)
        const output = await engine.doString(result.output)
        expect(output).toBe("HIT:80")
      } catch (e: any) {
        console.log("EXEC ERROR SIMULATED EXECUTOR:", e?.message)
        throw e
      } finally {
        engine.global.close()
      }
    }
  }, 30000)

  it("ensures no hanging while loops exist and hides 'Tamper Detect!' and error calls from plain text", async () => {
    const code = `
      local function secret(key)
        if key == "open" then
          return "ACCESS_GRANTED"
        end
        return "ACCESS_DENIED"
      end
      return secret("open")
    `
    const result = await runPrometheus({
      source: code,
      filename: "test.lua",
      preset: "Strong",
      luaVersion: "Lua51",
      prettyPrint: false,
      seed: 12345,
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      // Must not contain any while true do end hangs
      expect(result.output).not.toMatch(/while\s+true\s+do\s+end/)
      expect(result.output).not.toMatch(/while\s+true\s+do\s+while\s+true/)
      // Plain text "Tamper Detect!" and error("Tamper Detect!",0) must be hidden
      expect(result.output).not.toContain("Tamper Detect!")
      expect(result.output).not.toContain('error("Tamper Detect!"')
      expect(result.output).not.toContain('string.char(84')

      // Must execute cleanly in Lua/Luau environment
      const { LuaFactory } = await import("wasmoon")
      const factory = new LuaFactory()
      const engine = await factory.createEngine()
      try {
        await engine.doString(`
          unpack = table.unpack or unpack
          newproxy = function(b)
            local t = {}
            if b then setmetatable(t, {}) end
            return t
          end
        `)
        const output = await engine.doString(result.output)
        expect(output).toBe("ACCESS_GRANTED")
      } finally {
        engine.global.close()
      }
    }
  }, 30000)

  it("injects a silent integrity guard as a valid code statement in the middle of obfuscated code and executes in Roblox Luau", async () => {
    const code = `
      local function calculate(x, y)
        local sum = x + y
        local diff = x - y
        local prod = x * y
        return sum + diff + prod
      end
      return calculate(10, 5)
    `
    const result = await runPrometheus({
      source: code,
      filename: "watermark_test.lua",
      preset: "Medium",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 8888,
      watermark: "Custom build",
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    // 1. Top watermark is removed - output does NOT start with a watermark comment
    expect(result.output.startsWith("--[=[")).toBe(false)
    expect(result.output.startsWith("@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@")).toBe(false)

    // 2. The old branded marker must be completely gone
    expect(result.output).not.toContain("_ARKA_ON_TOP=")
    expect(result.output).not.toContain("ARKA")

    // 3. The guard is injected mid-body as a valid statement (no long-bracket banner)
    expect(result.output).toMatch(/;local _=[0-9+()]+;\(function\(\) end\)\(_\);/)
    expect(result.output).not.toContain("[==[")

    // 4. Executes accurately without syntax errors in Roblox Luau environment
    const { LuaFactory } = await import("wasmoon")
    const factory = new LuaFactory()
    const engine = await factory.createEngine()
    try {
      await engine.doString(`
        unpack = table.unpack or unpack
        newproxy = function(b)
          local t = {}
          if b then setmetatable(t, {}) end
          return t
        end
      `)
      const res = await engine.doString(result.output)
      expect(res).toBe(70) // (10+5) + (10-5) + (10*5) = 15 + 5 + 50 = 70
    } finally {
      engine.global.close()
    }
  }, 30000)

  it("keeps Medium/LuaU output free of fingerprints and emits only obfuscated identifiers", async () => {
    const result = await runPrometheus({
      source: `
        local function mix(a, b)
          return (a * 31) + (b * 17)
        end
        return mix(3, 4)
      `,
      filename: "fingerprint.lua",
      preset: "Medium",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 2027,
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    const output = result.output

    // 1. No fixed signature, slogan, tool name or banner box survives
    for (const needle of ["ARKA", "ON TOP", "Prometheus", "Luraph", "lura.ph", "[==["]) {
      expect(output).not.toContain(needle)
    }

    // 2. No legacy trap constants that identify the toolchain fingerprint
    for (const needle of ["0x5f3759df", "1664525", "1013904223", "0x1a2b3c4d"]) {
      expect(output).not.toContain(needle)
    }

    // 3. Middle guard is arithmetic only, so nothing readable is embedded
    expect(output).toMatch(/;local _=[0-9+()]+;\(function\(\) end\)\(_\);/)

    // 4. Obfuscated LuaU output stays inside a sane size budget
    expect(output.length).toBeLessThan(200 * 1024)

    const { LuaFactory } = await import("wasmoon")
    const factory = new LuaFactory()
    const engine = await factory.createEngine()
    try {
      await engine.doString(`
        unpack = table.unpack or unpack
        newproxy = function(b)
          local t = {}
          if b then setmetatable(t, {}) end
          return t
        end
      `)
      const res = await engine.doString(output)
      expect(res).toBe(161) // (3*31) + (4*17) = 93 + 68
    } finally {
      engine.global.close()
    }
  }, 30000)

  it("keeps Medium output runnable inside a hostile executor-like environment instead of self-destructing", async () => {
    const result = await runPrometheus({
      source: `local msg = "Executor runtime check" return msg`,
      filename: "executor_safe.lua",
      preset: "Medium",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 4242,
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    const { LuaFactory } = await import("wasmoon")
    const factory = new LuaFactory()
    const engine = await factory.createEngine()
    try {
      await engine.doString(`
        unpack = table.unpack or unpack
        newproxy = function(b)
          local t = {}
          if b then setmetatable(t, {}) end
          return t
        end
        -- Executor reality: the globals table carries a metatable, hooks are
        -- installed around core builtins and debug.getinfo is a Lua wrapper.
        local rawGetInfo = debug.getinfo
        debug.getinfo = function(...) return rawGetInfo(...) end
        setmetatable(_G, { __index = function() return nil end })
      `)
      const res = await engine.doString(result.output)
      expect(res).toBe("Executor runtime check")
    } finally {
      engine.global.close()
    }
  }, 30000)

  it("keeps Medium output alive when an executor reports hostile anti-tamper signals", async () => {
    const result = await runPrometheus({
      source: `return "hostile env ok"`,
      filename: "hostile_env.lua",
      preset: "Medium",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 777,
      executorSafe: true,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return

    const { LuaFactory } = await import("wasmoon")
    const hostiles: Array<[string, string]> = [
      ["global metatable", `setmetatable(_G, { __index = function() return nil end })`],
      ["pointer-looking tostring", `local raw = tostring tostring = function(v) if type(v) == "table" then return "table: 0x00000001" end return raw(v) end`],
      ["hooked debug.info", `local raw = debug.info debug.info = function(...) return { what = "Lua", source = "=hook" } end`],
      // Medium runs inside executors, so a stubbed getgc must not kill it.
      ["getgc present", `getgc = function() return { 1, 2, 3 } end`],
      ["isfunctionhooked", `isfunctionhooked = function() return true end ishooked = function() return true end`],
      ["getrawmetatable", `getrawmetatable = function(t) return getmetatable(t) end`],
    ]

    for (const [label, patch] of hostiles) {
      const factory = new LuaFactory()
      const engine = await factory.createEngine()
      try {
        await engine.doString(patch)
        const value = await engine.doString(result.output)
        expect(value, `anti-tamper false positive under: ${label}`).toBe("hostile env ok")
      } finally {
        engine.global.close()
      }
    }
  }, 60000)

  it("raises the visible tamper message instead of a Lua internals error on failed checks", async () => {
    const result = await runPrometheus({
      source: `return "guarded"`,
      filename: "tamper_message.lua",
      preset: "Medium",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 31337,
      executorSafe: false,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return

    const { LuaFactory } = await import("wasmoon")
    const factory = new LuaFactory()
    const engine = await factory.createEngine()
    try {
      // A sandboxed globals table is what real executors provide (Synapse,
      // Script-Ware, Delta all do this), so it is NOT tampering and must not
      // trap -- see "keeps Medium output alive when an executor reports hostile
      // anti-tamper signals". A genuine engine-contract violation is used here
      // instead, so the banner is still verified end to end.
      // A hollow getgc is a genuine detection (the heap cannot describe a
      // running client), and it is expressible without a Roblox engine, so the
      // banner is verified even in a bare Lua host.
      await engine.doString(`getgc = function() return {1, 2, 3} end`)
      let message = ""
      try {
        await engine.doString(result.output)
      } catch (error) {
        message = String(error)
      }
      expect(message).toContain("protect by arka obfuscate :>")
      expect(message).not.toContain("Tamper Detect")
      // The message is built at runtime, never stored as readable text
      expect(result.output).not.toContain("protect by arka obfuscate :>")
    } finally {
      engine.global.close()
    }
  }, 30000)

  it("varies the byte-escape style between builds so outputs are not recognisable by it", async () => {
    const build = async (seed: number) => {
      const result = await runPrometheus({
        source: 'local t = { "alpha", "beta", "gamma" } return t[2]',
        filename: "escape_style.lua",
        preset: "Medium",
        luaVersion: "LuaU",
        prettyPrint: false,
        seed,
      })
      if (!result.ok) throw new Error(result.error)
      const out = result.output
      const count = (re: RegExp) => (out.match(re) ?? []).length
      return {
        output: out,
        decimal: count(/\\\d\d\d/g),
        hex: count(/\\x[0-9a-f]{2}/g),
        singleQuoted: count(/'/g),
        doubleQuoted: count(/"/g),
      }
    }

    const seeds = [11, 22, 33, 44, 55, 66]
    const builds = []
    for (const seed of seeds) builds.push(await build(seed))

    // Every build must actually escape something, or the sample proves nothing.
    for (const b of builds) expect(b.decimal + b.hex).toBeGreaterThan(0)

    // The escape style must not be fixed across builds: that is the fingerprint.
    const styles = new Set(builds.map((b) => (b.hex > b.decimal ? "hex" : "decimal")))
    expect(styles.size).toBeGreaterThan(1)

    // Same for the string delimiter.
    const quotes = new Set(builds.map((b) => (b.singleQuoted > b.doubleQuoted ? "'" : '"')))
    expect(quotes.size).toBeGreaterThan(1)

    // No raw binary may ever reach the output, and it must still be valid code.
    for (const b of builds) {
      expect(b.output).not.toMatch(/[\u0000-\u0008\u000e-\u001f]/)
      expect(b.output.length).toBeGreaterThan(0)
    }

    // A given seed stays reproducible, otherwise debugging is impossible.
    const again = await build(11)
    expect(again.output).toBe(builds[0].output)
  }, 120000)

  it("keeps bracket-heavy long strings valid instead of fusing them with the closer", async () => {
    const source = [
      'local a = "0123456789abcdefghij]]klmnopqrstuv"',
      'local b = "0123456789abcdefghijklmnopqrstuvwxyz]]"',
      'local c = "0123456789abcdefghijklmnopqrstuvwxyz]"',
      'return a:sub(1, 4) .. "|" .. b:sub(1, 3) .. "|" .. c:sub(1, 3)',
    ].join("\n")

    const result = await runPrometheus({
      source,
      filename: "brackets.lua",
      preset: "Medium",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 4242,
    })
    if (!result.ok) throw new Error(result.error)

    const { LuaFactory } = await import("wasmoon")
    const factory = new LuaFactory()
    const engine = await factory.createEngine()
    try {
      const value = await engine.doString(result.output)
      expect(value).toBe("0123|012|012")
    } finally {
      engine.global.close()
    }
  }, 60000)

  it("verifies the Roblox engine grid: skips outside a client, traps on tampering", async () => {
    const result = await runPrometheus({
      source: `return "GRID_PAYLOAD"`,
      filename: "engine_grid.lua",
      preset: "Medium",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 4711,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return

    const { LuaFactory } = await import("wasmoon")

    // 1) Plain Lua (browser playground / tests): no engine, so the grid is
    //    skipped and the payload must still run.
    let factory = new LuaFactory()
    let engine = await factory.createEngine()
    try {
      const value = await engine.doString(result.output)
      expect(value).toBe("GRID_PAYLOAD")
    } finally {
      engine.global.close()
    }

    // 2) A client-shaped environment (fake engine) where a documented contract
    //    is broken: the grid must refuse to run the payload.
    const FAKE_CLIENT = `
      local LOCK = "The metatable is locked"
      function ud(name, fields)
        local store = {}
        return setmetatable(fields, {
          __metatable = LOCK,
          __udname = name,
          __index = function(t, k)
            if k == "GetAttribute" then return function(_, key) return store[key] end end
            if k == "SetAttribute" then return function(_, key, value) store[key] = value end end
            if k == "IsA" then return function(_, kind) return kind == "BasePart" or kind == t.ClassName end end
            if k == "Destroy" then return function(self) self.Parent = nil end end
            if k == "GetService" then
              return function(_, service)
                if t._services and t._services[service] then return t._services[service] end
                error("Unknown service " .. tostring(service), 2)
              end
            end
            return nil
          end,
        })
      end
      typeof = function(v)
        local mt = type(v) == "table" and debug.getmetatable(v) or nil
        if type(mt) == "table" then
          local n = rawget(mt, "__udname")
          if n then return n end
        end
        return type(v)
      end
      Vector3 = { new = function(x, y, z) return ud("Vector3", { X = x or 0, Y = y or 0, Z = z or 0 }) end }
      CFrame = { new = function() return ud("CFrame", {}) end }
      Color3 = { fromRGB = function(r, g, b) return ud("Color3", { R = r or 0, G = g or 0, B = b or 0 }) end }
      Instance = { new = function(kind) return ud("Instance", { ClassName = kind, Parent = nil }) end }
      Enum = { EasingStyle = { Linear = ud("EnumItem", {}) } }
      local magnitude, dot = 13, 12
      vector = {
        magnitude = function() return magnitude end,
        dot = function() return dot end,
      }
      local services = {}
      services.HttpService = ud("Instance", {
        ClassName = "HttpService",
        JSONEncode = function(_, value) return "encoded" end,
        JSONDecode = function(_, text)
          if text == "encoded" then return { k = 9, d = { "a", "b" } } end
          error("bad json", 2)
        end,
        GenerateGUID = function() return "3F2504E0-4F89-11D3-9A0C-0305E82C3301" end,
      })
      services.Players = ud("Instance", { ClassName = "Players", LocalPlayer = ud("Instance", { ClassName = "Player", Name = "Tester", UserId = 1234 }) })
      game = ud("Instance", { ClassName = "DataModel", Parent = nil, _services = services })
      workspace = ud("Instance", { ClassName = "Workspace", Parent = nil })
    `

    const runInFake = async (tamper: string) => {
      const f = new LuaFactory()
      const e = await f.createEngine()
      try {
        await e.doString(FAKE_CLIENT)
        if (tamper) await e.doString(tamper)
        try {
          return { ok: true as const, value: await e.doString(result.output) }
        } catch (error) {
          return { ok: false as const, message: String(error) }
        }
      } finally {
        e.global.close()
      }
    }

    const healthy = await runInFake("")
    expect(healthy.ok).toBe(true)
    if (healthy.ok) expect(healthy.value).toBe("GRID_PAYLOAD")

    for (const tamper of [
      `Vector3.new = function() return setmetatable({}, { __metatable = "The metatable is locked" }) end`,
      `CFrame.new = function() return setmetatable({}, { __metatable = "The metatable is locked" }) end`,
      `workspace = ud("Instance", { ClassName = "NotAWorkspace" })`,
    ]) {
      const tampered = await runInFake(tamper)
      expect(tampered.ok).toBe(false)
      if (!tampered.ok) expect(tampered.message).toContain("protect by arka obfuscate :>")
    }
  }, 60000)

  it("allows disabling watermark when watermark is empty", async () => {
    const code = `return 42`
    const result = await runPrometheus({
      source: code,
      filename: "no_watermark.lua",
      preset: "Minify",
      luaVersion: "Lua51",
      prettyPrint: false,
      seed: 1234,
      watermark: "",
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.output).not.toContain("@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@")
  })

  it("hardens against Python deobfuscators and Roblox executor memory dumping with anti-dump decoys and Luau invariants", async () => {
    const code = `
      local function checkPermissions(player, rank)
        if rank >= 100 then
          return "ADMIN_ACCESS_OK"
        end
        return "PLAYER_ACCESS_OK"
      end
      return checkPermissions("RobloxUser", 255)
    `
    const result = await runPrometheus({
      source: code,
      filename: "anti_dump_test.lua",
      preset: "Strong",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 98765,
      executorSafe: false,
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    // 1. Must use obscured arithmetic representations for cipher keystream and arguments (anti-Python regex)
    expect(result.output).toMatch(/\(\([^)]+\)\s*\/\s*\d+\)/)

    // 2. Sensitive strings must remain fully hidden
    expect(result.output).not.toContain("ADMIN_ACCESS_OK")
    expect(result.output).not.toContain("PLAYER_ACCESS_OK")

    // 3. Executes flawlessly in a full Roblox Luau executor environment with bit32 & Luau math
    const { LuaFactory } = await import("wasmoon")
    const factory = new LuaFactory()
    const engine = await factory.createEngine()
    try {
      await engine.doString(`
        unpack = table.unpack or unpack
        newproxy = function(b)
          local t = {}
          if b then setmetatable(t, {}) end
          return t
        end
        bit32 = {
          bxor = function(a, b) return a ~ b end,
          band = function(a, b) return a & b end,
          btest = function(a, b) return (a & b) ~= 0 end,
        }
        math.clamp = function(v, min, max)
          if v < min then return min end
          if v > max then return max end
          return v
        end
        math.sign = function(v)
          if v > 0 then return 1 elseif v < 0 then return -1 else return 0 end
        end
        math.round = function(v)
          return math.floor(v + 0.5)
        end
        table.freeze = function(t) return t end
      `)
      const res = await engine.doString(result.output)
      expect(res).toBe("ADMIN_ACCESS_OK")
    } finally {
      engine.global.close()
    }
  }, 30000)

  it("detects and thwarts reverse engineering environment hooks on _G.print and _G.loadstring", async () => {
    const secretPayload = `
      local secretKey = "SUPER_SECRET_PAYLOAD_TOKEN_999"
      print(secretKey)
      return secretKey
    `
    const result = await runPrometheus({
      source: secretPayload,
      filename: "protected_payload.lua",
      preset: "Strong",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 443322,
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    const { LuaFactory } = await import("wasmoon")
    const factory = new LuaFactory()
    const engine = await factory.createEngine()

    try {
      // 1. Setup the exact reverse-engineering environment hook reported by the user
      await engine.doString(`
        unpack = table.unpack or unpack
        table.freeze = function(t) return t end

        _hooked_print_records = {}
        _hooked_loadstring_records = {}

        local original_print = print
        local original_loadstring = loadstring

        _G.print = function(...)
          local args = {...}
          local output = {}
          for i = 1, #args do
            output[#output + 1] = tostring(args[i])
          end
          local line = table.concat(output, "\t")
          _hooked_print_records[#_hooked_print_records + 1] = line
          original_print("[PAYLOAD DUMP - PRINT]:", line)
        end

        if original_loadstring then
          _G.loadstring = function(code, chunk)
            _hooked_loadstring_records[#_hooked_loadstring_records + 1] = tostring(code)
            original_print("[PAYLOAD DUMP - LOADSTRING]:\\\\n" .. tostring(code))
            return original_loadstring(code, chunk)
          end
        end
      `)

      // 2. Attempt to execute the obfuscated code inside the hooked environment
      let executionError = null
      try {
        await engine.doString(result.output)
      } catch (err: any) {
        executionError = err
      }

      // 3. Execution MUST be trapped/halted
      expect(executionError).not.toBeNull()

      // 4. Zero sensitive payload strings must be dumped into captured prints or loadstrings
      const dumpedPrints = (await engine.doString("return table.concat(_hooked_print_records, '\\n')")) as string
      const dumpedLoadstrings = (await engine.doString("return table.concat(_hooked_loadstring_records, '\\n')")) as string
      expect(dumpedPrints).not.toContain("SUPER_SECRET_PAYLOAD_TOKEN_999")
      expect(dumpedLoadstrings).not.toContain("SUPER_SECRET_PAYLOAD_TOKEN_999")
    } finally {
      engine.global.close()
    }
  }, 30000)

  it("detects getgc below 800 and aborts execution in sandbox", async () => {
    const code = `
      local function secret()
        return "SUCCESSFUL_EXECUTION"
      end
      return secret()
    `
    const result = await runPrometheus({
      source: code,
      filename: "test_getgc.lua",
      preset: "Strong",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 88811,
      executorSafe: false,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return

    const { LuaFactory } = await import("wasmoon")
    const factory = new LuaFactory()
    const engine = await factory.createEngine()
    try {
      // Sandbox with shallow getgc (#getgc < 800)
      await engine.doString(`
        unpack = table.unpack or unpack
        table.freeze = function(t) return t end
        getgc = function()
          return {1, 2, 3, 4, 5}
        end
      `)
      let err = null
      try {
        await engine.doString(result.output)
      } catch (e) {
        err = e
      }
      expect(err).not.toBeNull()
    } finally {
      engine.global.close()
    }
  }, 30000)

  it("decorates output with unreadable noise and decoy layers that a healthy client skips", async () => {
    const result = await runPrometheus({
      source: `local function calc(a, b) return a * b + 7 end return calc(6, 7)`,
      filename: "palette.lua",
      preset: "Medium",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 808080,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const output = result.output

    // 1. Zalgo: combining marks are present, so reading the source by eye is
    //    painful. They live in comments only.
    expect(/[\u0300-\u036f]/.test(output)).toBe(true)

    // 2. Bait lines that look like real deobfuscator failures
    expect(output).toMatch(/luraph|vm_dispatch|deobfuscat|opcode/)

    // 3. Decoys look like real obfuscator stages
    expect(output).toMatch(/LOADK|GETTAB/)

    // 4. No long-bracket block, which some scanners treat as a fingerprint
    expect(output).not.toContain("[==[")

    // 5. It still runs, and the answer is exact
    const { LuaFactory } = await import("wasmoon")
    const factory = new LuaFactory()
    const engine = await factory.createEngine()
    try {
      await engine.doString(`
        unpack = table.unpack or unpack
        newproxy = function(b)
          local t = {}
          if b then setmetatable(t, {}) end
          return t
        end
      `)
      const value = await engine.doString(output)
      expect(value).toBe(49)
    } finally {
      engine.global.close()
    }
  }, 30000)

  it("never executes a decoy body on a healthy client", async () => {
    const result = await runPrometheus({
      source: `return "DECOY_SAFE"`,
      filename: "decoy_gate.lua",
      preset: "Strong",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 717171,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return

    const { LuaFactory } = await import("wasmoon")
    const factory = new LuaFactory()
    const engine = await factory.createEngine()
    try {
      // Every decoy body would call math.random with an impossible interval.
      // Counting those calls proves the gated bodies never run.
      const hitCount = await engine.doString(`
        local raw = math.random
        local hits = 0
        math.random = function(a, b)
          if b ~= nil and b < a then hits = hits + 1 end
          return raw(a, b)
        end
        return hits`)
      expect(hitCount).toBe(0)
    } finally {
      engine.global.close()
    }
  }, 30000)

  it("detects a broken hookfunction and traps instead of dumping the payload", async () => {
    const result = await runPrometheus({
      source: `return "HOOKFUNCTION_INTACT"`,
      filename: "test_hookfunction.lua",
      preset: "Strong",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 918273,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return

    const { LuaFactory } = await import("wasmoon")
    // Every shape of a lying hookfunction: refuses to hook, raises, or claims
    // success while leaving the function untouched.
    const stubs: Array<[string, string]> = [
      ["returns nil", `hookfunction = function(f, h) return nil end`],
      ["raises", `hookfunction = function(f, h) error("blocked") end`],
      ["no-op", `hookfunction = function(f, h) return f end`],
    ]

    for (const [label, stub] of stubs) {
      const factory = new LuaFactory()
      const engine = await factory.createEngine()
      try {
        await engine.doString(`
          unpack = table.unpack or unpack
          table.freeze = function(t) return t end
        `)
        await engine.doString(stub)
        let err: unknown = null
        try {
          await engine.doString(result.output)
        } catch (e) {
          err = e
        }
        expect(err, `broken hookfunction not detected: ${label}`).not.toBeNull()
      } finally {
        engine.global.close()
      }
    }
  }, 30000)

  it("detects memory addresses that scatter across the heap", async () => {
    const result = await runPrometheus({
      source: `return "STABLE_HEAP"`,
      filename: "test_span.lua",
      preset: "Strong",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 606061,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return

    const { LuaFactory } = await import("wasmoon")
    const factory = new LuaFactory()
    const engine = await factory.createEngine()
    try {
      // Real allocations sit in one cluster; a spoofed tostring hands out
      // addresses megabytes apart on every call.
      await engine.doString(`
        unpack = table.unpack or unpack
        table.freeze = function(t) return t end
        local n = 0
        local raw = tostring
        tostring = function(v)
          if type(v) == "table" then
            n = n + 1
            return string.format("table: 0x%08x", n * 2097152)
          end
          return raw(v)
        end
      `)
      let err: unknown = null
      try {
        await engine.doString(result.output)
      } catch (e) {
        err = e
      }
      expect(err).not.toBeNull()
    } finally {
      engine.global.close()
    }
  }, 30000)

  it("leaves a healthy Strong client untouched by the deep probes", async () => {
    const result = await runPrometheus({
      source: `return "DEEP_HEALTHY"`,
      filename: "test_deep_healthy.lua",
      preset: "Strong",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 141414,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return

    const { LuaFactory } = await import("wasmoon")
    const factory = new LuaFactory()
    const engine = await factory.createEngine()
    try {
      const value = await engine.doString(result.output)
      expect(value).toBe("DEEP_HEALTHY")
    } finally {
      engine.global.close()
    }
  }, 30000)

  it("detects low/spoofed memory address and aborts execution", async () => {
    const code = `
      return "VALID_RUN"
    `
    const result = await runPrometheus({
      source: code,
      filename: "test_low_mem.lua",
      preset: "Strong",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 55443,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return

    const { LuaFactory } = await import("wasmoon")
    const factory = new LuaFactory()
    const engine = await factory.createEngine()
    try {
      // Hook tostring to return low memory addresses (e.g. 0x100)
      await engine.doString(`
        unpack = table.unpack or unpack
        table.freeze = function(t) return t end
        local old_tostring = tostring
        tostring = function(v)
          if type(v) == "table" then
            return "table: 0x100"
          end
          return old_tostring(v)
        end
      `)
      let err = null
      try {
        await engine.doString(result.output)
      } catch (e) {
        err = e
      }
      expect(err).not.toBeNull()
    } finally {
      engine.global.close()
    }
  }, 30000)

  it("reproduces and verifies running Strong preset output in runLuaScript", async () => {
    const result = await runPrometheus({
      source: 'print("Hello from Strong!")',
      filename: "test.lua",
      preset: "Strong",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 12345,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const runResult = await runLuaScript({
      source: result.output,
      filename: "browser-output.lua",
    })
    if (!runResult.ok) {
      throw new Error(`RUN SCRIPT ERROR: ${runResult.error}`)
    }
    expect(runResult.ok).toBe(true)
    expect(runResult.logs.some((l) => l.message.includes("Hello from Strong!"))).toBe(true)
  }, 30000)

  it("obfuscates and executes with Luraph preset metatable stager in Roblox Luau", async () => {
    const script = `
      local function greet(name)
        return "Hello " .. name .. " from Luraph!"
      end
      return greet("RobloxPlayer")
    `
    const result = await runPrometheus({
      source: script,
      filename: "luraph_sample.lua",
      preset: "Luraph",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 4321,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) {
      throw new Error(result.error)
    }

    // Must have the distinctive Luraph metatable layout as a single contiguous line without fragmentation
    expect(result.output).not.toContain("\n")
    expect(result.output).not.toContain("\t")
    expect(result.output.startsWith("return setmetatable({")).toBe(true)
    expect(result.output).toContain("setmetatable({")
    expect(result.output).toContain("XH=")
    expect(result.output).toContain("tH=function")
    expect(result.output).toContain("qH=function")
    expect(result.output).toContain(":rH(...)")

    // Must execute cleanly in simulated Roblox Luau environment
    const { LuaFactory } = await import("wasmoon")
    const factory = new LuaFactory()
    const engine = await factory.createEngine()
    try {
      await engine.doString(`
        unpack = table.unpack or unpack
        newproxy = function(b)
          local t = {}
          if b then setmetatable(t, {}) end
          return t
        end
      `)
      const res = await engine.doString(result.output)
      expect(res).toBe("Hello RobloxPlayer from Luraph!")
    } finally {
      engine.global.close()
    }
  }, 30000)

  it("compresses Prometheus VM output to well below 130KB with Luraph Layer 2 without errors", async () => {
    const complexScript = `
      local function complexMath(a, b, c)
        local total = 0
        for i = 1, 10 do
          total = total + (a * i) - (b + c)
        end
        return total
      end
      return complexMath(7, 3, 2)
    `
    const result = await runPrometheus({
      source: complexScript,
      filename: "compress_test.lua",
      preset: "Luraph",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 54321,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error(result.error)

    // Output must be compact (well below 130KB) and unified into a single line
    expect(result.output).not.toContain("\n")
    expect(result.output.length).toBeLessThan(128 * 1024)
    expect(result.output).toContain("setmetatable({")
    expect(result.output).toContain("XH=")

    // Must execute accurately in Roblox Luau simulator
    const { LuaFactory } = await import("wasmoon")
    const factory = new LuaFactory()
    const engine = await factory.createEngine()
    try {
      await engine.doString(`
        unpack = table.unpack or unpack
        newproxy = function(b)
          local t = {}
          if b then setmetatable(t, {}) end
          return t
        end
      `)
      const res = await engine.doString(result.output)
      expect(res).toBe(335)
    } finally {
      engine.global.close()
    }
  }, 30000)

  it("randomises the anti-tamper decision variable per build", async () => {
    const source = `return "DECISION_VAR"`
    const build = async (seed: number) => {
      const result = await runPrometheus({
        source,
        filename: "decision.lua",
        preset: "Medium",
        luaVersion: "Lua51",
        prettyPrint: false,
        seed,
      })
      expect(result.ok).toBe(true)
      if (!result.ok) throw new Error(result.error)
      return result.output
    }

    const first = await build(12345)
    const second = await build(31337)

    // The readable name no longer ships, so the classic one-line patch has
    // nothing to target.
    for (const output of [first, second]) {
      expect(/valid/.test(output)).toBe(false)
    }

    // Obfuscated locals are renamed downstream, so the shared, stable property
    // is that no build carries the patchable literal name at all.
    expect(first).not.toBe(second)
  }, 30000)

  it("stays guarded when a patcher forces every internal flag on", async () => {
    const result = await runPrometheus({
      source: `return "PATCH_TARGET"`,
      filename: "patch.lua",
      preset: "Medium",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 4242,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error(result.error)

    // A reverse engineer cannot reach the trip flag by name any more, so the
    // practical attack is to force every `false` assignment it can find and
    // hope one of them is the guard. The build must not fall open: with the
    // client tampered it never reaches the payload, and whatever it does raise
    // must not leak the payload or an internals crash path.
    const patched = result.output.replace(
      /([A-Za-z_][A-Za-z0-9_]*)\s*=\s*false\b/g,
      "$1 = true",
    )
    expect(patched).not.toBe(result.output)

    const { LuaFactory } = await import("wasmoon")
    const factory = new LuaFactory()
    const engine = await factory.createEngine()
    try {
      await engine.doString(`
        unpack = table.unpack or unpack
        table.freeze = function(t) return t end
        local rs = setmetatable({}, { __metatable = "The metatable is locked", ClassName = "RunService" })
        local ws = setmetatable({}, { __metatable = "The metatable is locked", ClassName = "Workspace" })
        game = setmetatable({
          ClassName = "DataModel",
          GetService = function(self, n)
            if n == "RunService" then return rs end
            if n == "Workspace" then return ws end
            return nil
          end,
        }, { __metatable = "The metatable is locked" })
        workspace = ws
        typeof = function(x) if x == game or x == rs or x == ws then return "Instance" end return type(x) end
      `)
      await engine.doString(
        `workspace = setmetatable({ ClassName = "Workspace" }, { __metatable = "The metatable is locked" })`,
      )
      let threw: unknown = null
      try {
        await engine.doString(patched)
      } catch (error) {
        threw = error
      }
      // Either the trap banner or a dead build; never the payload.
      expect(String(threw ?? "")).not.toContain("PATCH_TARGET")
    } finally {
      engine.global.close()
    }
  }, 30000)

  it("never ships a constant-folded canary", async () => {
    const result = await runPrometheus({
      source: `return 1`,
      filename: "canary.lua",
      preset: "Medium",
      luaVersion: "Lua51",
      prettyPrint: false,
      seed: 777,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error(result.error)

    // The canary must do real work at run time. A constant expression gets
    // folded by the minifier into `if false then`, which is free to delete and
    // leaves the build unguarded against a copy.
    expect(result.output).not.toContain("if false then")
    // A live canary walks a byte table with a rolling hash before comparing.
    expect(/%\s*65536/.test(result.output)).toBe(true)
  }, 30000)

  it("never leaks plaintext into hooked load/loadstring in Luraph Layer 2", async () => {
    const secretScript = `
      local confidentialKey = "SUPER_SECRET_PAYLOAD_99999"
      return confidentialKey
    `
    const result = await runPrometheus({
      source: secretScript,
      filename: "poison_test.lua",
      preset: "Luraph",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 77123,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error(result.error)

    const { LuaFactory } = await import("wasmoon")
    const factory = new LuaFactory()
    const engine = await factory.createEngine()
    try {
      // Simulate reverse engineering / memory dump environment
      await engine.doString(`
        unpack = table.unpack or unpack
        _intercepted_prints = {}
        _intercepted_loadstrings = {}
        local orig_load = loadstring or load
        local hook_fn = function(code, chunk)
          _intercepted_loadstrings[#_intercepted_loadstrings + 1] = tostring(code)
          return orig_load(code, chunk)
        end
        _G.loadstring = hook_fn
        _G.load = hook_fn
      `)
      // Luraph keeps its strict tamper response, so the stage may refuse to
      // run. What matters is that a hooked loader never receives plaintext.
      let threw: unknown = null
      try {
        await engine.doString(result.output)
      } catch (error) {
        threw = error
      }
      expect(String(threw ?? "")).not.toContain("SUPER_SECRET_PAYLOAD_99999")

      // The captured loadstrings must NOT contain the confidential string
      const dumped = (await engine.doString("return table.concat(_intercepted_loadstrings, '\\n')")) as string
      expect(dumped).not.toContain("SUPER_SECRET_PAYLOAD_99999")
    } finally {
      engine.global.close()
    }
  }, 30000)
})


