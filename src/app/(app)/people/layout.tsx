import { BrandMark } from "@/components/brand/brand-mark";
import { ModuleTabs } from "@/components/module-tabs";

const tabs = [
  { href: "/people", label: "Directory", exact: true },
  { href: "/people/leave", label: "Leave" },
  { href: "/people/reviews", label: "Reviews" },
];

export default function PeopleLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="page">
      <header className="page-header">
        <div>
          <BrandMark name="seal" className="people-tape" />
          <h1 className="title-compact">People</h1>
        </div>
      </header>
      <ModuleTabs tabs={tabs} ariaLabel="People sections" style={{ marginBottom: "1.5rem" }} />
      {children}
    </div>
  );
}
