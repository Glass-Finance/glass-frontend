import RecordsTabs from "./RecordsTabs";

// Title and description on their own row; the tabs and the page actions share
// the row beneath it, tabs left and actions right. The actions used to sit
// beside the title, pinned to the top of the page and taller than the text
// next to them.
export default function RecordsHeader({
  identifier,
  description = "A clear view of your community's payments, expenses, and other records.",
  children,
}) {
  return (
    <header className="mb-5">
      <div>
        <h1 className="text-xl font-bold text-black">Records</h1>
        <p className="text-sm text-gray-400 mt-0.5">{description}</p>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <RecordsTabs identifier={identifier} />
        {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
      </div>
    </header>
  );
}
