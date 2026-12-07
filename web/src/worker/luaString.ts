export function toLuaLongString(value: string): string {
  let equals = ""
  // A body that *ends* in `]` would fuse with the closing `]]` and produce
  // invalid Lua (`…t[2]]]`), so the delimiter has to be checked against the
  // text a closing sequence would actually form.
  while (value.includes(`]${equals}]`) || value.endsWith(`]${equals}`)) {
    equals += "="
  }
  return `[${equals}[${value}]${equals}]`
}
