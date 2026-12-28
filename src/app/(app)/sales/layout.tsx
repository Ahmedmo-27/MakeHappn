import { connection } from "next/server";
import { BrandMark } from "@/components/brand/brand-mark";
import { ModuleTabs } from "@/components/module-tabs";
import { SalesTitle } from "@/components/sales-title";

export default async function SalesLayout({ children }: { children: React.ReactNode }) {
  await connection();
  const tabs = [
    { href: "/sales/inquiries", label: "Inquiries", exact: true },
    { href: "/sales/inquiries/new", label: "New Inquiry" },
  ];

  return (
    <div className="page page-wide">
      <header className="page-header">
        <div>
          <p className="kicker">Studio CRM</p>
          <SalesTitle />
        </div>
        <BrandMark name="seal" className="header-oval" />
      </header>
      <ModuleTabs tabs={tabs} ariaLabel="Sales sections" style={{ marginBottom: "1.5rem" }} />
      {children}
    </div>
  );
}
