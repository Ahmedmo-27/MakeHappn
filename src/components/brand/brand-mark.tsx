const MARKS = {
  grid: "/brand/favicons/favicon-01.png",
  seal: "/brand/favicons/favicon-02.png",
  spark: "/brand/favicons/favicon-03.png",
} as const;

export type BrandMarkName = keyof typeof MARKS;

export function BrandMark({ name, className }: { name: BrandMarkName; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={MARKS[name]}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={["brand-mark", `brand-mark-${name}`, className].filter(Boolean).join(" ")}
    />
  );
}
