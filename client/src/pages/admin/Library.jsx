import { useEffect, useRef, useState } from "react";
import { Download, FileAudio2, FileImage, FileText, Music2, Plus, Search, Save, Trash2, Upload, Video, X } from "lucide-react";
import { adminContentAPI, api } from "../../api/client";
import { formatDate } from "../../utils/format";

const mediaTypes = [
  ["resource", "Resource"],
  ["music-audio", "Audio recording"],
  ["music-sheet", "Score or sheet music"],
  ["gallery-image", "Gallery image"],
  ["gallery-video", "Gallery video"]
];

const emptyForm = {
  type: "resource",
  title: "",
  summary: "",
  category: "",
  composer: "",
  voicePart: "",
  mediaGroup: "",
  tags: "",
  visibility: "admins",
  published: false,
  approvedForPublic: false,
  consentConfirmed: false,
  featured: false
};

const fileAccept = {
  resource: ".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,.mp3,.wav,.mp4,.webm",
  "music-audio": ".mp3,.wav",
  "music-sheet": ".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp",
  "gallery-image": ".jpg,.jpeg,.png,.webp",
  "gallery-video": ".mp4,.webm"
};

const humanSize = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return "Size unavailable";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / (1024 ** index)).toFixed(index ? 1 : 0)} ${units[index]}`;
};

const safeName = (value) => `${String(value || "choir-material").replace(/[^a-z0-9-_]+/gi, "-").replace(/^-+|-+$/g, "") || "choir-material"}`;

const previewable = (mimeType = "") => mimeType.startsWith("image/")
  || mimeType.startsWith("audio/")
  || mimeType.startsWith("video/")
  || mimeType === "application/pdf";

const MaterialIcon = ({ type }) => {
  if (type === "music-audio") return <FileAudio2 size={18} />;
  if (type === "gallery-image") return <FileImage size={18} />;
  if (type === "gallery-video") return <Video size={18} />;
  if (type === "music-sheet") return <Music2 size={18} />;
  return <FileText size={18} />;
};

export default function AdminLibrary() {
  const [items, setItems] = useState([]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fileLoading, setFileLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const requestId = useRef(0);

  const loadItems = async (query = search, type = typeFilter) => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    try {
      const response = await adminContentAPI.listMedia({ search: query || undefined, type: type || undefined, limit: 100 });
      if (currentRequest !== requestId.current) return;
      const nextItems = response.data?.data || [];
      setItems(nextItems);
      setSelected((current) => current ? nextItems.find((item) => item._id === current._id) || null : null);
      setError("");
    } catch (err) {
      if (currentRequest === requestId.current) setError(err.response?.data?.message || "The library could not be loaded.");
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => loadItems(), 250);
    return () => window.clearTimeout(timer);
  }, [search, typeFilter]);

  useEffect(() => () => {
    if (preview?.url) URL.revokeObjectURL(preview.url);
  }, [preview]);

  const updateField = (name, value) => setForm((current) => ({ ...current, [name]: value }));

  const clearPreview = () => setPreview(null);

  const fetchBlob = async (item) => {
    const response = await api.get(item.file.url, { responseType: "blob" });
    return { blob: response.data, mimeType: response.headers["content-type"] || item.file.mimeType || "" };
  };

  const selectItem = (item) => {
    clearPreview();
    setSelected(item);
    setError("");
    setMessage("");
    setFile(null);
    setForm({
      type: item.type,
      title: item.title || "",
      summary: item.summary || "",
      category: item.category || "",
      composer: item.composer || "",
      voicePart: item.voicePart || "",
      mediaGroup: item.mediaGroup || "",
      tags: item.tags?.join(", ") || "",
      visibility: item.visibility || "admins",
      published: Boolean(item.published),
      approvedForPublic: Boolean(item.approvedForPublic),
      consentConfirmed: Boolean(item.consentConfirmed),
      featured: Boolean(item.featured)
    });
  };

  const newItem = () => {
    clearPreview();
    setSelected(null);
    setForm(emptyForm);
    setFile(null);
    setMessage("");
    setError("");
  };

  const handlePreview = async (item = selected) => {
    if (!item?.file?.url) return;
    setFileLoading(true);
    setError("");
    try {
      const result = await fetchBlob(item);
      if (!previewable(result.mimeType)) {
        setError("Preview is not available for this file type. Use Download to open it locally.");
        return;
      }
      clearPreview();
      setPreview({ id: item._id, url: URL.createObjectURL(result.blob), mimeType: result.mimeType, title: item.title });
    } catch (err) {
      setError(err.response?.data?.message || "This material could not be opened. Check your access and try again.");
    } finally {
      setFileLoading(false);
    }
  };

  const handleDownload = async (item = selected) => {
    if (!item?.file?.url) return;
    setFileLoading(true);
    setError("");
    try {
      const { blob } = await fetchBlob(item);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = safeName(item.title);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.response?.data?.message || "Download failed. Please try again.");
    } finally {
      setFileLoading(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!form.title.trim()) return setError("Add a title for this material.");
    if (!selected && !file) return setError("Choose a file to upload.");
    if (form.visibility === "public" && form.published && (!form.approvedForPublic || !form.consentConfirmed)) {
      return setError("Public materials need publication approval and any required consent.");
    }

    setSaving(true);
    const payload = {
      ...form,
      title: form.title.trim(),
      summary: form.summary.trim(),
      category: form.category.trim(),
      composer: form.composer.trim(),
      mediaGroup: form.mediaGroup.trim(),
      tags: form.tags,
      voicePart: form.voicePart || ""
    };
    try {
      if (selected) {
        await adminContentAPI.updateMedia(selected._id, payload, file);
        setMessage("Library material updated.");
      } else {
        await adminContentAPI.createMedia(payload, file);
        setMessage("Material uploaded to the library.");
      }
      setFile(null);
      await loadItems();
    } catch (err) {
      setError(err.response?.data?.message || "The material could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selected || !window.confirm(`Remove "${selected.title}" and its stored file? This cannot be undone.`)) return;
    setError("");
    setMessage("");
    try {
      await adminContentAPI.deleteMedia(selected._id);
      clearPreview();
      setSelected(null);
      setForm(emptyForm);
      setMessage("Material removed.");
      await loadItems();
    } catch (err) {
      setError(err.response?.data?.message || "The material could not be removed.");
    }
  };

  const currentPreview = preview?.id === selected?._id ? preview : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Choir Library</h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">Manage recordings, scores, rehearsal resources, and approved gallery media.</p>
        </div>
        <button type="button" onClick={newItem} className="inline-flex items-center justify-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">
          <Plus size={17} /> New material
        </button>
      </header>

      {message && <div role="status" className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200">{message}</div>}
      {error && <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">{error}</div>}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.4fr)]">
        <section className="min-w-0 rounded-md border border-gray-200 bg-white dark:border-dark-700 dark:bg-dark-800">
          <div className="border-b border-gray-200 p-4 dark:border-dark-700">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <label className="relative block">
                <span className="sr-only">Search library</span>
                <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search materials" className="w-full rounded-md border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-dark-600 dark:bg-dark-700 dark:text-white" />
              </label>
              <label>
                <span className="sr-only">Filter by material type</span>
                <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm dark:border-dark-600 dark:bg-dark-700 dark:text-white">
                  <option value="">All types</option>
                  {mediaTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            </div>
          </div>
          <div className="max-h-[70vh] overflow-y-auto">
            {loading ? (
              <div className="space-y-3 p-4" aria-live="polite"><div className="h-14 animate-pulse rounded bg-gray-100 dark:bg-dark-700" /><div className="h-14 animate-pulse rounded bg-gray-100 dark:bg-dark-700" /><div className="h-14 animate-pulse rounded bg-gray-100 dark:bg-dark-700" /></div>
            ) : items.length ? items.map((item) => (
              <button key={item._id} type="button" onClick={() => selectItem(item)} className={`flex w-full items-start gap-3 border-b border-gray-100 p-4 text-left hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-dark-700 dark:hover:bg-dark-700 ${selected?._id === item._id ? "bg-blue-50 dark:bg-blue-950/30" : ""}`}>
                <span className="mt-0.5 text-blue-700 dark:text-blue-300"><MaterialIcon type={item.type} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-gray-900 dark:text-white">{item.title}</span>
                  <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">{item.category || item.type} · {item.visibility} · {item.published ? "Published" : "Draft"}</span>
                </span>
                <span className="whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">{formatDate(item.updatedAt)}</span>
              </button>
            )) : !loading && <p className="px-4 py-10 text-center text-sm text-gray-500 dark:text-gray-400">No library materials match this search.</p>}
          </div>
        </section>

        <section className="min-w-0 rounded-md border border-gray-200 bg-white dark:border-dark-700 dark:bg-dark-800">
          <form onSubmit={handleSubmit} className="space-y-5 p-4 sm:p-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{selected ? "Edit material" : "Add material"}</h2>
              {selected && <button type="button" title="Clear selection" onClick={newItem} className="rounded p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-dark-700"><X size={18} /></button>}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="space-y-1 text-sm font-medium text-gray-700 dark:text-gray-300">Material type
                <select value={form.type} onChange={(event) => updateField("type", event.target.value)} disabled={Boolean(selected)} className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 dark:border-dark-600 dark:bg-dark-700 dark:text-white">
                  {mediaTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="space-y-1 text-sm font-medium text-gray-700 dark:text-gray-300">Voice part
                <select value={form.voicePart} onChange={(event) => updateField("voicePart", event.target.value)} className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 dark:border-dark-600 dark:bg-dark-700 dark:text-white">
                  <option value="">All or not specified</option><option>Soprano</option><option>Alto</option><option>Tenor</option><option>Bass</option><option>All</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1 text-sm font-medium text-gray-700 dark:text-gray-300">Title
              <input required maxLength={160} value={form.title} onChange={(event) => updateField("title", event.target.value)} className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 dark:border-dark-600 dark:bg-dark-700 dark:text-white" />
            </label>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block space-y-1 text-sm font-medium text-gray-700 dark:text-gray-300">Category / event
                <input maxLength={80} value={form.category} onChange={(event) => updateField("category", event.target.value)} className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 dark:border-dark-600 dark:bg-dark-700 dark:text-white" />
              </label>
              <label className="block space-y-1 text-sm font-medium text-gray-700 dark:text-gray-300">Composer
                <input maxLength={120} value={form.composer} onChange={(event) => updateField("composer", event.target.value)} className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 dark:border-dark-600 dark:bg-dark-700 dark:text-white" />
              </label>
              <label className="block space-y-1 text-sm font-medium text-gray-700 dark:text-gray-300">Setlist / media group
                <input maxLength={120} value={form.mediaGroup} onChange={(event) => updateField("mediaGroup", event.target.value)} className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 dark:border-dark-600 dark:bg-dark-700 dark:text-white" />
              </label>
              <label className="block space-y-1 text-sm font-medium text-gray-700 dark:text-gray-300">Tags
                <input value={form.tags} onChange={(event) => updateField("tags", event.target.value)} placeholder="Separate with commas" className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 dark:border-dark-600 dark:bg-dark-700 dark:text-white" />
              </label>
            </div>

            <label className="block space-y-1 text-sm font-medium text-gray-700 dark:text-gray-300">Description
              <textarea rows={3} maxLength={800} value={form.summary} onChange={(event) => updateField("summary", event.target.value)} className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 dark:border-dark-600 dark:bg-dark-700 dark:text-white" />
            </label>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block space-y-1 text-sm font-medium text-gray-700 dark:text-gray-300">Visibility
                <select value={form.visibility} onChange={(event) => updateField("visibility", event.target.value)} className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 dark:border-dark-600 dark:bg-dark-700 dark:text-white">
                  <option value="admins">Admins only</option><option value="members">Members</option><option value="public">Public</option>
                </select>
              </label>
              <label className="block space-y-1 text-sm font-medium text-gray-700 dark:text-gray-300">Upload or replace file
                <span className="flex min-h-10 items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 dark:border-dark-600 dark:bg-dark-700 dark:text-white"><Upload size={16} className="shrink-0 text-gray-500" /><input type="file" accept={fileAccept[form.type]} onChange={(event) => setFile(event.target.files?.[0] || null)} className="min-w-0 w-full text-xs" /></span>
              </label>
            </div>
            {selected?.file && <p className="text-xs text-gray-500 dark:text-gray-400">Current file: {humanSize(selected.file.size)} · version {selected.file.version || 1}{selected.replacedFiles?.length ? ` · ${selected.replacedFiles.length} previous version(s)` : ""}</p>}

            <div className="flex flex-wrap gap-x-5 gap-y-3 text-sm text-gray-700 dark:text-gray-300">
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.published} onChange={(event) => updateField("published", event.target.checked)} /> Published</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.featured} onChange={(event) => updateField("featured", event.target.checked)} /> Feature in public music</label>
            </div>

            {form.visibility === "public" && <div className="space-y-3 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-gray-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-gray-100">
              <p>Public material remains hidden until it is published, approved, and any required permissions are confirmed.</p>
              <label className="flex items-start gap-2"><input className="mt-1" type="checkbox" checked={form.approvedForPublic} onChange={(event) => updateField("approvedForPublic", event.target.checked)} /> <span>Reviewed and approved for public release.</span></label>
              <label className="flex items-start gap-2"><input className="mt-1" type="checkbox" checked={form.consentConfirmed} onChange={(event) => updateField("consentConfirmed", event.target.checked)} /> <span>Required recording, image, and participant permissions are confirmed.</span></label>
            </div>}

            <div className="flex flex-wrap items-center gap-2">
              <button type="submit" disabled={saving || fileLoading} className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60"><Save size={16} />{saving ? "Saving..." : "Save material"}</button>
              {selected && <button type="button" disabled={fileLoading} onClick={() => handlePreview()} className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-60 dark:border-dark-600 dark:text-gray-200 dark:hover:bg-dark-700">{fileLoading ? "Opening..." : "Preview"}</button>}
              {selected && <button type="button" disabled={fileLoading} onClick={() => handleDownload()} className="inline-flex items-center gap-2 rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-60 dark:border-dark-600 dark:text-gray-200 dark:hover:bg-dark-700"><Download size={15} />Download</button>}
              {selected && <button type="button" onClick={handleDelete} className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/40"><Trash2 size={15} />Remove</button>}
            </div>

            {currentPreview && <div className="border-t border-gray-200 pt-4 dark:border-dark-700">
              <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-gray-100">Preview: {currentPreview.title}</h3>
              {currentPreview.mimeType.startsWith("image/") && <img src={currentPreview.url} alt={currentPreview.title} className="max-h-[520px] w-full rounded-md bg-gray-100 object-contain dark:bg-dark-900" />}
              {currentPreview.mimeType === "application/pdf" && <iframe title={`Preview ${currentPreview.title}`} src={currentPreview.url} className="h-[520px] w-full rounded-md border border-gray-200 dark:border-dark-700" />}
              {currentPreview.mimeType.startsWith("audio/") && <audio controls preload="metadata" src={currentPreview.url} className="w-full" />}
              {currentPreview.mimeType.startsWith("video/") && <video controls preload="metadata" src={currentPreview.url} className="max-h-[520px] w-full rounded-md bg-black" />}
            </div>}
          </form>
        </section>
      </div>
    </div>
  );
}
