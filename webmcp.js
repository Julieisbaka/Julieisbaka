(() => {
  const modelContext = document.modelContext || navigator.modelContext;
  if (!modelContext || typeof modelContext.registerTool !== "function") return;

  const tools = [
    {
      name: "list_projects",
      description: "List projects featured on this site with their descriptions and links.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute() {
        const projects = Array.from(document.querySelectorAll(".featured-project, .project-card"), (link) => ({
          name: link.querySelector("h3").textContent.trim(),
          description: link.querySelector("p").textContent.trim(),
          url: link.href,
        }));
        return { content: [{ type: "text", text: JSON.stringify(projects) }] };
      },
    },
    {
      name: "navigate_site",
      description: "Navigate to the home page or the projects page.",
      inputSchema: {
        type: "object",
        properties: { page: { type: "string", enum: ["home", "projects"] } },
        required: ["page"],
        additionalProperties: false,
      },
      execute({ page }) {
        if (page !== "home" && page !== "projects") {
          throw new Error("Page must be home or projects.");
        }
        window.location.assign(page === "home" ? "./" : "projects.html");
        return { content: [{ type: "text", text: `Navigating to ${page}.` }] };
      },
    },
  ];

  let controller;

  function registerTools() {
    controller = new AbortController();
    const signal = controller.signal;
    const registrations = tools.map(async (tool) => {
      try {
        await modelContext.registerTool(tool, { signal });
        if (typeof modelContext.unregisterTool === "function") {
          const unregister = () => modelContext.unregisterTool(tool.name);
          if (signal.aborted) unregister();
          else signal.addEventListener("abort", unregister, { once: true });
        }
      } catch (error) {
        if (!signal.aborted) console.error(`Failed to register WebMCP tool ${tool.name}:`, error);
      }
    });
    if (typeof modelContext.waitForToolsUntil === "function") {
      modelContext.waitForToolsUntil(Promise.all(registrations));
    }
  }

  registerTools();
  window.addEventListener("pagehide", () => controller.abort());
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) registerTools();
  });
})();
