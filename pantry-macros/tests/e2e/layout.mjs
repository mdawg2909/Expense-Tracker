/**
 * Layout problems a scroll-width test cannot see under overflow-x: clip:
 * any visible element past the screen edge (outside a scroller), and text
 * drawn over other text in the same layer. Shared by eval/measure-ui.mjs
 * and tests/e2e/flow.mjs.
 */
export function layoutProblems(page) {
  // overflow-x: clip on html and body keeps scrollWidth honest-looking, so measure the boxes themselves
  return page.evaluate(() => {
    const W = document.documentElement.clientWidth;
    const shown = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && !el.closest(".visually-hidden, [inert], [hidden]") && !(el.closest("details:not([open])") && !el.closest("summary")); };
    const scroller = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === "auto" || o === "scroll") return true; } return false; };
    const layer = (el) => { for (let p = el; p; p = p.parentElement) { const pos = getComputedStyle(p).position; if (pos === "fixed" || pos === "sticky") return p; } return null; };
    const name = (el) => el.tagName.toLowerCase() + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : "");
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      if (!shown(el) || scroller(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.right > W + 1 || r.left < -1) out.push(`off screen: ${name(el)} (${Math.round(r.left)} to ${Math.round(r.right)} of ${W})`);
    }
    // text drawn over other text, compared within the same layer
    const texts = [...document.querySelectorAll("body *")].filter((el) => shown(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
    // only the part a person can see: clip to every ancestor that clips or scrolls its content
    const visible = (el, r) => {
      let { left, top, right, bottom } = r;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
        const c = p.getBoundingClientRect();
        left = Math.max(left, c.left); top = Math.max(top, c.top); right = Math.min(right, c.right); bottom = Math.min(bottom, c.bottom);
      }
      return right - left > 1 && bottom - top > 1 ? { left, top, right, bottom, height: bottom - top } : null;
    };
    // the element's own text only: a child (such as a visually hidden label) is measured on its own
    const ownText = (el) => {
      let u = null;
      for (const n of el.childNodes) {
        if (n.nodeType !== 3 || !n.textContent.trim()) continue;
        const rg = document.createRange(); rg.selectNodeContents(n); const r = rg.getBoundingClientRect();
        u = u ? { left: Math.min(u.left, r.left), top: Math.min(u.top, r.top), right: Math.max(u.right, r.right), bottom: Math.max(u.bottom, r.bottom) } : { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      }
      return u;
    };
    const boxes = texts.map((el) => ({ el, r: visible(el, ownText(el)), layer: layer(el) })).filter((b) => b.r);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.layer !== b.layer || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (x > 2 && y > 0.4 * Math.min(a.r.height, b.r.height)) out.push(`text over text: ${name(a.el)} "${a.el.textContent.trim().slice(0, 20)}" and ${name(b.el)} "${b.el.textContent.trim().slice(0, 20)}"`);
    }
    return [...new Set(out)].slice(0, 8);
  });
}
