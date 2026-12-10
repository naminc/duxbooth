export type SequenceState =
  | { status: "idle"; token: number }
  | { status: "running" | "paused"; token: number; seconds: number }
  | { status: "shooting"; token: number };

export type SequenceAction =
  | { type: "start"; seconds: number }
  | { type: "tick" | "done"; token: number }
  | { type: "pause" | "resume" | "cancel" };

export const idle: SequenceState = { status: "idle", token: 0 };

export function sequenceReducer(
  state: SequenceState,
  action: SequenceAction,
): SequenceState {
  switch (action.type) {
    case "start":
      return state.status === "idle"
        ? { status: "running", token: state.token + 1, seconds: action.seconds }
        : state;
    case "tick":
      if (state.status !== "running" || action.token !== state.token)
        return state;
      return state.seconds <= 1
        ? { status: "shooting", token: state.token }
        : { ...state, seconds: state.seconds - 1 };
    case "pause":
      return state.status === "running"
        ? { ...state, status: "paused" }
        : state;
    case "resume":
      return state.status === "paused"
        ? { ...state, status: "running" }
        : state;
    case "cancel":
      return state.status === "idle"
        ? state
        : { status: "idle", token: state.token + 1 };
    case "done":
      return state.status === "shooting" && action.token === state.token
        ? { status: "idle", token: state.token }
        : state;
  }
}
