import { useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { getCommunityMember } from "../../api/communities";
import { getErrorMessage } from "../../utils/errorHandler";

// The backend stores `customAttributes` as a schemaless jsonb map and enforces
// no limits, so these are this screen's own. The backend REPLACES the whole map
// on every PATCH, so save() below re-reads the member and applies only this
// edit's changes to the fresh copy -- it never sends back a stale map.
const MAX_FIELDS = 20;
const MAX_KEY = 40;
const MAX_TEXT = 200;
const TYPES = { text: "Text", number: "Number", boolean: "Yes / No" };

const INPUT =
  "h-9 w-full min-w-0 px-2.5 rounded-sm border border-gray-200 bg-white text-xs text-gray-700";

// The type is read back from the JSON value itself, since the backend keeps no
// type metadata. Nulls, arrays and nested objects are shown as JSON and kept
// exactly as they are unless the admin removes them.
function typeOf(value) {
  if (typeof value === "string") return "text";
  if (typeof value === "number") return "number";
  if (typeof value === "boolean") return "boolean";
  return "other";
}

function display(value) {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string" || typeof value === "number") return String(value);
  return JSON.stringify(value);
}

function sameValue(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function defaultValue(type) {
  return type === "boolean" ? "true" : "";
}

function toValue(row) {
  if (row.type === "other") return row.raw;
  if (row.type === "number") return Number(row.value);
  if (row.type === "boolean") return row.value === "true";
  return row.value;
}

function validate(rows) {
  if (rows.length > MAX_FIELDS) return `You can add up to ${MAX_FIELDS} fields.`;
  const seen = new Set();
  for (const row of rows) {
    const key = row.key.trim();
    if (!key) return "Every field needs a name.";
    if (key.length > MAX_KEY) return `Field names can be up to ${MAX_KEY} characters.`;
    if (seen.has(key)) return `"${key}" is used more than once.`;
    seen.add(key);
    if (row.type === "text" && row.value.length > MAX_TEXT)
      return `"${key}" can be up to ${MAX_TEXT} characters.`;
    if (row.type === "number" && (row.value.trim() === "" || !Number.isFinite(Number(row.value))))
      return `"${key}" needs a number.`;
  }
  return "";
}

export default function MemberCustomFields({
  communityId,
  memberId,
  attributes,
  loading = false,
  updateMember,
}) {
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const snapshot = useRef({});
  const counter = useRef(0);
  const nextId = () => ++counter.current;

  const entries = Object.entries(attributes ?? {});

  function blankRow() {
    return { id: nextId(), key: "", type: "text", value: "", raw: undefined };
  }

  function startEdit() {
    snapshot.current = attributes ?? {};
    const existing = entries.map(([key, value]) => {
      const type = typeOf(value);
      return {
        id: nextId(),
        key,
        type,
        value: type === "other" ? JSON.stringify(value) : String(value),
        raw: value,
      };
    });
    setRows(existing.length ? existing : [blankRow()]);
    setError("");
    setEditing(true);
  }

  function updateRow(id, patch) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  async function save() {
    const problem = validate(rows);
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    setSaving(true);
    const edited = new Map(rows.map((r) => [r.key.trim(), toValue(r)]));
    try {
      // Fresh copy first: the PATCH replaces the whole map, so anything another
      // admin saved since this page loaded must survive this save.
      const res = await getCommunityMember(communityId, memberId);
      const latest = res.data?.data?.customAttributes ?? {};
      const merged = new Map(Object.entries(latest));
      for (const key of Object.keys(snapshot.current)) {
        if (!edited.has(key)) merged.delete(key);
      }
      for (const [key, value] of edited) {
        if (!Object.hasOwn(snapshot.current, key) || !sameValue(snapshot.current[key], value)) {
          merged.set(key, value);
        }
      }
      await updateMember.mutateAsync({
        memberId,
        payload: { customAttributes: Object.fromEntries(merged) },
      });
      setEditing(false);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-surface-container rounded-sm border border-surface-container-border mt-3">
      <div className="flex items-start justify-between gap-3 px-5 py-4">
        <div>
          <span className="text-sm font-medium text-black">Custom fields</span>
          <p className="text-xs text-gray-400 mt-0.5">Extra details you keep about this member.</p>
        </div>
        {!editing && (
          <Button
            variant="outline-neutral"
            size="xs"
            fullWidth={false}
            onClick={startEdit}
            disabled={loading}
            className="!text-[11px]"
          >
            {entries.length > 0 ? (
              "Edit"
            ) : (
              <>
                <Plus size={13} /> Add field
              </>
            )}
          </Button>
        )}
      </div>

      {editing ? (
        <div className="border-t border-gray-100 px-5 py-4 flex flex-col gap-3">
          {rows.map((row) => (
            <div
              key={row.id}
              className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_120px_minmax(0,1fr)_auto] gap-2 items-center"
            >
              <input
                aria-label="Field name"
                placeholder="Field name"
                value={row.key}
                maxLength={MAX_KEY}
                onChange={(e) => updateRow(row.id, { key: e.target.value })}
                className={INPUT}
              />
              {row.type === "other" ? (
                <span className="text-xs text-gray-400">JSON</span>
              ) : (
                <select
                  aria-label="Field type"
                  value={row.type}
                  onChange={(e) =>
                    updateRow(row.id, { type: e.target.value, value: defaultValue(e.target.value) })
                  }
                  className={INPUT}
                >
                  {Object.entries(TYPES).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              )}
              {row.type === "boolean" ? (
                <select
                  aria-label="Field value"
                  value={row.value}
                  onChange={(e) => updateRow(row.id, { value: e.target.value })}
                  className={INPUT}
                >
                  <option value="true">Yes</option>
                  <option value="false">No</option>
                </select>
              ) : row.type === "other" ? (
                <input
                  aria-label="Field value"
                  value={row.value}
                  readOnly
                  className={`${INPUT} bg-gray-50 text-gray-400`}
                />
              ) : (
                <input
                  aria-label="Field value"
                  placeholder="Value"
                  type={row.type === "number" ? "number" : "text"}
                  step={row.type === "number" ? "any" : undefined}
                  maxLength={row.type === "text" ? MAX_TEXT : undefined}
                  value={row.value}
                  onChange={(e) => updateRow(row.id, { value: e.target.value })}
                  className={INPUT}
                />
              )}
              <Button
                type="button"
                variant="outline-neutral"
                size="icon-md"
                fullWidth={false}
                aria-label={`Remove ${row.key.trim() || "field"}`}
                onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
                className="!h-9 !w-9 border-gray-200 text-gray-500 hover:bg-gray-50"
              >
                <X size={13} />
              </Button>
            </div>
          ))}

          <div>
            <Button
              variant="outline-neutral"
              size="xs"
              fullWidth={false}
              onClick={() => setRows((prev) => [...prev, blankRow()])}
              disabled={rows.length >= MAX_FIELDS}
              className="!text-[11px]"
            >
              <Plus size={13} /> Add field
            </Button>
          </div>

          {error && (
            <p role="alert" className="text-xs text-danger m-0">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button
              variant="outline-neutral"
              size="xs"
              fullWidth={false}
              onClick={() => setEditing(false)}
              disabled={saving}
              className="!text-[11px]"
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="xs"
              fullWidth={false}
              onClick={save}
              loading={saving}
              className="!text-[11px]"
            >
              Save
            </Button>
          </div>
        </div>
      ) : entries.length === 0 ? (
        <p className="border-t border-gray-100 px-5 py-4 text-xs text-gray-400 m-0">
          No custom fields yet.
        </p>
      ) : (
        <dl className="border-t border-gray-100 divide-y divide-gray-50 m-0">
          {entries.map(([key, value]) => (
            <div
              key={key}
              className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-1 sm:gap-4 px-5 py-3 text-xs"
            >
              <dt className="text-gray-400 break-words">{key}</dt>
              <dd className="text-gray-700 break-words m-0">{display(value)}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
