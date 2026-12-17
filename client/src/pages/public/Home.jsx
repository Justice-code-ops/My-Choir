import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, Music2 } from "lucide-react";
import { publicAPI } from "../../api/client";
import { formatDate, resolveAssetUrl } from "../../utils/format";

const excerpt = (item) => item.summary || item.body?.slice(0, 150) || "";

export default function Home() {
  const [events, setEvents] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [music, setMusic] = useState([]);
  const [gallery, setGallery] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      publicAPI.getUpcomingEvents(),
      publicAPI.getAnnouncements(3),
      publicAPI.getMusic({ limit: 3, featured: true }),
      publicAPI.getGallery({ limit: 3 })
    ]).then((results) => {
      if (!active) return;
      setEvents(results[0].status === "fulfilled" ? results[0].value.data?.data?.slice(0, 3) || [] : []);
      setAnnouncements(results[1].status === "fulfilled" ? results[1].value.data?.data || [] : []);
      setMusic(results[2].status === "fulfilled" ? results[2].value.data?.data || [] : []);
      setGallery(results[3].status === "fulfilled" ? results[3].value.data?.data?.slice(0, 3) || [] : []);
      setLoadError(results.some((result) => result.status === "rejected"));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [retryCount]);

  const nextEvent = events[0];
  const daysUntil = nextEvent ? Math.max(0, Math.ceil((new Date(nextEvent.startsAt).getTime() - Date.now()) / 86400000)) : null;

  return (
    <div>
      <section className="overflow-hidden bg-[#14233c] text-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 py-14 sm:px-6 md:grid-cols-[minmax(0,1.2fr)_minmax(220px,0.8fr)] md:py-20 lg:px-8">
          <div className="max-w-3xl">
            <p className="mb-4 text-sm font-semibold uppercase text-sky-200">Voice of Light Chorale</p>
            <h1 className="text-4xl font-bold leading-tight sm:text-5xl">Many Voices. One Light. One Purpose.</h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-100">Experience the joy of worship, the power of harmony and the beauty of belonging to a family united through music.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/join-us" className="inline-flex items-center gap-2 rounded-md bg-white px-5 py-3 font-semibold text-[#14233c] hover:bg-sky-50">Join the Choir <ArrowRight size={17} /></Link>
              <Link to="/our-music" className="rounded-md border border-white/60 px-5 py-3 font-semibold text-white hover:bg-white/10">Watch Our Performances</Link>
              <Link to="/contact?subject=rehearsal-visit" className="px-3 py-3 font-semibold text-sky-100 underline decoration-sky-300 underline-offset-4 hover:text-white">Visit a Rehearsal</Link>
            </div>
          </div>
          <div className="flex items-center justify-center md:justify-end">
            <img src="/assets/logo.png" alt="Voice of Light Chorale logo" className="h-auto max-h-64 w-full max-w-xs object-contain" />
          </div>
        </div>
      </section>

      {!loading && loadError && <div role="alert" className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-sm text-amber-900 dark:text-amber-100 sm:px-6 lg:px-8"><span>Some public updates could not be loaded.</span><button type="button" onClick={() => { setLoading(true); setRetryCount((count) => count + 1); }} className="font-semibold underline">Retry</button></div>}

      <section className="border-b border-gray-200 bg-white py-10 dark:border-dark-700 dark:bg-dark-800">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 sm:px-6 md:grid-cols-3 lg:px-8">
          <div><h2 className="text-lg font-semibold text-gray-900 dark:text-white">Worship through music</h2><p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-400">A choir community united by faith, harmony, and a shared musical purpose.</p></div>
          <div><h2 className="text-lg font-semibold text-gray-900 dark:text-white">A place to grow</h2><p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-400">Explore the four voice parts and find your place, even if you are new to singing.</p></div>
          <div><h2 className="text-lg font-semibold text-gray-900 dark:text-white">Belong together</h2><p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-400">Meet the choir, ask about a rehearsal visit, or take the first step toward joining.</p></div>
        </div>
      </section>

      {loading && <section className="mx-auto max-w-7xl space-y-4 px-4 py-10 sm:px-6 lg:px-8" aria-live="polite"><div className="h-6 w-48 animate-pulse rounded bg-gray-100 dark:bg-dark-700" /><div className="h-28 animate-pulse rounded bg-gray-100 dark:bg-dark-700" /></section>}

      {!loading && events.length > 0 && <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-sm font-semibold uppercase text-blue-700 dark:text-blue-300">Gather with us</p><h2 className="mt-1 text-2xl font-bold text-gray-900 dark:text-white">Upcoming public events</h2></div>
          <Link to="/events" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300">All events <ArrowRight size={16} /></Link>
        </div>
        <div className="divide-y divide-gray-200 border-y border-gray-200 dark:divide-dark-700 dark:border-dark-700">
          {events.map((event, index) => <article key={event._id} className="grid grid-cols-1 gap-3 py-5 sm:grid-cols-[minmax(0,1fr)_180px] sm:items-center">
            <div><h3 className="font-semibold text-gray-900 dark:text-white">{event.title}</h3><p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{formatDate(event.startsAt)}{event.location ? ` · ${event.location}` : ""}</p>{event.description && <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">{excerpt(event)}</p>}</div>
            {index === 0 && daysUntil !== null && <p className="inline-flex items-center gap-2 text-sm font-medium text-blue-800 dark:text-blue-200"><CalendarDays size={17} />{daysUntil === 0 ? "Today" : daysUntil === 1 ? "Tomorrow" : `In ${daysUntil} days`}</p>}
          </article>)}
        </div>
      </section>}

      {!loading && music.length > 0 && <section className="border-y border-gray-200 bg-gray-50 py-12 dark:border-dark-700 dark:bg-dark-900">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-semibold uppercase text-blue-700 dark:text-blue-300">Listen</p><h2 className="mt-1 text-2xl font-bold text-gray-900 dark:text-white">Featured music</h2></div><Link to="/our-music" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300">Explore our music <ArrowRight size={16} /></Link></div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">{music.map((track) => <article key={track._id} className="min-w-0 border-t-2 border-blue-700 bg-white p-5 dark:border-blue-400 dark:bg-dark-800"><div className="flex items-start gap-3"><Music2 className="mt-1 shrink-0 text-blue-700 dark:text-blue-300" size={20} /><div className="min-w-0"><h3 className="break-words font-semibold text-gray-900 dark:text-white">{track.title}</h3><p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{[track.composer, track.category].filter(Boolean).join(" · ")}</p></div></div>{track.file?.url && <audio controls preload="none" className="mt-4 w-full" src={resolveAssetUrl(track.file.url)} aria-label={`Play ${track.title}`} />}</article>)}</div>
        </div>
      </section>}

      {!loading && gallery.length > 0 && <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-end justify-between gap-3"><div><p className="text-sm font-semibold uppercase text-blue-700 dark:text-blue-300">Together in harmony</p><h2 className="mt-1 text-2xl font-bold text-gray-900 dark:text-white">Choir moments</h2></div><Link to="/gallery" className="text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300">View gallery</Link></div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">{gallery.map((item) => <figure key={item._id} className="overflow-hidden bg-gray-100 dark:bg-dark-800">{item.file?.url && <img loading="lazy" src={resolveAssetUrl(item.file.url)} alt={item.title} className="aspect-[4/3] w-full object-cover" />}<figcaption className="p-3 text-sm text-gray-700 dark:text-gray-300">{item.title}</figcaption></figure>)}</div>
      </section>}

      {!loading && announcements.length > 0 && <section className="border-t border-gray-200 bg-gray-50 py-10 dark:border-dark-700 dark:bg-dark-900">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"><h2 className="text-xl font-bold text-gray-900 dark:text-white">News from the choir</h2><div className="mt-4 divide-y divide-gray-200 dark:divide-dark-700">{announcements.map((item) => <article key={item._id} className="py-4"><h3 className="font-semibold text-gray-900 dark:text-white">{item.title}</h3>{excerpt(item) && <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{excerpt(item)}</p>}</article>)}</div></div>
      </section>}

      <section className="bg-[#e7edf2] py-12 dark:bg-dark-800">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div><h2 className="text-2xl font-bold text-gray-900 dark:text-white">There is room for your voice.</h2><p className="mt-2 text-gray-700 dark:text-gray-300">Start a conversation or apply to become part of Voice of Light.</p></div>
          <div className="flex flex-wrap gap-3"><Link to="/join-us" className="rounded-md bg-blue-700 px-4 py-2.5 font-semibold text-white hover:bg-blue-800">Join the Choir</Link><Link to="/contact?subject=rehearsal-visit" className="rounded-md border border-gray-500 px-4 py-2.5 font-semibold text-gray-800 hover:bg-white dark:border-dark-500 dark:text-white dark:hover:bg-dark-700">Visit a Rehearsal</Link></div>
        </div>
      </section>
    </div>
  );
}
