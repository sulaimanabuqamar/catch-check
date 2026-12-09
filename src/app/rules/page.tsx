import { SPECIES, PROHIBITED_OTHER } from "@/data/species";
import { SOURCES, RULES_LAST_CHECKED } from "@/data/sources";

export const metadata = { title: "Rules and sources — Catch Check" };

export default function RulesPage() {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold">Rules table</h2>
        <p lang="ar" dir="rtl" className="text-neutral-600">جدول القوانين</p>
        <p className="mt-1 text-sm text-neutral-600">
          Abu Dhabi recreational fishing. Last checked {RULES_LAST_CHECKED}. A dash means we found no rule in the sources below —
          not that no rule exists.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-neutral-100">
            <tr>
              <th className="p-2">Fish</th>
              <th className="p-2">Min cm</th>
              <th className="p-2">Per day (person / boat)</th>
              <th className="p-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {SPECIES.map((s) => (
              <tr key={s.id} className="align-top">
                <td className="p-2">
                  <b>{s.local}</b> <span lang="ar">{s.ar}</span>
                  <br />
                  {s.en ?? <i className="text-neutral-500">English name not confirmed</i>}
                  {s.latin && <i className="text-neutral-500"> · {s.latin}</i>}
                  {(s.nameMatch === "order" || s.nameMatch === "none") && (
                    <span className="mt-1 block text-amber-800">Unverified — check EAD (name match)</span>
                  )}
                </td>
                <td className="p-2">{s.minCm ?? "—"}</td>
                <td className="p-2">{s.perPerson ? `${s.perPerson} / ${s.perBoat}` : "—"}</td>
                <td className="p-2">
                  {s.protected?.some((p) => !p.from) ? (
                    <span className="font-semibold text-red-700">Protected</span>
                  ) : s.exceptions?.length ? (
                    <span>Allowed to 31 Dec 2026, then banned</span>
                  ) : (
                    "Open"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section>
        <h3 className="font-semibold">Never keep (EAD 2023)</h3>
        <p className="text-sm">Painted sweetlips (Farsh), {PROHIBITED_OTHER.join(", ")}.</p>
      </section>

      <section>
        <h3 className="font-semibold">Seasons</h3>
        <p className="text-sm">
          No closed season is shown: Ministerial Decision No. 74 of 2026 (in force from April 2026) cancelled the earlier
          breeding-season rule. Public reports did not name the species it covered.
        </p>
      </section>

      <section>
        <h3 className="font-semibold">Protected waters — coming</h3>
        <p className="text-sm">
          EAD&apos;s 2023 factsheet says recreational fishing is not allowed in natural protected areas. We have not yet found
          official boundaries or EAD&apos;s current rules for the Marawah Marine Biosphere Reserve and other Al Dhafra protected
          areas, so the app shows no zone warnings yet.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-semibold">Sources</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {Object.values(SOURCES).map((s) => (
            <li key={s.id}>
              <a className="underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a> — {s.publisher}, {s.published}. Checked {s.opened}.
            </li>
          ))}
        </ul>
        <p className="text-xs text-neutral-500">
          Latin names are standard references for orientation, not part of the legal text. Catch Check is guidance, not legal
          advice.
        </p>
      </section>
    </div>
  );
}
