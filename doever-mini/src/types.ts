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
export interface DailyGuest {
  code: string;
  expiresAt: string;
}
export interface Voice {
  id: string;
  name: string;
  description: string;
  previewUrl: string;
}
export interface SpeechQuota {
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

export interface Recording {
  path: string;
  name: string;
  size: number;
  seconds?: number;
}
export interface VoiceNote {
  time: number;
  text: string;
}
export type RecorderState =
  "idle" | "starting" | "recording" | "paused" | "stopping";

export interface LocalPhoto {
  path: string;
  size: number;
}

export interface CompressionItem {
  source: LocalPhoto;
  result?: {
    width: number;
    height: number;
    quality: number;
    file: LocalPhoto;
  };
  error?: string;
  saved?: boolean;
}
