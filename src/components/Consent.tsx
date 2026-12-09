"use client";

export default function Consent({ onAnswer }: { onAnswer: (yes: boolean) => void }) {
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">Before we save anything</h2>
      <p lang="ar" dir="rtl" className="text-neutral-600">قبل حفظ أي بيانات</p>
      <ul className="list-disc space-y-2 pl-5 text-sm">
        <li>Your trip log (species and how many you kept today) is saved <b>only on this phone</b>.</li>
        <li>To count how many fish the app helps release, each check sends <b>only</b> the species and the verdict, plus your yes/no if you answer &quot;Would you have kept this fish?&quot;. No name, no phone number, no location, no photo.</li>
        <li>Photos are never uploaded. They stay on your phone.</li>
        <li>You can clear everything from the Trip page at any time.</li>
      </ul>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => onAnswer(true)} className="rounded-xl bg-sky-800 py-3 font-semibold text-white">I agree</button>
        <button onClick={() => onAnswer(false)} className="rounded-xl border py-3 font-semibold">No thanks</button>
      </div>
    </div>
  );
}
