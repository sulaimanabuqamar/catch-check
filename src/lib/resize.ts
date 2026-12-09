// The size Claude processes an image at (standard tier): long edge ≤ 1568 px and
// ⌈w/28⌉·⌈h/28⌉ ≤ 1568 visual tokens, aspect kept. Sending exactly this size means the
// pixel coordinates Claude returns refer to the image we sent.
export function claudeSize(w: number, h: number, maxEdge = 1568, maxTokens = 1568): [number, number] {
  let s = Math.min(1, maxEdge / Math.max(w, h));
  let rw = Math.max(1, Math.floor(w * s));
  let rh = Math.max(1, Math.floor(h * s));
  while (Math.ceil(rw / 28) * Math.ceil(rh / 28) > maxTokens) {
    s *= 0.98;
    rw = Math.max(1, Math.floor(w * s));
    rh = Math.max(1, Math.floor(h * s));
  }
  return [rw, rh];
}
