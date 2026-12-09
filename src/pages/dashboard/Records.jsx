import { Plus, Upload, Download } from "lucide-react";
import { useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useRecordBookAccess } from "../../hooks/useRecordBookAccess";
import { useCommunityRecords, useRecordMutation } from "../../hooks/useCommunityRecords";
import { useExportJob } from "../../hooks/useExportJob";
import { exportCommunityRecords } from "../../api/exports";
import { useDebounce } from "../../hooks/useDebounce";
import { Button } from "../../components/ui/Button";
import LoadingState from "../../components/common/LoadingState";
import ConfirmDialog from "../../components/dashboard/ConfirmDialog";
import RecordsHeader from "./records/RecordsHeader";
import RecordFilters from "./records/RecordFilters";
import RecordsTable from "./records/RecordsTable";
import RecordDeleteSummary from "./records/RecordDeleteSummary";
import RecordDetailPanel from "./records/RecordDetailPanel";
import RecordFormModal from "./records/RecordFormModal";
import AiUsageNotice from "./records/AiUsageNotice";
import { ErrorNotice, QueryState, Pager } from "./records/RecordBookUI";

// Same header-button treatment as Members and Notifications.
const HEADER_BUTTON_CLASS = "!h-9 !px-3 !text-xs";

export default function Records() {
  usePageTitle("Records");
  const access = useRecordBookAccess();
  return (
    <div className="px-4 md:px-6 py-6 h-full overflow-y-auto">
      {(access.loading || access.error || !access.read) && (
        <RecordsHeader identifier={access.identifier} />
      )}
      {access.loading ? (
        <LoadingState className="py-12" />
      ) : access.error ? (
        <ErrorNotice error={access.error} />
      ) : !access.read ? (
        <ErrorNotice message="You don't have permission to view this community's records." />
      ) : (
        <RecordsContent key={access.id} access={access} />
      )}
    </div>
  );
}
function RecordsContent({ access }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState(null);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [search, setSearch] = useState("");
  const debounceSearch = useDebounce((value) => {
    setSearch(value);
    setPage(1);
  }, 300);
  const params = Object.fromEntries(
    Object.entries({
      ...filters,
      search,
      importJobId: searchParams.get("importJobId"),
      pageNumber: page,
      pageSize: 20,
    }).filter(([, value]) => value !== "" && value != null),
  );
  // The export takes the SAME filters as the list — the backend uses the list
  // filters and sort, and "page number and size do not limit the export" — so
  // it exports every matching record, not the twenty on screen. Built from
  // one shared object rather than a second copy of the filter list, so the
  // export cannot drift from what the user is looking at.
  const exportParams = Object.fromEntries(
    Object.entries({
      ...filters,
      search,
      importJobId: searchParams.get("importJobId"),
    }).filter(([, value]) => value !== "" && value != null),
  );
  const { run: runExport, isExporting } = useExportJob();
  function exportCsv() {
    runExport(() => exportCommunityRecords(access.id, exportParams, "CSV"));
  }
  const query = useCommunityRecords(access.id, params);
  const create = useRecordMutation(access.id, "create");
  const update = useRecordMutation(access.id, "update");
  const remove = useRecordMutation(access.id, "delete");
  return (
    <div>
      <RecordsHeader identifier={access.identifier}>
        {access.export && (
          <Button
            variant="outline"
            size="sm-tight"
            fullWidth={false}
            onClick={exportCsv}
            disabled={isExporting}
            title="Export every record matching the current filters"
            className={HEADER_BUTTON_CLASS}
          >
            <Download size={13} />
            {isExporting ? "Exporting…" : "Export CSV"}
          </Button>
        )}
        {access.create && (
          <Button
            variant="primary"
            size="sm-tight"
            fullWidth={false}
            onClick={() => setEditing("new")}
            className={HEADER_BUTTON_CLASS}
          >
            <Plus size={13} />
            Add record
          </Button>
        )}
        {access.import && (
          <Button
            variant={access.create ? "outline" : "primary"}
            size="sm-tight"
            fullWidth={false}
            className={HEADER_BUTTON_CLASS}
            onClick={() =>
              navigate(
                `/dashboard/records/imports?community=${encodeURIComponent(access.identifier)}&upload=1`,
              )
            }
          >
            <Upload size={13} />
            Import spreadsheet
          </Button>
        )}
      </RecordsHeader>

      {/* Everything below the header shares one vertical rhythm, so the
          notice, the import line and the table section no longer touch. */}
      <div className="space-y-5">
        {/* The community's import allowance, so an admin can see what is left
            before starting a spreadsheet import. The Imports screen carries the
            same notice; this one puts it next to the Import button. */}
        <AiUsageNotice communityId={access.id} allowed={access.usage} />
        {searchParams.get("importJobId") && (
          <p className="text-sm text-ink-muted">Showing records saved from this import.</p>
        )}
        <section className="space-y-4">
          <RecordFilters
            communityId={access.id}
            filters={filters}
            onChange={(next) => {
              setFilters(next);
              debounceSearch(next.search ?? "");
              setPage(1);
            }}
          />
          {filters.occurredOnFrom &&
            filters.occurredOnTo &&
            filters.occurredOnFrom > filters.occurredOnTo && (
              <ErrorNotice message="From date must be on or before To date." />
            )}
          <QueryState query={query} empty={query.data?.content?.length === 0}>
            <RecordsTable rows={query.data?.content ?? []} onOpen={(row) => setDetail(row.id)} />
          </QueryState>
          <Pager data={query.data} page={page} onChange={setPage} disabled={query.isFetching} />
        </section>
      </div>

      {detail && (
        <RecordDetailPanel
          communityId={access.id}
          identifier={access.identifier}
          recordId={detail}
          canEdit={access.update}
          canDelete={access.delete}
          onEdit={(row) => {
            setDetail(null);
            setEditing(row);
          }}
          onDelete={(row) => {
            setDetail(null);
            setDeleting(row);
          }}
          onClose={() => setDetail(null)}
        />
      )}
      {editing && (
        <RecordFormModal
          communityId={access.id}
          defaultCurrency={access.community.defaultCurrency}
          record={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSave={(payload) =>
            editing === "new"
              ? create.mutateAsync({ payload })
              : update.mutateAsync({ recordId: editing.id, payload })
          }
        />
      )}
      {deleting && (
        <ConfirmDialog
          presentation="record"
          title="Delete record?"
          description="This removes the historical record. It does not reverse a payment or change any balance."
          confirmLabel="Delete record"
          confirming={remove.isPending}
          error={remove.error ? "The record could not be deleted. Refresh and try again." : ""}
          onClose={() => {
            if (!remove.isPending) {
              setDeleting(null);
              remove.reset();
            }
          }}
          onConfirm={() => {
            if (!remove.isPending)
              remove.mutate({ recordId: deleting.id }, { onSuccess: () => setDeleting(null) });
          }}
        >
          <RecordDeleteSummary row={deleting} />
        </ConfirmDialog>
      )}
    </div>
  );
}
