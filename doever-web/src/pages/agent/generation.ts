import type {
  AgentModel,
  AgentWork,
  GenerationFiles,
  GenerationSettings,
  MediaKind,
} from "@/types";

export function generationOptions(
  models: AgentModel[],
  kind: MediaKind,
  previous: Partial<GenerationSettings> = {},
) {
  const available = models.filter(
    (m) => m.ready && m.kind === kind && m.capability,
  );
  const model =
    available.find((m) => m.id === previous.model) ??
    available.find((m) => !m.capability?.requiresReference) ??
    available[0];
  const capability = model?.capability;
  if (!capability) return;
  const { ratios, resolutions, backgrounds, durations } = capability;
  const value: GenerationSettings = {
    model: model.id,
    ratio:
      previous.ratio && ratios.includes(previous.ratio)
        ? previous.ratio
        : ratios[0],
    resolution:
      previous.resolution && resolutions.includes(previous.resolution)
        ? previous.resolution
        : resolutions[0],
  };
  if (kind === "video")
    value.duration =
      previous.duration && durations.includes(previous.duration)
        ? previous.duration
        : durations.includes(5)
          ? 5
          : durations[0];
  else
    value.background =
      previous.background && backgrounds.includes(previous.background)
        ? previous.background
        : backgrounds[0];
  return { value, capability, available };
}

export function compatibleFiles(
  config: ReturnType<typeof generationOptions>,
  files: GenerationFiles,
): GenerationFiles {
  const caps = config?.capability;
  if (!files.reference || !(caps?.reference || caps?.firstFrame)) return {};
  return {
    reference: files.reference,
    lastFrame: caps.lastFrame ? files.lastFrame : undefined,
  };
}

export function generationPayload(job: AgentWork, files: GenerationFiles) {
  const {
    id,
    thread,
    position,
    retryOf,
    kind,
    model,
    prompt,
    ratio,
    resolution,
    background,
    duration,
  } = job;
  if (retryOf) return { id, thread, position, retryOf };
  const data = {
    id,
    thread,
    position,
    kind,
    model,
    prompt,
    ratio,
    resolution,
    background,
    duration,
  };
  if (!files.reference) return data;
  const form = new FormData();
  form.append(
    "job",
    new Blob([JSON.stringify(data)], { type: "application/json" }),
  );
  form.append("reference", files.reference, "reference");
  if (files.lastFrame) form.append("lastFrame", files.lastFrame, "lastFrame");
  return form;
}

// 位置只计对话消息，作品不进入大模型的聊天上下文。
export function worksByPosition(works: AgentWork[], count: number) {
  const groups = new Map<number, AgentWork[]>();
  for (const w of [...works].sort(
    (a, b) => Date.parse(a.created) - Date.parse(b.created),
  )) {
    const index = Math.min(w.position ?? count, count);
    const group = groups.get(index) ?? [];
    group.push(w);
    groups.set(index, group);
  }
  return groups;
}

export function workStatus(
  work: AgentWork,
  now: number,
): "ready" | "pending" | "failed" | "expired" {
  const expires = work.expires ? Date.parse(work.expires) : 0;
  if (work.status === "expired" || (expires > 0 && expires <= now))
    return "expired";
  if (work.status === "ready" || work.status === "failed") return work.status;
  return "pending";
}

export function libraryGroups(
  works: AgentWork[],
  kind: MediaKind,
  status: string,
  period: string,
  order: string,
  now: number,
) {
  const today = new Date(now);
  const year = today.getFullYear();
  // 按本地日历计算边界，夏令时切换日不一定有 24 小时。
  const midnight = (offset: number) =>
    new Date(year, today.getMonth(), today.getDate() + offset).getTime();
  const start = midnight(0);
  const yesterday = midnight(-1);
  const tomorrow = midnight(1);
  const since =
    period === "7" || period === "30" ? midnight(1 - Number(period)) : start;
  const direction = order === "oldest" ? 1 : -1;
  const items = works
    .filter(
      (w) =>
        w.kind === kind && (status === "all" || workStatus(w, now) === status),
    )
    .map((work) => ({ work, time: Date.parse(work.created) }))
    .filter(
      ({ time }) => period === "all" || (time >= since && time < tomorrow),
    )
    .sort((a, b) => direction * (a.time - b.time));

  const groups = new Map<string, AgentWork[]>();
  for (const { work, time } of items) {
    const date = new Date(time);
    const day = date.setHours(0, 0, 0, 0);
    const prefix = date.getFullYear() === year ? "" : date.getFullYear() + "年";
    const label =
      day === start
        ? "今天"
        : day === yesterday
          ? "昨天"
          : `${prefix}${date.getMonth() + 1}月${date.getDate()}日`;
    const group = groups.get(label) ?? [];
    group.push(work);
    groups.set(label, group);
  }
  return Array.from(groups, ([label, works]) => ({ label, works }));
}
