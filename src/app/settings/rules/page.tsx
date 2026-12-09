"use client";

import Link from "next/link";
import { SPECIES, PROHIBITED_OTHER } from "@/data/species";
import { SOURCES, RULES_LAST_CHECKED } from "@/data/sources";
import credits from "@/data/photo-credits.json";
import { useLang } from "@/components/useLang";
import { fishStatus } from "@/lib/reason";

type Credit = { file: string; page: string; author: string; license: string; licenseUrl: string | null };
const CREDITS = credits as Record<string, Credit>;

const TEXT = {
  en: {
    back: "Settings",
    title: "Rules & Privacy",
    legal: "Catch Check is guidance, not legal advice. Rules can change; EAD's current rules always apply.",
    checked: `Rules last checked ${RULES_LAST_CHECKED}.`,
    rules: "Rules table",
    fish: "Fish",
    min: "Min cm",
    day: "Per day (person / boat)",
    dash: "A dash means no rule was found in the sources below, not that no rule exists.",
    unverified: "Unverified — check EAD: the Arabic–English name match is our reading of two lists, not stated by EAD.",
    never: "Never keep (EAD 2023)",
    seasons: "Seasons",
    seasonsText:
      "No closed season is shown: Ministerial Decision No. 74 of 2026 cancelled the earlier breeding-season rule. Public reports did not name the species it covered. Badah is allowed until 31 Dec 2026 only (Decision No. 75 of 2026).",
    zones: "Protected waters",
    zonesText:
      "EAD's 2023 factsheet bans recreational fishing in natural protected areas. Official boundaries for Marawah and other Al Dhafra reserves were not found, so the app shows no zone warnings yet.",
    sources: "Sources",
    privacy: "Privacy",
    privacyText: [
      "Trips and checks are stored only on this phone.",
      "Each photo is sent once to Anthropic's Claude AI to guess the fish and its length, then discarded. The app never stores photos.",
      "With your consent, the app counts anonymous checks and yes/no answers: species, verdict and day only. No name, number, location or photo.",
      "Demo mode data is never sent or counted.",
    ],
    photos: "Photo credits",
    noPhoto: "No licensed photo found for:",
    latin: "Latin names are standard references, not part of the legal text. Fish on neither EAD list (e.g. Sultan Ibrahim, tuna, dorado) are allowed with no size or daily limit, because EAD's factsheet allows all fish except the 24 with limits and the prohibited list.",
  },
  ar: {
    back: "الإعدادات",
    title: "القوانين والخصوصية",
    legal: "فحص الصيد إرشاد وليس استشارة قانونية. القوانين قد تتغير، وتطبق دائماً قوانين هيئة البيئة الحالية.",
    checked: `آخر مراجعة للقوانين ${RULES_LAST_CHECKED}.`,
    rules: "جدول القوانين",
    fish: "السمكة",
    min: "الحد الأدنى (سم)",
    day: "يومياً (فرد / قارب)",
    dash: "الشرطة تعني أننا لم نجد قاعدة في المصادر أدناه، لا أن القاعدة غير موجودة.",
    unverified: "غير مؤكد — راجع هيئة البيئة: مطابقة الاسم العربي بالإنجليزي من قراءتنا لقائمتين.",
    never: "لا تحتفظ بها أبداً (هيئة البيئة 2023)",
    seasons: "المواسم",
    seasonsText:
      "لا يوجد موسم مغلق حالياً: ألغى القرار الوزاري رقم 74 لسنة 2026 قرار موسم التكاثر السابق. يسمح بصيد البدح حتى 31 ديسمبر 2026 فقط (القرار رقم 75 لسنة 2026).",
    zones: "المياه المحمية",
    zonesText:
      "تمنع هيئة البيئة الصيد الترفيهي في المحميات الطبيعية. لم نجد حدوداً رسمية لمحمية مروح ومحميات الظفرة، لذلك لا يعرض التطبيق تحذيرات المناطق بعد.",
    sources: "المصادر",
    privacy: "الخصوصية",
    privacyText: [
      "تحفظ الرحلات والفحوص على هذا الهاتف فقط.",
      "تُرسل كل صورة مرة واحدة إلى الذكاء الاصطناعي Claude من Anthropic لتخمين نوع السمكة وطولها ثم تُحذف. التطبيق لا يحفظ الصور.",
      "بموافقتك، يعدّ التطبيق الفحوص وإجابات نعم/لا دون أي بيانات شخصية: النوع والنتيجة واليوم فقط.",
      "بيانات وضع العرض لا ترسل ولا تحتسب.",
    ],
    photos: "حقوق الصور",
    noPhoto: "لم نجد صورة مرخصة لـ:",
    latin: "الأسماء اللاتينية مرجعية وليست جزءاً من النص القانوني. الأسماك غير المدرجة في قائمتي هيئة البيئة (مثل سلطان إبراهيم والتونة والدورادو) مسموح صيدها دون حد للحجم أو العدد، لأن نشرة الهيئة تسمح بصيد كل الأسماك عدا 24 نوعاً محدودة الكمية والأنواع المحظورة.",
  },
};

