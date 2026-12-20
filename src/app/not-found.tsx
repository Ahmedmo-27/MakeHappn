import Link from "next/link";
import { BrandMark } from "@/components/brand/brand-mark";

export default function NotFound() {
  return (
    <main className="page">
      <BrandMark name="spark" className="missing-mark" />
      <p className="kicker">Missing</p>
      <h1>That page is not part of the experience.</h1>
      <Link className="btn btn-primary" href="/dashboard">Back to the dashboard</Link>
    </main>
  );
}
