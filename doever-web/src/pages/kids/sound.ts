import { createContext, useContext } from "react";

export type Cue = "tap" | "step" | "hint" | "success" | "finish";

export const SoundContext = createContext<{
  play: (cue: Cue) => void;
  effects: boolean;
  enable: () => AudioContext | undefined;
  voice: boolean;
  setVoice: (on: boolean) => void;
} | null>(null);

export function usePlaySound() {
  const value = useContext(SoundContext);
  if (!value) throw new Error("请从儿童创意乐园进入游戏");
  return value;
}
