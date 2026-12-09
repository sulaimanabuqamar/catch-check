import { SOURCES } from "@/data/sources";

export default function SourceLine({ id }: { id: string }) {
  const s = SOURCES[id];
  if (!s) return <span className="text-red-700">Source missing — rule not verified, check EAD.</span>;
  return (
    <span className="text-xs text-neutral-600">
      Source:{" "}
      <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline">
        {s.title}
      </a>{" "}
      — {s.publisher}, {s.published}. Last checked {s.opened}.
    </span>
  );
}
