import { writeFileSync } from "node:fs"
import { describe, it } from "vitest"

import { runPrometheus } from "./prometheusRunner"

describe("inspect", () => {
  it("dumps a build for fingerprint scanning", async () => {
    const result = await runPrometheus({
      source: 'local secret = "TOPSECRET" print(secret) return secret',
      filename: "inspect.lua",
      preset: "Medium",
      luaVersion: "LuaU",
      prettyPrint: false,
      seed: 12345,
    })
    if (!result.ok) throw new Error(result.error)
    writeFileSync("/tmp/arka_sample.lua", result.output)
    // eslint-disable-next-line no-console
    console.log("WROTE /tmp/arka_sample.lua", result.output.length)
  }, 60000)
})
