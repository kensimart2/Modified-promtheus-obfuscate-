import { describe, expect, it } from "vitest"

import { toLuaLongString } from "./luaString"

describe("toLuaLongString", () => {
  it("chooses a delimiter that does not collide with the string body", () => {
    expect(toLuaLongString("a ]] b")).toBe("[=[a ]] b]=]")
  })

  it("keeps a body that ends in a bracket from fusing with the closer", () => {
    const value = 'return t[2]]'
    const wrapped = toLuaLongString(value)
    expect(wrapped.endsWith("]=]")).toBe(true)
    expect(wrapped.slice(0, -3).endsWith("[")).toBe(false)
    // round-trip: the wrapped form must not contain its own closing sequence
    // before the very end
    const level = /^\[(=*)\[/.exec(wrapped)?.[1] ?? ""
    expect(wrapped.indexOf(`]${level}]`)).toBe(wrapped.length - (level.length + 2))
  })

  it("handles a body that ends with the whole closing sequence", () => {
    const wrapped = toLuaLongString("x]]")
    expect(wrapped).toBe("[=[x]]]=]")
  })
})
