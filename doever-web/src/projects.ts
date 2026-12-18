import catalog from "./catalog.json";
export const projects = catalog
  .filter((p) => p.platforms.includes("web"))
  .sort((a, b) => a.order - b.order)
  .map((p, i) => ({ ...p, id: String(i + 1).padStart(3, "0") }));
