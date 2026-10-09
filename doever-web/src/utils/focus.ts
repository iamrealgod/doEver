export const initialClock = {
  mode: "focus" as "focus" | "rest",
  focus: 25,
  rest: 5,
  task: "",
  bell: true,
  deadline: null as number | null,
  paused: null as number | null,
  day: "",
  rounds: 0,
  minutes: 0,
};

type Clock = typeof initialClock;

function validMinutes(value: number) {
  return Number.isInteger(value) && value > 0 && value <= 60;
}

export function readClock(raw: string | null): Clock {
  const state = raw && JSON.parse(raw);
  if (
    !state ||
    !["focus", "rest"].includes(state.mode) ||
    !validMinutes(state.focus) ||
    !validMinutes(state.rest) ||
    typeof state.task !== "string" ||
    state.task.length > 60 ||
    typeof state.bell !== "boolean" ||
    typeof state.day !== "string" ||
    !Number.isSafeInteger(state.rounds) ||
    state.rounds < 0 ||
    !Number.isSafeInteger(state.minutes) ||
    state.minutes < 0 ||
    !(
      state.deadline === null ||
      (Number.isSafeInteger(state.deadline) &&
        state.deadline > 0 &&
        state.paused === null)
    ) ||
    !(
      state.paused === null ||
      (Number.isInteger(state.paused) &&
        state.paused >= 0 &&
        state.paused <= state[state.mode] * 60000)
    )
  )
    return initialClock;
  return state;
}

export function remaining(clock: Clock, now: number) {
  const duration = clock[clock.mode] * 60000;
  if (clock.deadline === null) return clock.paused ?? duration;
  return Math.min(duration, Math.max(0, clock.deadline - now));
}

export function finish(clock: Clock, now: number): Clock {
  if (clock.deadline === null || clock.deadline > now) return clock;
  const end = { ...clock, deadline: null, paused: 0 };
  if (clock.mode === "rest") return end;
  const day = new Date(clock.deadline).toDateString();
  return {
    ...end,
    day,
    rounds: (clock.day === day ? clock.rounds : 0) + 1,
    minutes: (clock.day === day ? clock.minutes : 0) + clock.focus,
  };
}

export function toggle(clock: Clock, now: number): Clock {
  if (clock.deadline !== null) {
    if (clock.deadline <= now) return finish(clock, now);
    return { ...clock, deadline: null, paused: remaining(clock, now) };
  }
  const duration = clock.paused || clock[clock.mode] * 60000;
  return { ...clock, deadline: now + duration, paused: null };
}

export function durationLabel(milliseconds: number) {
  const seconds = Math.ceil(milliseconds / 1000);
  return [Math.floor(seconds / 60), seconds % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

export function dialMinutes(x: number, y: number) {
  const minute = ((Math.atan2(x, -y) * 30) / Math.PI + 60) % 60;
  return Math.round(minute) || 60;
}
