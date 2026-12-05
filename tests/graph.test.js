const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { graphValue, graphCurves } = require("../graph.js");

test("evaluates the complex function using GeoGebra's principal branch", () => {
  const cases = [
    [0.5, 0, -0.1542811203284, 0.9880269914887],
    [-0.5, 0, 0.0071918833558, 0],
    [1, 1, -0.5018440007303, 0.4154379290995],
    [-1, 1, -0.2305847817923, -0.1014833461996],
  ];
  for (const [real, imaginary, expectedReal, expectedImaginary] of cases) {
    const result = graphValue(real, imaginary);
    assert.ok(Math.abs(result[0] - expectedReal) < 1e-12);
    assert.ok(Math.abs(result[1] - expectedImaginary) < 1e-12);
  }
  assert.equal(graphValue(0, 0), null);
  assert.equal(graphValue(-1, 0), null);
});

test("generates finite, separated grid curves", () => {
  const curves = graphCurves();
  assert.ok(curves.length >= 42);
  for (const curve of curves) {
    assert.ok(curve.length > 1);
    for (let i = 0; i < curve.length; i++) {
      assert.ok(curve[i].every(Number.isFinite));
      if (i > 0) assert.ok(Math.hypot(curve[i][0] - curve[i - 1][0], curve[i][1] - curve[i - 1][1]) < 1.5);
    }
  }
});

test("loads and deploys the graph script", () => {
  const root = path.join(__dirname, "..");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const workflow = fs.readFileSync(path.join(root, ".github", "workflows", "deploy-pages.yml"), "utf8");
  assert.match(html, /<script src="graph\.js" defer><\/script>/);
  assert.match(workflow, /^\s*cp .*\bgraph\.js\b.* _site\/$/m);
});

test("pan, zoom, keyboard, and reset controls redraw the graph", () => {
  const listeners = {};
  const buttons = {};
  let transforms = [];
  let cleared;
  const context = {
    setTransform() { transforms = []; },
    clearRect(...args) { cleared = args; },
    translate(x, y) { transforms.push(["translate", x, y]); },
    scale(x, y) { transforms.push(["scale", x, y]); },
    stroke() {},
  };
  const canvas = {
    clientWidth: 447,
    clientHeight: 278,
    getContext: () => context,
    getBoundingClientRect: () => ({ left: 10, top: 20 }),
    addEventListener: (name, handler) => { listeners[name] = handler; },
    setPointerCapture() {},
    focus() {},
  };
  for (const id of ["graph-zoom-in", "graph-zoom-out", "graph-reset"]) {
    buttons[id] = { addEventListener: (name, handler) => { buttons[id].click = handler; } };
  }
  const document = {
    querySelector: (selector) => selector === "#complex-graph" ? canvas : buttons[selector.slice(1)],
  };
  class Path2D {
    moveTo() {}
    lineTo() {}
  }
  class ResizeObserver {
    observe() {}
  }
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "graph.js"), "utf8"), {
    document, window: { devicePixelRatio: 1.25 }, Path2D, ResizeObserver,
    getComputedStyle: () => ({ color: "#000" }),
  });
  assert.deepEqual(cleared, [0, 0, 559, 348]);
  const baseline = () => JSON.stringify(transforms);
  const initial = baseline();
  listeners.pointerdown({ isPrimary: true, button: 0, pointerId: 1, clientX: 100, clientY: 100 });
  listeners.pointermove({ pointerId: 1, clientX: 140, clientY: 110 });
  assert.notEqual(baseline(), initial);
  listeners.lostpointercapture();
  buttons["graph-reset"].click();
  assert.equal(baseline(), initial);
  buttons["graph-zoom-in"].click();
  assert.notEqual(baseline(), initial);
  buttons["graph-reset"].click();
  assert.equal(baseline(), initial);
  let prevented = false;
  listeners.wheel({ deltaY: -1, clientX: 110, clientY: 120, preventDefault() { prevented = true; } });
  assert.ok(prevented);
  assert.notEqual(baseline(), initial);
  buttons["graph-reset"].click();
  listeners.keydown({ key: "ArrowRight", preventDefault() {} });
  assert.notEqual(baseline(), initial);
  buttons["graph-reset"].click();
  assert.equal(baseline(), initial);
});