export default function RulesPage() {
  const { lang, name } = useLang();
  const x = TEXT[lang];
  const missing = SPECIES.filter((s) => !CREDITS[s.id]);

  return (
    <article className="space-y-6 leading-relaxed">
      <Link href="/settings" className="text-sea underline">
        {x.back}
      </Link>
      <h1 className="text-2xl font-bold">{x.title}</h1>
      <p className="rounded-2xl bg-sand-soft p-4">{x.legal} {x.checked}</p>

      <section>
        <h2 className="mb-2 text-lg font-bold">{x.privacy}</h2>
        <ul className="list-disc space-y-1 ps-5">
          {x.privacyText.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">{x.rules}</h2>
        <p className="mb-3 text-sm text-ink-soft">{x.dash}</p>
        <div className="overflow-x-auto rounded-2xl bg-white">
          <table className="w-full text-start text-sm">
            <thead className="bg-foam">
              <tr>
                <th className="p-2 text-start">{x.fish}</th>
                <th className="p-2 text-start">{x.min}</th>
                <th className="p-2 text-start">{x.day}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {SPECIES.map((s) => {
                const st = fishStatus(s);
                return (
                  <tr key={s.id} className="align-top">
                    <td className="p-2">
                      <b>{name(s)}</b>
                      {lang === "en" && s.en && <span className="block text-ink-soft">{s.en}</span>}
                      {s.latin && <i className="block text-ink-soft" dir="ltr">{s.latin}</i>}
                      {(s.nameMatch === "order" || s.nameMatch === "none") && (
                        <span className="block text-limit">{x.unverified}</span>
                      )}
                    </td>
                    <td className="p-2">{st === "protected" ? <b className="text-protected">—</b> : (s.minCm ?? "—")}</td>
                    <td className="p-2">{s.perPerson ? `${s.perPerson} / ${s.perBoat}` : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-ink-soft">{x.latin}</p>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">{x.never}</h2>
        <p dir="ltr" className={lang === "ar" ? "text-end" : ""}>
          Painted sweetlips (Farsh), {PROHIBITED_OTHER.join(", ")}.
        </p>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">{x.seasons}</h2>
        <p>{x.seasonsText}</p>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">{x.zones}</h2>
        <p>{x.zonesText}</p>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">{x.sources}</h2>
        <ul className="space-y-3 text-sm" dir="ltr">
          {Object.values(SOURCES).map((s) => (
            <li key={s.id}>
              <a className="text-sea underline" href={s.url} target="_blank" rel="noopener noreferrer">
                {s.title}
              </a>
              <span className="block text-ink-soft">
                {s.publisher}, {s.published}. Checked {s.opened}.
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">{x.photos}</h2>
        <ul className="space-y-2 text-sm" dir="ltr">
          {Object.entries(CREDITS).map(([id, c]) => (
            <li key={id}>
              <b>{id}</b>:{" "}
              <a className="text-sea underline" href={c.page} target="_blank" rel="noopener noreferrer">
                {c.file}
              </a>{" "}
              by {c.author},{" "}
              {c.licenseUrl ? (
                <a className="underline" href={c.licenseUrl} target="_blank" rel="noopener noreferrer">
                  {c.license}
                </a>
              ) : (
                c.license
              )}
              , via Wikimedia Commons.
            </li>
          ))}
        </ul>
        {missing.length > 0 && (
          <p className="mt-2 text-sm text-ink-soft">
            {x.noPhoto} {missing.map((s) => name(s)).join(", ")}
          </p>
        )}
      </section>
    </article>
  );
}
