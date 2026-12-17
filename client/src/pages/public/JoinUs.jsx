import { Link } from "react-router-dom";
import { ArrowRight, Music2, Users, HeartHandshake } from "lucide-react";

const voiceParts = [
  ["Soprano", "The higher vocal line in the choir."],
  ["Alto", "A lower-range vocal line in the choir."],
  ["Tenor", "A higher-range vocal line in the choir."],
  ["Bass", "The lower vocal line in the choir."]
];

export default function JoinUs() {
  return (
    <div>
      <section className="border-b border-gray-200 bg-gray-50 py-16 dark:border-dark-700 dark:bg-dark-900 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="mb-3 text-sm font-semibold uppercase text-blue-700 dark:text-blue-300">A place to belong through music</p>
          <h1 className="max-w-3xl text-4xl font-bold text-gray-950 dark:text-white sm:text-5xl">Many Voices. One Light. One Purpose.</h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-gray-700 dark:text-gray-300">Experience the joy of worship, the power of harmony and the beauty of belonging to a family united through music.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/auth/register" className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800">Start your application <ArrowRight size={17} /></Link>
            <Link to="/contact" className="rounded-md border border-gray-400 px-5 py-3 font-semibold text-gray-800 hover:bg-white dark:border-dark-500 dark:text-white dark:hover:bg-dark-800">Ask about a rehearsal visit</Link>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl grid-cols-1 gap-x-12 gap-y-8 px-4 py-12 sm:px-6 md:grid-cols-3 lg:px-8">
        <div>
          <Users className="mb-3 text-blue-700 dark:text-blue-300" size={24} />
          <h2 className="font-semibold text-gray-900 dark:text-white">A choir family</h2>
          <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-400">Sing, worship, learn, and share in a community brought together through choral music.</p>
        </div>
        <div>
          <Music2 className="mb-3 text-blue-700 dark:text-blue-300" size={24} />
          <h2 className="font-semibold text-gray-900 dark:text-white">Find your part</h2>
          <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-400">The choir works across Soprano, Alto, Tenor, and Bass. If you are unsure, choose “Not sure” in the application.</p>
        </div>
        <div>
          <HeartHandshake className="mb-3 text-blue-700 dark:text-blue-300" size={24} />
          <h2 className="font-semibold text-gray-900 dark:text-white">Beginners are welcome</h2>
          <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-400">You do not need to know your voice part before reaching out. Share your interest and the choir team can guide you.</p>
        </div>
      </section>

      <section className="border-y border-gray-200 bg-white py-12 dark:border-dark-700 dark:bg-dark-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Discover your voice</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-600 dark:text-gray-400">Voice parts describe the musical range a singer contributes. A director can help you explore which part feels comfortable.</p>
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {voiceParts.map(([name, description]) => <div key={name} className="border-l-2 border-blue-700 pl-4 dark:border-blue-400"><h3 className="font-semibold text-gray-900 dark:text-white">{name}</h3><p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{description}</p></div>)}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Questions before applying?</h2>
        <dl className="mt-6 divide-y divide-gray-200 dark:divide-dark-700">
          <div className="py-4"><dt className="font-semibold text-gray-900 dark:text-white">Do I need previous choir experience?</dt><dd className="mt-2 text-sm text-gray-600 dark:text-gray-400">No. Beginners are welcome. Tell us about any experience you have, even if it is informal.</dd></div>
          <div className="py-4"><dt className="font-semibold text-gray-900 dark:text-white">What happens after I apply?</dt><dd className="mt-2 text-sm text-gray-600 dark:text-gray-400">A leader reviews your registration. Portal access is only enabled after approval.</dd></div>
          <div className="py-4"><dt className="font-semibold text-gray-900 dark:text-white">Where and when does the choir rehearse?</dt><dd className="mt-2 text-sm text-gray-600 dark:text-gray-400">Rehearsal details are confirmed by the choir. <Link to="/contact" className="font-medium text-blue-700 underline dark:text-blue-300">Contact us</Link> to arrange a visit and confirm current details.</dd></div>
        </dl>
        <div className="mt-8"><Link to="/auth/register" className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800">Apply to join <ArrowRight size={17} /></Link></div>
      </section>
    </div>
  );
}
