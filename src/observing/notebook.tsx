import { weeklyRecall, type Attempt, type Starts } from './recall';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { routes } from '@/lib/routes';
import { useAccount } from '@/lib/account';
import { formatTime, formatDate } from '@/lib/time';
import type { SkyEvent } from '@/types';

type Entry = {
  ref: string;
  name: string;
  at: number;
  minutes?: number;
  outcome: 'Found' | 'Blocked' | 'Missed' | 'Saved' | 'Event';
  tz: string;
};
type Book = { entries: Entry[]; resume?: { id: string; step: number }; attempts: Attempt[]; starts?: Starts };
const empty: Book = { entries: [], attempts: [] };
type Store = { books: Record<string, Book>; change: (key: string, patch: Partial<Book>) => void };
const store = create<Store>()(
  persist(
    (set) => ({
      books: {},
      change: (key, patch) => set((s) => ({ books: { ...s.books, [key]: { ...(s.books[key] ?? empty), ...patch } } })),
    }),
    { name: 'starhop.field.v1' },
  ),
);
export function useBook() {
  const id = useAccount((s) => s.user?.id ?? 'guest');
  const book = store((s) => s.books[id] ?? empty);
  return { ...book, change: (patch: Partial<Book>) => store.getState().change(id, patch) };
}
export function rememberStep(id: string, step: number) {
  const key = useAccount.getState().user?.id ?? 'guest',
    s = store.getState();
  const starts = s.books[key]?.starts ?? {};
  s.change(key, { resume: { id, step }, starts: starts[id] ? starts : { ...starts, [id]: Date.now() } });
}
export function recordAttempt(id: string, correct: boolean, hint: boolean) {
  const key = useAccount.getState().user?.id ?? 'guest',
    s = store.getState();
  s.change(key, {
    ...(s.books[key]?.resume?.id === id ? { resume: undefined } : {}),
    attempts: [{ id, correct, hint, at: Date.now() }, ...(s.books[key]?.attempts ?? [])].slice(0, 500),
  });
}
function stamp(t: number) {
  return new Date(t)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z/, 'Z');
}
export function calendarText(e: Entry) {
  const escape = (s: string) =>
    s
      .replace(/\\/g, '\\\\')
      .replace(/[\r\n]+/g, ' ')
      .replace(/([,;])/g, '\\$1');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Starhop//Observing//EN',
    'BEGIN:VEVENT',
    'UID:' + e.at + '-' + encodeURIComponent(e.ref) + '@starhop',
    'DTSTAMP:' + stamp(Date.now()),
    'DTSTART:' + stamp(e.at),
    'DTEND:' + stamp(e.at + (e.minutes ?? 30) * 60000),
    'SUMMARY:' + escape(e.name),
    'DESCRIPTION:' +
      escape(
        'Starhop · ' +
          e.tz +
          ' · ' +
          (e.outcome === 'Event' ? 'Event time. Check the local viewing window.' : 'Observing plan'),
      ),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
export function Save({ entry }: { entry: Entry }) {
  const { entries, change } = useBook();
  const has = entries.find(
    (a) => a.ref === entry.ref && a.at === entry.at && a.minutes === entry.minutes && a.outcome === entry.outcome,
  );
  return (
    <span className="field-save">
      <button
        type="button"
        className="btn"
        aria-pressed={!!has}
        onClick={() => change({ entries: has ? entries.filter((e) => e !== has) : [entry, ...entries] })}
      >
        {has ? 'Saved ✓' : entry.outcome === 'Event' ? 'Save event' : 'Save'}
      </button>
      {has && (
        <a download="starhop.ics" href={'data:text/calendar;charset=utf-8,' + encodeURIComponent(calendarText(entry))}>
          Calendar
        </a>
      )}
    </span>
  );
}
export function EventSave({ event, tz }: { event: SkyEvent; tz: string }) {
  return <Save entry={{ name: event.title, ref: event.kind, at: +event.date, tz, outcome: 'Event' }} />;
}
export function RecordView({ target, name, tz }: { target: string; name: string; tz: string }) {
  const { entries, change } = useBook();
  const [added, set] = useState<Entry>();
  if (added && entries.includes(added))
    return (
      <div className="field-row" role="status">
        {added.outcome} · saved on device{' '}
        <button
          className="btn"
          onClick={() => {
            change({ entries: entries.filter((x) => x !== added) });
            set(undefined);
          }}
        >
          Undo
        </button>
      </div>
    );
  return (
    <div className="field-row">
      {(['Found', 'Missed', 'Blocked'] as const).map((outcome, i) => (
        <button
          key={outcome}
          className={'btn ' + (!i ? 'btn--primary' : '')}
          onClick={() => {
            const e = { ref: target, name, tz, at: Date.now(), outcome };
            change({ entries: [e, ...entries] });
            set(e);
          }}
        >
          {['Found it', 'Missed it', 'Blocked'][i]}
        </button>
      ))}
    </div>
  );
}
export function Journal({ progress = false }: { progress?: boolean }) {
  const { entries, change, resume, attempts, starts = {} } = useBook();
  const recall = weeklyRecall(starts, attempts, Date.now());
  const review = recall.find((x) => x.due);
  const saved = entries.filter((e) => ['Saved', 'Event'].includes(e.outcome)),
    observations = entries.length - saved.length;
  if (!entries.length && !resume && !attempts.length) return null;
  return (
    <div className="journal">
      {review && (
        <Link to={routes.quiz('starhop', { hop: review.id })}>
          Try again without labels · {review.id.replaceAll('-', ' ')}
        </Link>
      )}
      {resume && (
        <Link to={routes.starhop(resume.id) + '?step=' + resume.step}>
          Resume {resume.id.replaceAll('-', ' ')} · step {resume.step + 1}
        </Link>
      )}
      <details open={progress || undefined}>
        <summary>
          Observing log · {observations} logged · {saved.length} saved
        </summary>
        <p className="dim">Saved on this device only. Observations are separate from practice scores.</p>
        {attempts.length > 0 && (
          <p>
            {attempts.filter((a) => a.correct && !a.hint).length} unaided successes ·{' '}
            {attempts.filter((a) => a.hint).length} assisted · {attempts.length} hop attempts
          </p>
        )}
        {progress && recall.length > 0 && (
          <p>
            Within seven days of starting a guide, you retried {recall.filter((x) => x.returned).length} of{' '}
            {recall.length} routes on a later day and found {recall.filter((x) => x.recalled).length} without hints.
          </p>
        )}
        {entries.map((e, i) => (
          <div className="log-row" key={i}>
            <div>
              <Link
                to={
                  e.outcome === 'Event'
                    ? routes.events()
                    : routes.sky(e.ref, e.outcome === 'Saved' ? new Date(e.at) : undefined)
                }
              >
                {e.name}
              </Link>{' '}
              · {e.outcome}
              <div className="dim">
                {formatDate(new Date(e.at), e.tz)} · {formatTime(new Date(e.at), e.tz)} · {e.tz.replaceAll('_', ' ')}
              </div>
            </div>
            {saved.includes(e) && (
              <a
                download="starhop.ics"
                href={'data:text/calendar;charset=utf-8,' + encodeURIComponent(calendarText(e))}
              >
                Calendar
              </a>
            )}
            <button
              className="btn btn--quiet"
              aria-label={'Remove ' + e.name}
              onClick={() => change({ entries: entries.filter((x) => x !== e) })}
            >
              Remove
            </button>
          </div>
        ))}
        <a
          download="starhop-log.json"
          href={
            'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify({ entries, attempts, starts }))
          }
        >
          Export log
        </a>
      </details>
    </div>
  );
}
