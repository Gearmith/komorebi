import { keepLastWordsTogether, splitChapterName } from "@/core/chapters/name";

/** Name of a chapter. The part that may tell the story is blurred when asked. */
export function ChapterTitle({ name, hidden = false }: { name: string; hidden?: boolean }) {
  const { label, title } = splitChapterName(name);
  if (!title) return label;
  return (
    <>
      {label} —{" "}
      <span className="spoiler" data-hidden={hidden ? "" : undefined} aria-hidden={hidden || undefined}>
        {keepLastWordsTogether(title)}
      </span>
    </>
  );
}
