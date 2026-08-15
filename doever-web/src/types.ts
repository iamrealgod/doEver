export interface ToolSelectOption {
  value: string;
  label: string;
  description?: string;
  swatch?: string;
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
  previewUrl: string;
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

export interface GalleryProps {
  search: boolean;
  q: string;
  setQ: (q: string) => void;
  category: string;
  setCategory: (v: string) => void;
  list: boolean;
  setList: (v: boolean) => void;
  close: () => void;
}
