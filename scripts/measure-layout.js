// Layout measurement for browser tests by the AI assistant (see AI instruction -> Running and testing).
// Served only by the dev server (`npm run dev`); nothing in the app imports it, so it is not in the build.
// Usage in the page: (await import('/scripts/measure-layout.js')).measureLayout({ selectors: ['.some-class'] })
// Returns a compact JSON-ready object: viewport, content width, horizontal overflow, fonts, and the
// rectangles of the elements named in `selectors` (at most `limit` per selector).

const round = (n) => Math.round(n * 10) / 10;

function describe(el) {
  let text = el.tagName.toLowerCase();
  if (el.id) text += `#${el.id}`;
  const classes = [...el.classList].slice(0, 3);
  if (classes.length > 0) text += `.${classes.join(".")}`;
  return text;
}

function rectOf(el) {
  const r = el.getBoundingClientRect();
  return { x: round(r.left), y: round(r.top + window.scrollY), w: round(r.width), h: round(r.height) };
}

function isVisible(el) {
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return false;
  const style = getComputedStyle(el);
  return style.visibility !== "hidden" && style.display !== "none";
}

// true when an ancestor clips or scrolls horizontally, so the element cannot widen the page
function insideClippingParent(el) {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const ox = getComputedStyle(p).overflowX;
    if (ox !== "visible") return true;
  }
  return false;
}

function fontOf(el) {
  const s = getComputedStyle(el);
  return `${s.fontSize} ${s.fontWeight} ${s.fontFamily.split(",")[0].trim()}`;
}

export function measureLayout({ selectors = [], limit = 10 } = {}) {
  const vw = document.documentElement.clientWidth;
  const content = document.querySelector(".app-content");
  const all = [...document.body.querySelectorAll("*")].filter(isVisible);

  // elements reaching outside the window (they cause sideways scrolling on the phone);
  // only the outermost ones are listed, not their children
  const outsideSet = new Set(
    all.filter((el) => {
      const r = el.getBoundingClientRect();
      return (r.right > vw + 1 || r.left < -1) && !insideClippingParent(el);
    }),
  );
  const outside = [...outsideSet]
    .filter((el) => !outsideSet.has(el.parentElement))
    .slice(0, limit)
    .map((el) => ({ el: describe(el), ...rectOf(el) }));

  // elements that scroll sideways themselves (e.g. a wide table)
  const scrollers = all
    .filter((el) => {
      const ox = getComputedStyle(el).overflowX;
      return (ox === "auto" || ox === "scroll") && el.scrollWidth > el.clientWidth + 1;
    })
    .slice(0, limit)
    .map((el) => ({ el: describe(el), clientW: el.clientWidth, scrollW: el.scrollWidth }));

  // text cut off inside its box
  const clipped = all
    .filter((el) => {
      const ox = getComputedStyle(el).overflowX;
      return ox === "hidden" && el.scrollWidth > el.clientWidth + 1 && el.textContent.trim() !== "";
    })
    .slice(0, limit)
    .map((el) => ({ el: describe(el), text: el.textContent.trim().slice(0, 40) }));

  const fonts = {};
  for (const tag of ["h1", "h2", "h3", "p", "li", "button", "input", "label"]) {
    const el = all.find((e) => e.tagName.toLowerCase() === tag);
    if (el) fonts[tag] = fontOf(el);
  }

  const elements = {};
  for (const selector of selectors) {
    elements[selector] = [...document.querySelectorAll(selector)]
      .filter(isVisible)
      .slice(0, limit)
      .map((el) => ({ ...rectOf(el), font: fontOf(el) }));
  }

  return {
    url: location.pathname + location.search,
    viewport: { w: vw, h: window.innerHeight },
    page: {
      scrollW: document.documentElement.scrollWidth,
      overflowX: document.documentElement.scrollWidth > vw,
      scrollH: document.documentElement.scrollHeight,
    },
    content: content
      ? { ...rectOf(content), pageWide: content.querySelector(".page-wide") !== null }
      : null,
    outside,
    scrollers,
    clipped,
    fonts,
    elements,
  };
}
