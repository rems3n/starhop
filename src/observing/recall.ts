export type Attempt = { id: string; at: number; correct: boolean; hint: boolean };
export type Starts = Record<string, number>;

/** One entry per guided route. A same-day success is practice, not delayed recall. */
export function weeklyRecall(starts: Starts, attempts: Attempt[], now: number) {
  const day = 86400000;
  const localDay = (ms: number) => new Date(ms).toDateString();
  return Object.entries(starts).map(([id, at]) => {
    const retries = attempts.filter(
      (a) => a.id === id && a.at > at && a.at <= at + day * 7 && localDay(a.at) !== localDay(at),
    );
    const recalled = retries.some((a) => a.correct && !a.hint);
    return {
      id,
      returned: !!retries.length,
      recalled,
      due: !recalled && now > at && now <= at + day * 7 && localDay(now) !== localDay(at),
    };
  });
}
