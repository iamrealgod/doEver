import catalog from "./catalog.json";
export const projects = catalog
  .filter((p) => p.platforms.includes("web"))
  .sort((a, b) => a.order - b.order);
