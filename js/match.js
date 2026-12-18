// Matching. skillFit is plain arithmetic on O*NET ratings. textFit uses an AI language model.
export const MODEL = 'Xenova/all-MiniLM-L6-v2';
// Fixed version of the model. data/vectors.json was built with it, so rebuild that file if this changes.
export const MODEL_OPTIONS = { dtype: 'q8', revision: '751bff37182d3f1213fa05d7196b954e230abad9' };

// Share of a career's important skills a customer service rep already has, weighted by importance.
// A ticked strength counts as one level higher on O*NET's 0 to 7 scale.
export function skillFit(career, base, strengths = []) {
  let have = 0, need = 0; const gaps = [];
  for (const [name, [importance, level]] of Object.entries(career.skills)) {
    const mine = (base[name] ?? 0) + (strengths.includes(name) ? 1 : 0);
    const share = level ? Math.min(1, mine / level) : 1;
    have += importance * share; need += importance;
    if (share < .8) gaps.push([name, importance * (1 - share)]);
  }
  return { score: have / need, gaps: gaps.sort((a, b) => b[1] - a[1]).map(g => g[0]) };
}

const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

// Average similarity of the three closest official tasks. Vectors are unit length.
export function textFit(userVec, taskVecs) {
  const ranked = taskVecs.map((v, i) => [dot(userVec, v), i]).sort((a, b) => b[0] - a[0]);
  const top = ranked.slice(0, 3);
  return { score: Math.max(0, top.reduce((s, x) => s + x[0], 0) / top.length), best: ranked[0][1] };
}

// Half skills, half description. Similarity of .6 or more counts as a full match.
export const blend = (skill, text) => text == null ? skill : .5 * skill + .5 * Math.min(1, text / .6);

export function decodeVectors({ dims, scale, data }) {
  const raw = Uint8Array.from(atob(data), c => c.charCodeAt(0));
  const all = new Int8Array(raw.buffer), out = [];
  for (let i = 0; i < all.length; i += dims) out.push(Float32Array.from(all.subarray(i, i + dims), x => x / scale));
  return out;
}
