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
