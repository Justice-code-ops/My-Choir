import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Music2, Search } from "lucide-react";
import { publicAPI } from "../../api/client";
import { resolveAssetUrl } from "../../utils/format";

const voiceParts = ["Soprano", "Alto", "Tenor", "Bass"];

export default function OurMusic() {
  const [tracks, setTracks] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [search, setSearch] = useState("");
  const [voicePart, setVoicePart] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const response = await publicAPI.getMusic({
          page: pagination.page,
          limit: 12,
          search: search.trim() || undefined,
          voicePart: voicePart || undefined,
          category: category || undefined
        });
        if (!active) return;
        setTracks(response.data?.data || []);
        setPagination((current) => ({ ...current, ...(response.data?.pagination || {}) }));
      } catch (err) {
        if (active) setError(err.response?.data?.message || "Public recordings could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [pagination.page, search, voicePart, category, retryCount]);

  return (
    <div>
      <section className="border-b border-gray-200 bg-gray-50 py-14 dark:border-dark-700 dark:bg-dark-900 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="mb-3 text-sm font-semibold uppercase text-blue-700 dark:text-blue-300">Voice of Light Chorale</p>
          <h1 className="max-w-3xl text-4xl font-bold text-gray-950 dark:text-white">Our Music</h1>
          <p className="mt-4 max-w-2xl text-lg text-gray-700 dark:text-gray-300">Listen to performances and recordings the choir has approved for public sharing.</p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-7 grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_180px_220px]">
          <label className="relative block">
            <span className="sr-only">Search public recordings</span>
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={search} onChange={(event) => { setSearch(event.target.value); setPagination((current) => ({ ...current, page: 1 })); }} placeholder="Search songs or composers" className="w-full rounded-md border border-gray-300 bg-white py-2.5 pl-10 pr-3 text-sm dark:border-dark-600 dark:bg-dark-800 dark:text-white" />
          </label>
          <label>
            <span className="sr-only">Filter by voice part</span>
            <select value={voicePart} onChange={(event) => { setVoicePart(event.target.value); setPagination((current) => ({ ...current, page: 1 })); }} className="w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm dark:border-dark-600 dark:bg-dark-800 dark:text-white">
              <option value="">All voice parts</option>{voiceParts.map((part) => <option key={part}>{part}</option>)}
            </select>
          </label>
          <label>
            <span className="sr-only">Filter by category or event</span>
            <input value={category} onChange={(event) => { setCategory(event.target.value); setPagination((current) => ({ ...current, page: 1 })); }} placeholder="Filter by category or event" className="w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm dark:border-dark-600 dark:bg-dark-800 dark:text-white" />
          </label>
        </div>

        {error && <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200"><span>{error}</span><button type="button" onClick={() => setRetryCount((value) => value + 1)} className="font-semibold underline">Retry</button></div>}

        {loading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3" aria-live="polite">{[1, 2, 3].map((item) => <div key={item} className="h-52 animate-pulse rounded-md bg-gray-100 dark:bg-dark-800" />)}</div>
        ) : tracks.length ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {tracks.map((track) => (
              <article key={track._id} className="min-w-0 border-t-2 border-blue-700 bg-white py-5 dark:border-blue-400 dark:bg-dark-800">
                <div className="flex items-start gap-3">
                  <Music2 size={20} className="mt-1 shrink-0 text-blue-700 dark:text-blue-300" />
                  <div className="min-w-0 flex-1">
                    <h2 className="break-words text-lg font-semibold text-gray-900 dark:text-white">{track.title}</h2>
                    <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{[track.composer, track.category, track.voicePart].filter(Boolean).join(" · ") || "Choir recording"}</p>
                  </div>
                </div>
                {track.summary && <p className="mt-4 line-clamp-3 text-sm leading-6 text-gray-700 dark:text-gray-300">{track.summary}</p>}
                {track.file?.url && <audio controls preload="none" className="mt-5 w-full" src={resolveAssetUrl(track.file.url)} aria-label={`Play ${track.title}`} />}
              </article>
            ))}
          </div>
        ) : (
          <div className="border-y border-gray-200 py-14 text-center dark:border-dark-700">
            <Music2 size={28} className="mx-auto text-gray-400" />
            <h2 className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">No public recordings found</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-gray-600 dark:text-gray-400">Only approved recordings appear here. Try a different search, or check back when a new performance is shared.</p>
          </div>
        )}

        {pagination.pages > 1 && <nav aria-label="Music pages" className="mt-8 flex items-center justify-between border-t border-gray-200 pt-4 dark:border-dark-700">
          <button type="button" disabled={pagination.page <= 1 || loading} onClick={() => setPagination((current) => ({ ...current, page: current.page - 1 }))} className="rounded-md border border-gray-300 px-3 py-2 text-sm disabled:opacity-50 dark:border-dark-600">Previous</button>
          <span className="text-sm text-gray-600 dark:text-gray-400">Page {pagination.page} of {pagination.pages}</span>
          <button type="button" disabled={pagination.page >= pagination.pages || loading} onClick={() => setPagination((current) => ({ ...current, page: current.page + 1 }))} className="rounded-md border border-gray-300 px-3 py-2 text-sm disabled:opacity-50 dark:border-dark-600">Next</button>
        </nav>}
      </section>

      <section className="border-t border-gray-200 bg-gray-50 py-10 dark:border-dark-700 dark:bg-dark-900">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="text-gray-800 dark:text-gray-200">Want to sing with us?</p>
          <Link to="/join-us" className="font-semibold text-blue-700 hover:underline dark:text-blue-300">Explore joining the choir</Link>
        </div>
      </section>
    </div>
  );
}
