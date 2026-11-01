export type Stage = "shop" | "scan" | "pay" | "change" | "done";

export type Progress = {
  stage: Stage;
  task: number;
  basket: number[];
  scanned: number[];
  paid: number[];
  returned: number[];
  completed: number[];
};
