import { useEffect, useMemo, useState } from "react";
import { Camera, Download, LoaderCircle, Printer, RotateCw, ShieldCheck } from "lucide-react";
import { api, idCardAPI } from "../../api/client";
import { useAuthStore } from "../../context/authStore";
import { formatDate } from "../../utils/format";

const escapeXml = (value = "") => String(value)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#039;");

const compactText = (value = "", maxLength = 30) => {
  const text = String(value || "").trim();
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
};

const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Error("Image could not be read"));
  reader.readAsDataURL(blob);
});

const decodeImage = async (source) => {
  const image = new Image();
  image.src = source;
  if (image.decode) await image.decode();
  else await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = () => reject(new Error("Image could not be decoded"));
  });
  return source;
};

const loadCardImage = async (source) => {
  if (!source) return "";
  if (source.startsWith("data:")) return decodeImage(source);

  let blob;
  if (source.startsWith("/members/")) {
    const response = await api.get(source, {
      responseType: "blob",
      headers: { Accept: "image/*" }
    });
    blob = response.data;
  } else {
    const response = await fetch(new URL(source, window.location.origin), { cache: "no-store" });
    if (!response.ok) throw new Error("Image could not be loaded");
    blob = await response.blob();
  }

  if (!blob.type.startsWith("image/")) throw new Error("The server did not return an image");
  return decodeImage(await blobToDataUrl(blob));
};

