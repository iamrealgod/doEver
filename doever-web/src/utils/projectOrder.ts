export function resolveProjectOrder<T extends { slug: string }>(
  projects: readonly T[],
  stored: unknown,
): T[] {
  const remaining = new Map(projects.map((p) => [p.slug, p]));
  const ordered: T[] = [];
  if (Array.isArray(stored)) {
    for (const slug of stored) {
      const project = remaining.get(slug);
      if (project) {
        ordered.push(project);
        remaining.delete(slug);
      }
    }
  }
  return ordered.concat([...remaining.values()]);
}

export function moveProject<T>(
  projects: readonly T[],
  from: number,
  to: number,
): T[] {
  const next = [...projects];
  if (
    from !== to &&
    [from, to].every((i) => Number.isInteger(i) && i >= 0 && i < next.length)
  ) {
    const [project] = next.splice(from, 1);
    next.splice(to, 0, project);
  }
  return next;
}
