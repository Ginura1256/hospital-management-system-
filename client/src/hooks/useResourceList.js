import { useCallback, useEffect, useState } from "react";
import { apiMessage } from "../api/client";

// Shared paged-list state for the Phase 2 tables. Pages are 0-based in the
// DataGrid and 1-based in the API, so the conversion happens here once.
export default function useResourceList(api, { search = "", extraParams } = {}) {
  const [rows, setRows] = useState([]);
  const [rowCount, setRowCount] = useState(0);
  // Whatever else the list response carried beside the rows, such as a
  // report's summary. Null for plain lists; nothing existing reads it.
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 });

  const paramsKey = JSON.stringify(extraParams || {});

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.list({
        page: paginationModel.page + 1,
        limit: paginationModel.pageSize,
        ...(search && { q: search }),
        ...JSON.parse(paramsKey),
      });
      setRows(res.items);
      setRowCount(res.pagination.total);
      setMeta(res.data ?? null);
    } catch (err) {
      setError(apiMessage(err, "Could not load data"));
      setRows([]);
      setRowCount(0);
      setMeta(null);
    } finally {
      setLoading(false);
    }
  }, [api, paginationModel.page, paginationModel.pageSize, search, paramsKey]);

  useEffect(() => {
    load();
  }, [load]);

  // A new search term or filter must return to the first page, or an empty
  // page 3 shows. Pages that pass no extraParams keep a constant key here, so
  // their behaviour is unchanged.
  useEffect(() => {
    setPaginationModel((m) => (m.page === 0 ? m : { ...m, page: 0 }));
  }, [search, paramsKey]);

  return {
    rows,
    rowCount,
    meta,
    loading,
    error,
    paginationModel,
    setPaginationModel,
    reload: load,
  };
}