const buildCardSvg = (card, photoDataUrl, logoDataUrl) => {
  const member = card.member || {};
  const membershipId = member.membershipId || member.choirId || "Pending";
  const isActive = Boolean(member.isActive);
  const officialPost = member.choirPost || member.role || "Choir Member";
  const title = ["admin", "super-admin"].includes(member.accountRole)
    ? "OFFICIAL ADMIN ID"
    : "OFFICIAL CHOIR ID";
  const statusFill = isActive ? "#dcfce7" : "#fee2e2";
  const statusColor = isActive ? "#166534" : "#991b1b";
  const photo = photoDataUrl
    ? `<image href="${escapeXml(photoDataUrl)}" x="36" y="203" width="206" height="270" preserveAspectRatio="xMidYMid slice" clip-path="url(#photoClip)"/>`
    : `<text x="139" y="335" text-anchor="middle" fill="#64748b" font-family="Arial,sans-serif" font-size="17">No photo on file</text>`;
  const logo = logoDataUrl
    ? `<image href="${escapeXml(logoDataUrl)}" x="28" y="25" width="74" height="74" preserveAspectRatio="xMidYMid meet"/>`
    : `<circle cx="65" cy="62" r="34" fill="#ffffff"/><text x="65" y="72" text-anchor="middle" fill="#123848" font-family="Arial,sans-serif" font-size="24" font-weight="700">VL</text>`;
  const phoneLine = member.phone
    ? `<text x="278" y="620" fill="#334155" font-family="Arial,sans-serif" font-size="17">Phone: ${escapeXml(compactText(member.phone, 24))}</text>`
    : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="540" height="860" viewBox="0 0 540 860" role="img" aria-label="${escapeXml(member.fullName || "Choir member")} membership ID card">
  <defs>
    <linearGradient id="brand" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#123848"/><stop offset="1" stop-color="#1d4f64"/></linearGradient>
    <clipPath id="photoClip"><rect x="43" y="210" width="192" height="256" rx="12"/></clipPath>
  </defs>
  <rect x="1" y="1" width="538" height="858" rx="24" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/>
  <path d="M24 1h492a24 24 0 0 1 24 24v132H0V25A24 24 0 0 1 24 1Z" fill="url(#brand)"/>
  <rect x="0" y="151" width="540" height="8" fill="#d5ad58"/>
  ${logo}
  <text x="116" y="48" fill="#ffffff" font-family="Arial,sans-serif" font-size="19" font-weight="700">${escapeXml(compactText(card.choirName, 27))}</text>
  <text x="116" y="77" fill="#dbeafe" font-family="Arial,sans-serif" font-size="13">${escapeXml(compactText(card.churchName, 36))}</text>
  <text x="116" y="112" fill="#f8fafc" font-family="Arial,sans-serif" font-size="14" font-weight="700">${escapeXml(title)}</text>
  <rect x="374" y="34" width="132" height="36" rx="18" fill="${statusFill}"/>
  <text x="440" y="57" text-anchor="middle" fill="${statusColor}" font-family="Arial,sans-serif" font-size="13" font-weight="700">${isActive ? "ACTIVE" : "INACTIVE"}</text>

  <rect x="34" y="201" width="210" height="274" rx="16" fill="#0f172a"/>
  <rect x="43" y="210" width="192" height="256" rx="12" fill="#e2e8f0"/>
  ${photo}
  <rect x="38" y="205" width="202" height="266" rx="14" fill="none" stroke="#d5ad58" stroke-width="4"/>
  <rect x="326" y="202" width="178" height="178" rx="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
  <image href="${escapeXml(card.qrCodeDataUrl)}" x="338" y="214" width="154" height="154" preserveAspectRatio="xMidYMid meet"/>
  <text x="415" y="403" text-anchor="middle" fill="#475569" font-family="Arial,sans-serif" font-size="12" font-weight="700">SCAN TO VERIFY</text>

  <text x="36" y="516" fill="#64748b" font-family="Arial,sans-serif" font-size="12" font-weight="700">FULL NAME</text>
  <text x="36" y="548" fill="#0f172a" font-family="Arial,sans-serif" font-size="25" font-weight="700">${escapeXml(compactText(member.fullName || "Member", 30))}</text>
  <rect x="36" y="568" width="468" height="47" rx="9" fill="#e6f0f2"/>
  <text x="53" y="588" fill="#54707d" font-family="Arial,sans-serif" font-size="10" font-weight="700">MEMBERSHIP ID</text>
  <text x="53" y="606" fill="#123848" font-family="Arial,sans-serif" font-size="16" font-weight="700">${escapeXml(compactText(membershipId, 34))}</text>
  <text x="36" y="648" fill="#334155" font-family="Arial,sans-serif" font-size="16">Post: ${escapeXml(compactText(officialPost, 30))}</text>
  <text x="36" y="677" fill="#334155" font-family="Arial,sans-serif" font-size="16">Voice part: ${escapeXml(compactText(member.voicePart || "Not set", 25))}</text>
  ${phoneLine}
  <text x="36" y="706" fill="#334155" font-family="Arial,sans-serif" font-size="15">Email: ${escapeXml(compactText(member.email || "Not provided", 49))}</text>

  <line x1="36" y1="742" x2="504" y2="742" stroke="#cbd5e1" stroke-width="1.5"/>
  <text x="36" y="772" fill="#64748b" font-family="Arial,sans-serif" font-size="11" font-weight="700">REGISTERED</text>
  <text x="36" y="793" fill="#0f172a" font-family="Arial,sans-serif" font-size="13">${escapeXml(formatDate(member.registrationDate || member.dateJoined))}</text>
  <text x="270" y="772" fill="#64748b" font-family="Arial,sans-serif" font-size="11" font-weight="700">VALID UNTIL</text>
  <text x="270" y="793" fill="#0f172a" font-family="Arial,sans-serif" font-size="13">${escapeXml(formatDate(card.expiresAt))}</text>
  <text x="504" y="834" text-anchor="end" fill="#123848" font-family="Arial,sans-serif" font-size="12" font-weight="700">${escapeXml(compactText(card.signatureLabel || "Choir Secretary", 26))}</text>
</svg>`;
};

const svgToPng = async (svg) => {
  await document.fonts?.ready;
  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const objectUrl = URL.createObjectURL(svgBlob);
  try {
    const image = new Image();
    image.src = objectUrl;
    if (image.decode) await image.decode();
    else await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error("ID card artwork could not be rendered"));
    });

    const canvas = document.createElement("canvas");
    canvas.width = 1620;
    canvas.height = 2580;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image export is not supported by this browser");
    context.fillStyle = "#f8fafc";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("PNG could not be generated")), "image/png");
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};

export default function MemberIDCard() {
  const token = useAuthStore((state) => state.token);
  const [card, setCard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cardError, setCardError] = useState("");
  const [photoState, setPhotoState] = useState("loading");
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [logoDataUrl, setLogoDataUrl] = useState("");
  const [logoState, setLogoState] = useState("loading");
  const [logoError, setLogoError] = useState("");
  const [exporting, setExporting] = useState("");
  const [exportError, setExportError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [loadCount, setLoadCount] = useState(0);
  const [logoRetryCount, setLogoRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setCardError("");
    idCardAPI.getMyCard().then((response) => {
      if (active) setCard(response.data?.data || null);
    }).catch((error) => {
      if (active) setCardError(error.response?.data?.message || "Unable to load your ID card.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [token, loadCount]);

  const member = card?.member || {};
  const photoPath = member.photoUrl || "";

  useEffect(() => {
    let active = true;
    setPhotoDataUrl("");
    setPhotoError("");
    if (!photoPath) {
      setPhotoState("none");
      return () => { active = false; };
    }

    setPhotoState("loading");
    loadCardImage(photoPath).then((dataUrl) => {
      if (active) {
        setPhotoDataUrl(dataUrl);
        setPhotoState("loaded");
      }
    }).catch(() => {
      if (active) {
        setPhotoState("error");
        setPhotoError("Your saved photo could not be loaded. Retry before printing or downloading.");
      }
    });
    return () => { active = false; };
  }, [photoPath, token, retryCount]);

  useEffect(() => {
    let active = true;
    setLogoDataUrl("");
    setLogoError("");
    if (!card?.logoUrl) {
      setLogoState("error");
      setLogoError("The choir logo is unavailable. Retry before exporting this card.");
      return () => { active = false; };
    }
    setLogoState("loading");
    loadCardImage(card.logoUrl).then((dataUrl) => {
      if (active) {
        setLogoDataUrl(dataUrl);
        setLogoState("loaded");
      }
    }).catch(() => {
      if (active) {
        setLogoDataUrl("");
        setLogoState("error");
        setLogoError("The choir logo could not be loaded. Retry before exporting this card.");
      }
    });
    return () => { active = false; };
  }, [card?.logoUrl, logoRetryCount]);

  const svg = useMemo(() => card ? buildCardSvg(card, photoDataUrl, logoDataUrl) : "", [card, photoDataUrl, logoDataUrl]);
  const cardImage = svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : "";
  const photoReady = !photoPath || photoState === "loaded";
  const assetsReady = photoReady && logoState === "loaded";

  const downloadImage = async () => {
    setExporting("png");
    setExportError("");
    try {
      const blob = await svgToPng(svg);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${member.membershipId || member.choirId || "member"}-id-card.png`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setExportError(error.message || "PNG export failed. Please retry.");
    } finally {
      setExporting("");
    }
  };

  const printCard = async () => {
    const printWindow = window.open("", "_blank", "width=700,height=900");
    if (!printWindow) {
      setExportError("The print window was blocked. Allow pop-ups for this site and retry.");
      return;
    }

    setExporting("print");
    setExportError("");
    try {
      await document.fonts?.ready;
      printWindow.document.open();
      printWindow.document.write(`<!doctype html><html><head><title>${escapeXml(member.fullName || "Member")} ID Card</title><style>
        @page { size: 54mm 86mm; margin: 0; }
        * { box-sizing: border-box; }
        html,body { margin: 0; width: 54mm; height: 86mm; background: #fff; }
        .card { width: 54mm; height: 86mm; }
        svg { display: block; width: 54mm; height: 86mm; }
        @media screen { html,body { width: 100%; height: 100%; background: #e2e8f0; } body { display: grid; place-items: center; } .card { width: 270px; height: 430px; box-shadow: 0 12px 36px #0f172a33; } svg { width: 100%; height: 100%; } }
      </style></head><body><div class="card">${svg}</div><script>
        window.addEventListener("load", async () => {
          const sources = [...document.querySelectorAll("svg image")].map((node) => node.getAttribute("href")).filter(Boolean);
          await Promise.all(sources.map((src) => new Promise((resolve) => { const img = new Image(); img.onload = img.onerror = resolve; img.src = src; })));
          await document.fonts.ready;
          window.print();
        });
      </script></body></html>`);
      printWindow.document.close();
    } catch (error) {
      printWindow.close();
      setExportError(error.message || "Print preparation failed. Please retry.");
    } finally {
      setExporting("");
    }
  };

  if (loading) {
    return <div className="mx-auto max-w-4xl animate-pulse py-12 text-center text-gray-600 dark:text-gray-300" role="status">Loading your ID card...</div>;
  }

  if (cardError || !card) {
    return (
      <section className="mx-auto max-w-3xl" aria-live="polite">
        <h1 className="mb-5 text-2xl font-semibold text-gray-900 dark:text-white">My ID Card</h1>
        <div className="border-l-4 border-amber-500 bg-amber-50 p-5 text-amber-950 dark:bg-amber-950 dark:text-amber-100">
          <p className="font-semibold">ID card unavailable</p>
          <p className="mt-1">{cardError || "Your ID card could not be loaded."}</p>
          <button type="button" onClick={() => setLoadCount((count) => count + 1)} className="mt-4 inline-flex items-center gap-2 rounded-md bg-white px-3 py-2 text-sm font-semibold text-gray-900 ring-1 ring-gray-300 dark:bg-dark-800 dark:text-white dark:ring-dark-600">
            <RotateCw size={16} /> Retry
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">My ID Card</h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">Portrait membership card · 54 × 86 mm</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={downloadImage} disabled={Boolean(exporting) || !assetsReady} className="inline-flex items-center gap-2 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-800 disabled:cursor-not-allowed disabled:opacity-50 dark:border-dark-600 dark:bg-dark-800 dark:text-white" title={!assetsReady ? "Wait for the photo and logo to load or retry them" : "Download a high-resolution PNG"}>
            {exporting === "png" ? <LoaderCircle className="animate-spin" size={17} /> : <Download size={17} />}
            PNG
          </button>
          <button type="button" onClick={printCard} disabled={Boolean(exporting) || !assetsReady} className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50" title={!assetsReady ? "Wait for the photo and logo to load or retry them" : "Print the card or save it as PDF"}>
            {exporting === "print" ? <LoaderCircle className="animate-spin" size={17} /> : <Printer size={17} />}
            Print / PDF
          </button>
        </div>
      </div>

      {(photoError || logoError || exportError) && (
        <div className="mb-5 flex flex-col gap-3 border-l-4 border-red-500 bg-red-50 p-4 text-sm text-red-900 dark:bg-red-950 dark:text-red-100" role="alert">
          <p>{photoError || logoError || exportError}</p>
          {photoError && <button type="button" onClick={() => setRetryCount((count) => count + 1)} className="inline-flex w-fit items-center gap-2 rounded-md bg-white px-3 py-2 font-semibold text-gray-900 ring-1 ring-gray-300 dark:bg-dark-800 dark:text-white dark:ring-dark-600"><RotateCw size={16} /> Retry photo</button>}
          {logoError && <button type="button" onClick={() => setLogoRetryCount((count) => count + 1)} className="inline-flex w-fit items-center gap-2 rounded-md bg-white px-3 py-2 font-semibold text-gray-900 ring-1 ring-gray-300 dark:bg-dark-800 dark:text-white dark:ring-dark-600"><RotateCw size={16} /> Retry logo</button>}
        </div>
      )}

      <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start">
        <section className="flex justify-center rounded-md border border-gray-200 bg-gray-100 p-4 sm:p-7 dark:border-dark-700 dark:bg-dark-900" aria-label="Digital membership ID card">
          <div className="aspect-[54/86] w-full max-w-[320px] overflow-hidden rounded-[14px] shadow-xl ring-1 ring-black/10">
            {photoState === "loading" ? (
              <div className="flex h-full items-center justify-center bg-white text-sm text-gray-600" role="status"><LoaderCircle className="mr-2 animate-spin" size={18} /> Loading saved photo</div>
            ) : <img src={cardImage} alt={`${member.fullName || "Member"} Voice of Light membership card`} className="block h-full w-full" />}
          </div>
        </section>

        <aside className="space-y-5">
          <section className="border-t-2 border-blue-700 pt-4">
            <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-gray-900 dark:text-white"><ShieldCheck size={19} className="text-blue-700 dark:text-blue-300" /> Verification</h2>
            <dl className="space-y-3 text-sm">
              <div><dt className="text-gray-500 dark:text-gray-400">Membership ID</dt><dd className="font-semibold text-gray-900 dark:text-white">{member.membershipId || member.choirId}</dd></div>
              <div><dt className="text-gray-500 dark:text-gray-400">Official post</dt><dd className="font-semibold text-gray-900 dark:text-white">{member.choirPost || member.role || "Choir Member"}</dd></div>
              <div><dt className="text-gray-500 dark:text-gray-400">Status</dt><dd className={member.isActive ? "font-semibold text-green-700 dark:text-green-300" : "font-semibold text-red-700 dark:text-red-300"}>{member.isActive ? "Active" : "Inactive"}</dd></div>
              <div><dt className="text-gray-500 dark:text-gray-400">Registered</dt><dd className="text-gray-900 dark:text-white">{formatDate(member.registrationDate || member.dateJoined)}</dd></div>
              <div><dt className="text-gray-500 dark:text-gray-400">Verification</dt><dd className="break-all text-xs text-gray-700 dark:text-gray-300">{card.verificationUrl}</dd></div>
            </dl>
          </section>

          <section className="border-t border-gray-200 pt-4 dark:border-dark-700" aria-live="polite">
            <h2 className="mb-2 text-sm font-semibold text-gray-900 dark:text-white">Profile photo</h2>
            {!photoPath ? (
              <p className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300"><Camera size={17} /> No registration photo is on file. The card will print with a clear no-photo panel.</p>
            ) : photoState === "loaded" ? (
              <p className="text-sm text-green-700 dark:text-green-300">Saved photo loaded and ready for export.</p>
            ) : photoState === "loading" ? (
              <p className="text-sm text-gray-600 dark:text-gray-300">Loading your private saved photo…</p>
            ) : (
              <p className="text-sm text-red-700 dark:text-red-300">The saved photo did not load. Retry it before exporting this card.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
