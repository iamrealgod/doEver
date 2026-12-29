export interface ToolSelectOption {
  value: string;
  label: string;
  description?: string;
  swatch?: string;
}

export interface WritingEntry {
  id: string;
  text: string;
  updated: number;
  color: number;
  pinned: boolean;
  question: string;
}

export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T | null;
  traceId: string;
}
export interface TestResult {
  name: string;
  time: string;
}
export interface Voice {
  id: string;
  name: string;
  description: string;
  previewUrl: string;
}
export interface TtsQuota {
  maxUses: number;
  usedUses: number;
  maxMinutes: number;
  usedSeconds: number;
  maxMinutesPerTask: number;
}
export interface SpeechTask {
  sourceUrl: string | null;
  title: string;
  text: string;
  voiceId: string;
  semanticEnabled: boolean;
  duration: number;
  position: number;
  bookmarked: boolean;
  waveform: number[];
  chapters: { title: string; start: number; text: string }[];
  id: string;
  status:
    | "FETCHING"
    | "READING"
    | "WRITING"
    | "PENDING"
    | "ANALYZING"
    | "SYNTHESIZING"
    | "COMPLETED"
    | "FAILED";
  progress: number;
  fallback: boolean;
  audioUrl: string | null;
  error: string | null;
}

export interface TwinHandle {
  openTwin: (trigger: HTMLButtonElement) => void;
}

export interface GalleryProps extends TwinHandle {
  search: boolean;
  q: string;
  setQ: (q: string) => void;
  category: string;
  setCategory: (v: string) => void;
  list: boolean;
  setList: (v: boolean) => void;
  close: () => void;
}

export type AgentKind = "chat" | "image" | "video";
export type MediaKind = Exclude<AgentKind, "chat">;
export interface GenerationCapability {
  ratios: string[];
  resolutions: string[];
  durations: number[];
  backgrounds: string[];
  reference: boolean;
  requiresReference: boolean;
  firstFrame: boolean;
  lastFrame: boolean;
}
export interface GenerationSettings {
  model: string;
  ratio: string;
  resolution: string;
  background?: string;
  duration?: number;
}
export interface GenerationFiles {
  reference?: File;
  lastFrame?: File;
}
export interface AgentModel {
  capability?: GenerationCapability;
  id: string;
  name: string;
  kind: AgentKind;
  ready: boolean;
}
export interface AgentAccount {
  unlimited?: boolean;
  id: string;
  name: string;
  enabled: boolean;
  expires: string | null;
  expired?: boolean;
  models: string[];
  chat: number;
  image: number;
  video: number;
  usage?: Record<string, number>;
}
export interface AgentCustom {
  id: string;
  name: string;
  url: string;
  secret: string;
  model: string;
  enabled: boolean;
}
export interface AgentAdmin {
  guestEnabled: boolean;
  accounts: AgentAccount[];
  custom: AgentCustom[];
  models: AgentModel[];
  retention: { image: number; video: number };
}
export interface DailyGuest {
  code: string;
  expiresAt: string;
}
export interface AgentRole {
  id: string;
  name: string;
  prompt: string;
  avatar: string;
  model: string;
}
export interface AgentWork {
  aspect?: number;
  position?: number;
  resolution?: string;
  background?: string;
  duration?: number;
  retryOf?: string;
  reference?: string;
  lastFrame?: string;
  materialsExpired?: boolean;
  started?: string;
  archiving?: boolean;
  id: string;
  thread: string;
  kind: "image" | "video";
  prompt: string;
  model: string;
  ratio: string;
  status: string;
  expires?: string;
  created: string;
}
export interface AgentState {
  deepSeekThinking: boolean;
  user: AgentAccount;
  models: AgentModel[];
  roles: { content: string }[];
  threads: { content: string }[];
  works: AgentWork[];
  usage: Record<string, number>;
}
export interface AgentStep {
  label: string;
  kind: string;
  value: string;
}
export interface AgentMessage {
  steps?: AgentStep[];
  interrupted?: boolean;
  thinking?: boolean;
  role: "user" | "assistant" | "system";
  content: string;
  model?: string;
}
export interface AgentThread {
  id: string;
  title: string;
  messages: AgentMessage[];
  local: boolean;
  sync: boolean;
  model: string;
  role: string;
}

export interface AgentStreamEvent {
  phase: "step" | "connected" | "thinking" | "answer" | "done";
  text: string;
}
export interface AgentStreamOptions {
  tools?: boolean;
  code: string;
  model: string;
  messages: AgentMessage[];
  thinking: boolean;
  signal: AbortSignal;
  local?: { address: string; tag: string; supports: boolean };
  onChunk: (event: AgentStreamEvent) => void;
}
export interface AgentPickerProps {
  models: AgentModel[];
  value: string;
  disabled?: boolean;
  label: string;
  thinking?: boolean;
  toggle?: () => void;
  onSelect: (id: string) => void;
  localName?: string;
  hostName?: string;
  configure?: () => void;
}

export type TwinReply = {
  answer: string;
  topic: string;
  context?: string;
  suggestions?: string[];
};
export type TwinStreamEvent =
  | { phase: "intent" | "search" | "compose" }
  | { phase: "answer"; text: string };
export type TwinStreamOptions = {
  question: string;
  topic: string;
  trail: string[];
  context?: string;
  signal: AbortSignal;
  onChunk: (chunk: TwinStreamEvent) => void;
};
export type TwinTurn = {
  question: string;
  answer: string;
  reply?: TwinReply;
  phase?: TwinStreamEvent["phase"] | "connecting";
  error?: string;
};

export interface TtsAdminAccount {
  id: string;
  name: string;
  quota: TtsQuota;
}
export interface TtsAdmin {
  accounts: (TtsAdminAccount & { canLink: boolean })[];
  legacy: TtsAdminAccount[];
}
