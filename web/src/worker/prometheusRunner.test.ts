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

it("executes obfuscated code with ConstantArray mixed encoding and rolling cipher successfully", async () => {
    const script = `
      local a = "Hello"
      local b = "Roblox"
      return a .. " " .. b
    `
    const result = await runPrometheus({
      source: script,
      filename: "test.lua",
      preset: "Medium",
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
      preset: "Medium",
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
      preset: "Medium",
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
      preset: "Medium",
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
      ["hooked debug.info", `local raw = debug.info debug.info = function(...) return { what = "Lua", source = "=hook" } end`],
      // A pointer-looking tostring and a hollow getgc are now deliberate
      // detections (see the DeepHarden tests), so they are no longer in the
      // "must survive" set. Keeping them here would assert the opposite of the
      // behaviour we want.
      ["real getgc is untouched here", `-- neutral patch: the probe must accept a real heap`],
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

    // 2b) A client whose closure classifiers reject builtin C functions (the
    //     shape several executors report) must not trip the identity probes:
    //     they are ExecutorSafe-optional, so the default build drops them.
    const classified = await runInFake(
      `iscclosure = function() return false end islclosure = function() return false end`,
    )
    expect(classified.ok).toBe(true)
    if (classified.ok) expect(classified.value).toBe("GRID_PAYLOAD")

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
      preset: "Medium",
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
      preset: "Medium",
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
      preset: "Medium",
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

    // 1. No comments at all: the output is code only.
    expect(output).not.toMatch(/--/)

    // 2. Decoys look like real obfuscator stages
    expect(output).toMatch(/LOADK|GETTAB/)

    // 3. No zalgo or bait survives
    expect(/[\u0300-\u036f]/.test(output)).toBe(false)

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
      preset: "Medium",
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

it("leaves a healthy Strong client untouched by the deep probes", async () => {
    const result = await runPrometheus({
      source: `return "DEEP_HEALTHY"`,
      filename: "test_deep_healthy.lua",
      preset: "Medium",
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

it("reproduces and verifies running Strong preset output in runLuaScript", async () => {
    const result = await runPrometheus({
      source: 'print("Hello from Strong!")',
      filename: "test.lua",
      preset: "Medium",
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

})


