const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const root = path.join(__dirname, "..");
const script = fs.readFileSync(path.join(root, "webmcp.js"), "utf8");

function loadPage(api, legacy = false) {
  const events = {};
  const navigations = [];
  const project = {
    href: "https://example.test/project",
    querySelector(selector) {
      return { textContent: selector === "h3" ? " Project " : " Description " };
    },
  };
  const document = {
    modelContext: legacy ? undefined : api,
    querySelectorAll: () => [project],
  };
  const window = {
    location: { assign: (url) => navigations.push(url) },
    addEventListener: (name, callback) => { events[name] = callback; },
  };
  vm.runInNewContext(script, {
    document, navigator: { modelContext: legacy ? api : undefined },
    window, AbortController, console,
  });
  return { events, navigations };
}

test("registers usable tools and handles page restoration", async () => {
  const tools = new Map();
  const api = {
    registerTool(tool, { signal }) {
      tools.set(tool.name, tool);
      signal.addEventListener("abort", () => tools.delete(tool.name), { once: true });
      return Promise.resolve();
    },
  };
  const page = loadPage(api);
  assert.equal(tools.size, 2);
  const result = tools.get("list_projects").execute({});
  assert.deepEqual(JSON.parse(result.content[0].text), [
    { name: "Project", description: "Description", url: "https://example.test/project" },
  ]);
  const navigate = tools.get("navigate_site").execute;
  assert.throws(() => navigate({ page: "https://example.test" }), /Page must be/);
  navigate({ page: "projects" });
  assert.deepEqual(page.navigations, ["projects.html"]);
  await Promise.resolve();
  page.events.pagehide();
  assert.equal(tools.size, 0);
  page.events.pageshow({ persisted: true });
  assert.equal(tools.size, 2);
});

test("supports legacy navigator registrations and unregisters on page hide", async () => {
  const tools = new Map();
  const api = {
    registerTool(tool) { tools.set(tool.name, tool); },
    unregisterTool(name) { tools.delete(name); },
  };
  const page = loadPage(api, true);
  await Promise.resolve();
  assert.equal(tools.size, 2);
  page.events.pagehide();
  assert.equal(tools.size, 0);
});

test("loads on both public pages and is included in deployment", () => {
  for (const page of ["index.html", "projects.html"]) {
    const html = fs.readFileSync(path.join(root, page), "utf8");
    assert.match(html, /<script src="webmcp\.js" defer><\/script>/);
  }
  const workflow = fs.readFileSync(path.join(root, ".github", "workflows", "deploy-pages.yml"), "utf8");
  assert.match(workflow, /^\s*cp .*\bwebmcp\.js\b.* _site\/$/m);
  assert.doesNotThrow(() => loadPage(undefined));
});
