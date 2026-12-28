"use client";

import { usePathname } from "next/navigation";

/** The sales header follows the page: an opened inquiry reads "Inquiry details", everything else keeps the section name. */
export function SalesTitle() {
  const pathname = usePathname();
  const isInquiryDetail = /^\/sales\/inquiries\/(?!new(?:\/|$))[^/]+/.test(pathname);
  return <h1>{isInquiryDetail ? "Inquiry details" : "New Inquiry"}</h1>;
}
