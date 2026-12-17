import { useEffect, useState } from "react";
import { Download, FileAudio2, FileImage, FileText, Music2, Search, Video } from "lucide-react";
import { api, libraryAPI } from "../../api/client";
import { formatDate } from "../../utils/format";

const iconFor = (item) => item.type === "music-audio" ? FileAudio2
  : item.type === "gallery-image" ? FileImage
    : item.type === "gallery-video" ? Video
      : item.type === "music-sheet" ? Music2 : FileText;

const canPreview = (mime = "") => mime.startsWith("audio/") || mime.startsWith("video/") || mime.startsWith("image/") || mime === "application/pdf";

export default function MemberLibrary() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1 });
  const [search, setSearch] = useState("");
  const [voicePart, setVoicePart] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const response = await libraryAPI.listAvailable({
          page: pagination.page,
          limit: 20,
          search: search.trim() || undefined,
          voicePart: voicePart || undefined,
          category: category.trim() || undefined
        });
        if (!active) return;
        setItems(response.data?.data || []);
        setPagination((current) => ({ ...current, ...(response.data?.pagination || {}) }));
      } catch (err) {
        if (active) setError(err.response?.data?.message || "Choir materials could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    }, 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [pagination.page, search, voicePart, category, retry]);

  useEffect(() => () => {
    if (preview?.url) URL.revokeObjectURL(preview.url);
  }, [preview]);

  const openItem = async (item, download = false) => {
    if (!item.file?.url) return;
    setBusyId(item._id);
    setError("");
    try {
      const response = await api.get(item.file.url, { responseType: "blob" });
      const mimeType = response.headers["content-type"] || item.file.mimeType || "";
      if (download) {
        const url = URL.createObjectURL(response.data);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${String(item.title || "choir-material").replace(/[^a-z0-9-_]+/gi, "-") || "choir-material"}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        return;
      }
      if (!canPreview(mimeType)) {
        setError("Preview is not available for this file. Download it to open it on your device.");
        return;
      }
      setPreview({ id: item._id, url: URL.createObjectURL(response.data), mimeType, title: item.title });
    } catch (err) {
      setError(err.response?.data?.message || "This material could not be opened. Check your connection and try again.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header>
        <p className="text-sm font-semibold uppercase text-blue-700 dark:text-blue-300">Member resources</p>
        <h1 className="mt-1 text-3xl font-bold text-gray-900 dark:text-white">Choir Library</h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">Rehearsal materials and recordings shared with your account.</p>
      </header>

      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200"><span>{error}</span><button type="button" onClick={() => setRetry((current) => current + 1)} className="font-semibold underline">Retry</button></div>}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_180px_minmax(180px,240px)]">
        <label className="relative block"><span className="sr-only">Search materials</span><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input value={search} onChange={(event) => { setSearch(event.target.value); setPagination((current) => ({ ...current, page: 1 })); }} placeholder="Search title, composer, or keyword" className="w-full rounded-md border border-gray-300 bg-white py-2.5 pl-9 pr-3 text-sm dark:border-dark-600 dark:bg-dark-800 dark:text-white" /></label>
        <label><span className="sr-only">Filter by voice part</span><select value={voicePart} onChange={(event) => { setVoicePart(event.target.value); setPagination((current) => ({ ...current, page: 1 })); }} className="w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm dark:border-dark-600 dark:bg-dark-800 dark:text-white"><option value="">All voice parts</option><option>Soprano</option><option>Alto</option><option>Tenor</option><option>Bass</option><option>All</option></select></label>
        <label><span className="sr-only">Filter by event or category</span><input value={category} onChange={(event) => { setCategory(event.target.value); setPagination((current) => ({ ...current, page: 1 })); }} placeholder="Event or category" className="w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm dark:border-dark-600 dark:bg-dark-800 dark:text-white" /></label>
      </div>

      {loading ? <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-live="polite">{[1, 2, 3].map((key) => <div key={key} className="h-36 animate-pulse rounded-md bg-gray-100 dark:bg-dark-800" />)}</div>
        : items.length ? <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => {
            const Icon = iconFor(item);
            const itemPreview = preview?.id === item._id ? preview : null;
            return <article key={item._id} className="min-w-0 border border-gray-200 bg-white p-5 dark:border-dark-700 dark:bg-dark-800">
              <div className="flex items-start gap-3"><Icon size={20} className="mt-1 shrink-0 text-blue-700 dark:text-blue-300" /><div className="min-w-0 flex-1"><h2 className="break-words font-semibold text-gray-900 dark:text-white">{item.title}</h2><p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{[item.category, item.composer, item.voicePart].filter(Boolean).join(" · ") || item.type} · {formatDate(item.updatedAt)}</p></div></div>
              {item.summary && <p className="mt-3 text-sm leading-6 text-gray-700 dark:text-gray-300">{item.summary}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {item.file?.url && <button type="button" disabled={busyId === item._id} onClick={() => openItem(item)} className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50 dark:border-dark-600 dark:text-gray-100 dark:hover:bg-dark-700">{busyId === item._id ? "Loading..." : item.type === "music-audio" ? "Listen" : "Preview"}</button>}
                {item.file?.url && <button type="button" disabled={busyId === item._id} onClick={() => openItem(item, true)} className="inline-flex items-center gap-2 rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50 dark:border-dark-600 dark:text-gray-100 dark:hover:bg-dark-700"><Download size={15} />Download</button>}
              </div>
              {itemPreview && <div className="mt-4 border-t border-gray-200 pt-4 dark:border-dark-700">
                {itemPreview.mimeType.startsWith("audio/") && <audio controls preload="metadata" src={itemPreview.url} className="w-full" aria-label={`Play ${item.title}`} />}
                {itemPreview.mimeType.startsWith("video/") && <video controls preload="metadata" src={itemPreview.url} className="max-h-72 w-full rounded bg-black" aria-label={`Play ${item.title}`} />}
                {itemPreview.mimeType.startsWith("image/") && <img src={itemPreview.url} alt={item.title} className="max-h-72 w-full object-contain" />}
                {itemPreview.mimeType === "application/pdf" && <iframe title={`Preview ${item.title}`} src={itemPreview.url} className="h-72 w-full border-0" />}
              </div>}
            </article>;
          })}
        </div> : <div className="border-y border-gray-200 py-14 text-center dark:border-dark-700"><Music2 size={28} className="mx-auto text-gray-400" /><h2 className="mt-4 font-semibold text-gray-900 dark:text-white">No materials available</h2><p className="mt-2 text-sm text-gray-600 dark:text-gray-400">No published items match your account and filters. Check back later or ask a choir leader about a resource.</p></div>}

      {pagination.pages > 1 && <nav aria-label="Library pages" className="flex items-center justify-between border-t border-gray-200 pt-4 dark:border-dark-700"><button type="button" disabled={pagination.page <= 1 || loading} onClick={() => setPagination((current) => ({ ...current, page: current.page - 1 }))} className="rounded-md border border-gray-300 px-3 py-2 text-sm disabled:opacity-50 dark:border-dark-600">Previous</button><span className="text-sm text-gray-600 dark:text-gray-400">Page {pagination.page} of {pagination.pages}</span><button type="button" disabled={pagination.page >= pagination.pages || loading} onClick={() => setPagination((current) => ({ ...current, page: current.page + 1 }))} className="rounded-md border border-gray-300 px-3 py-2 text-sm disabled:opacity-50 dark:border-dark-600">Next</button></nav>}
    </div>
  );
}
