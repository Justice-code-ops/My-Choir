import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { CheckCircle2, RotateCw, XCircle } from "lucide-react";
import { idCardAPI } from "../../api/client";
import { formatDate } from "../../utils/format";

export default function VerifyIDCard() {
  const { reference } = useParams();
  const [card, setCard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setCard(null);
    if (!reference) {
      setError("No verification reference was provided.");
      setLoading(false);
      return () => { active = false; };
    }

    idCardAPI.verifyCard(reference).then((response) => {
      if (active) setCard(response.data?.data || null);
    }).catch((err) => {
      if (active) setError(err.response?.data?.message || "ID verification could not be completed.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [reference, retry]);

  if (loading) {
    return <div className="mx-auto max-w-xl px-4 py-16 text-center text-gray-600 dark:text-gray-300" role="status">Checking membership status…</div>;
  }

  const valid = Boolean(card?.isValid);

  return (
    <section className="mx-auto max-w-xl px-4 py-14 sm:px-6" aria-live="polite">
      <h1 className="mb-7 text-2xl font-semibold text-gray-900 dark:text-white">Membership Verification</h1>
      <div className={`border-l-4 p-6 ${valid ? "border-green-600 bg-green-50 dark:bg-green-950" : "border-red-600 bg-red-50 dark:bg-red-950"}`}>
        <div className="flex items-start gap-4">
          {valid
            ? <CheckCircle2 className="mt-0.5 shrink-0 text-green-700 dark:text-green-300" size={30} />
            : <XCircle className="mt-0.5 shrink-0 text-red-700 dark:text-red-300" size={30} />}
          <div className="min-w-0">
            <h2 className={`text-lg font-semibold ${valid ? "text-green-900 dark:text-green-100" : "text-red-900 dark:text-red-100"}`}>
              {valid ? "Active membership" : card?.status === "revoked" ? "ID card revoked" : card ? "Membership inactive" : "Verification failed"}
            </h2>
            <p className={`mt-1 text-sm ${valid ? "text-green-800 dark:text-green-200" : "text-red-800 dark:text-red-200"}`}>
              {error || (valid ? "This reference confirms a current Voice of Light Chorale membership." : card?.status === "revoked" ? "This card has been revoked and is no longer valid." : "This reference does not confirm an active membership.")}
            </p>
          </div>
        </div>

        {card && (
          <dl className="mt-6 grid grid-cols-1 gap-x-6 gap-y-4 border-t border-black/10 pt-5 text-sm sm:grid-cols-2">
            <div><dt className="text-gray-600 dark:text-gray-300">Member</dt><dd className="mt-1 font-semibold text-gray-950 dark:text-white">{card.name}</dd></div>
            <div><dt className="text-gray-600 dark:text-gray-300">Membership ID</dt><dd className="mt-1 font-semibold text-gray-950 dark:text-white">{card.choirId}</dd></div>
            <div><dt className="text-gray-600 dark:text-gray-300">Card status</dt><dd className="mt-1 font-semibold capitalize text-gray-950 dark:text-white">{card.status}</dd></div>
            <div><dt className="text-gray-600 dark:text-gray-300">Valid until</dt><dd className="mt-1 font-semibold text-gray-950 dark:text-white">{formatDate(card.validUntil)}</dd></div>
          </dl>
        )}

        {error && <button type="button" onClick={() => setRetry((count) => count + 1)} className="mt-5 inline-flex items-center gap-2 rounded-md bg-white px-3 py-2 text-sm font-semibold text-gray-900 ring-1 ring-gray-300 dark:bg-dark-800 dark:text-white dark:ring-dark-600"><RotateCw size={16} /> Retry verification</button>}
      </div>
      <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">Verification shows only basic validity details. Contact the choir directly if anything needs clarification.</p>
    </section>
  );
}
