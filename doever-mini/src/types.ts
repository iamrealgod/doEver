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
