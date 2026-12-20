import Link from "next/link";

type WordmarkProps = {
  className?: string;
  href?: string;
};

/** The makehappn logo, drawn from the brand PNG as a mask so it takes the current text color. */
export function Wordmark({ className, href }: WordmarkProps) {
  const classNames = ["wordmark", className].filter(Boolean).join(" ");
  const mark = <span className="wordmark-logo" role="img" aria-label="makehappn" />;
  if (href) {
    return (
      <Link href={href} className={classNames} aria-label="makehappn">
        {mark}
      </Link>
    );
  }
  return <span className={classNames}>{mark}</span>;
}
