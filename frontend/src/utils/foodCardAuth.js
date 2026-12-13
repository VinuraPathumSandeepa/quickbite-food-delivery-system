export function canAttemptFoodAdd({ authReady, busy, unavailable }) {
  return authReady && !busy && !unavailable;
}

export function foodAddLabel({ authReady, busy, unavailable }) {
  if (unavailable) return "Unavailable";
  if (!authReady) return "Checking session…";
  if (busy) return "Adding…";
  return "Add +";
}
