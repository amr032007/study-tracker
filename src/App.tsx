import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Authenticator } from '@aws-amplify/ui-react';
import { generateClient } from 'aws-amplify/data';
import { getUrl, uploadData } from 'aws-amplify/storage';
import type { Schema } from '../amplify/data/resource';

const client = generateClient<Schema>();

type Session = Schema['StudySession']['type'];
type CourseTotal = { course: string; minutes: number };

const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD

function TotalsTable({ totals }: { totals: CourseTotal[] }) {
  if (totals.length === 0) return <p>No sessions yet.</p>;
  return (
    <table>
      <thead>
        <tr><th>Course</th><th>Minutes</th></tr>
      </thead>
      <tbody>
        {totals.map((t) => (
          <tr key={t.course}><td>{t.course}</td><td>{t.minutes}</td></tr>
        ))}
      </tbody>
    </table>
  );
}

// Shows a session's photo using a short-lived signed URL from Amplify Storage.
function Photo({ path }: { path: string }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    getUrl({ path }).then((r) => setUrl(r.url.toString()));
  }, [path]);
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noreferrer">
      <img src={url} alt="Notes" className="thumb" />
    </a>
  );
}

function StudyTracker() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [serverTotals, setServerTotals] = useState<CourseTotal[]>([]);
  const [course, setCourse] = useState('');
  const [minutes, setMinutes] = useState('');
  const [date, setDate] = useState(today());
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // Live list of the signed-in user's sessions (owner auth filters to "mine").
  useEffect(() => {
    const sub = client.models.StudySession.observeQuery().subscribe({
      next: ({ items }) => setSessions([...items]),
    });
    return () => sub.unsubscribe();
  }, []);

  // (b) Totals from the Lambda-backed custom query; refetch when sessions change.
  useEffect(() => {
    client.queries.totalsByCourse().then(({ data, errors }) => {
      if (errors) console.error(errors);
      setServerTotals((data ?? []).filter((t): t is CourseTotal => !!t));
    });
  }, [sessions]);

  // (a) Totals computed in the browser from the session list.
  const clientTotals = useMemo(() => {
    const sums: Record<string, number> = {};
    for (const s of sessions) sums[s.course] = (sums[s.course] ?? 0) + s.minutes;
    return Object.entries(sums)
      .map(([course, minutes]) => ({ course, minutes }))
      .sort((a, b) => b.minutes - a.minutes);
  }, [sessions]);

  const newestFirst = useMemo(
    () =>
      [...sessions].sort(
        (a, b) =>
          (b.date ?? '').localeCompare(a.date ?? '') ||
          b.createdAt.localeCompare(a.createdAt)
      ),
    [sessions]
  );

  async function addSession(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      let photoKey: string | undefined;
      if (photo) {
        const { path } = await uploadData({
          path: ({ identityId }) => `note-photos/${identityId}/${Date.now()}-${photo.name}`,
          data: photo,
        }).result;
        photoKey = path;
      }
      const { errors } = await client.models.StudySession.create({
        course: course.trim(),
        minutes: Number(minutes),
        date,
        note: note.trim() || undefined,
        photoKey,
      });
      if (errors) return alert(errors[0].message);
      setMinutes('');
      setNote('');
      setPhoto(null);
      if (fileInput.current) fileInput.current.value = '';
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <section>
        <h2>Log a session</h2>
        <form onSubmit={addSession}>
          <input placeholder="Course" value={course} onChange={(e) => setCourse(e.target.value)} required />
          <input type="number" min="1" placeholder="Minutes" value={minutes} onChange={(e) => setMinutes(e.target.value)} required />
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <input placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          <input ref={fileInput} type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
          <button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Add'}</button>
        </form>
      </section>

      <section>
        <h2>Past sessions</h2>
        {newestFirst.length === 0 ? (
          <p>No sessions yet.</p>
        ) : (
          <ul>
            {newestFirst.map((s) => (
              <li key={s.id}>
                <strong>{s.date}</strong> · {s.course} · {s.minutes} min
                {s.note && <> · <em>{s.note}</em></>}
                {s.photoKey && <Photo path={s.photoKey} />}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="totals">
        <div>
          <h2>Totals by course (frontend)</h2>
          <TotalsTable totals={clientTotals} />
        </div>
        <div>
          <h2>Totals by course (Lambda)</h2>
          <TotalsTable totals={serverTotals} />
        </div>
      </section>
    </>
  );
}

export default function App() {
  return (
    <Authenticator>
      {({ signOut, user }) => (
        <main>
          <header>
            <h1>Study Tracker</h1>
            <span>{user?.signInDetails?.loginId}</span>
            <button onClick={signOut}>Sign out</button>
          </header>
          <StudyTracker />
        </main>
      )}
    </Authenticator>
  );
}
