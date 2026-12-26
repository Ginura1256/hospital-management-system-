import { DataGrid } from "@mui/x-data-grid";
import { Box, IconButton, Paper, Skeleton, Stack, Typography } from "@mui/material";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import EmptyState from "./EmptyState";
import useDevice from "../hooks/useDevice";

// Server-side paging throughout: the grid never holds more than one page, so the
// row count has to be supplied rather than inferred from the rows array.
//
// emptyTitle / emptyMessage replace the grid's bare "No rows" with the same
// empty state the rest of the app uses, so every table says what is missing
// and, where it helps, what to do about it.
//
// On phones (under 600 px) the same columns are shown as one card per row
// instead of a grid: no sideways scrolling, and every value readable. Pages
// need nothing extra; mobileTitle optionally names the column that heads each
// card (the first column otherwise).
export default function DataTable({
  rows,
  columns,
  loading,
  rowCount,
  paginationModel,
  onPaginationModelChange,
  onRowClick,
  getRowId = (row) => row._id,
  autoHeight = true,
  emptyTitle = "Nothing to show",
  emptyMessage,
  // When the load failed the rows are empty too, but "No appointments" would
  // then be a claim nobody checked. Pass the error and the table says only
  // that the list could not be loaded; the page's banner says why.
  error,
  mobileTitle,
  ...rest
}) {
  const { isPhone } = useDevice();

  const emptyOverlay = error
    ? () => <EmptyState title="Could not load this list" compact />
    : () => <EmptyState title={emptyTitle} message={emptyMessage} compact />;

  if (isPhone) {
    return (
      <CardList
        rows={rows}
        columns={columns}
        loading={loading}
        rowCount={rowCount}
        paginationModel={paginationModel}
        onPaginationModelChange={onPaginationModelChange}
        onRowClick={onRowClick}
        getRowId={getRowId}
        empty={emptyOverlay}
        mobileTitle={mobileTitle}
      />
    );
  }

  return (
    <Paper variant="outlined">
      <DataGrid
        rows={rows}
        columns={columns}
        loading={loading}
        getRowId={getRowId}
        autoHeight={autoHeight}
        paginationMode="server"
        rowCount={rowCount}
        paginationModel={paginationModel}
        onPaginationModelChange={onPaginationModelChange}
        pageSizeOptions={[10, 25, 50]}
        disableColumnMenu
        disableRowSelectionOnClick
        onRowClick={onRowClick}
        slots={{
          noRowsOverlay: emptyOverlay,
          noResultsOverlay: () => <EmptyState title="No matches" message="Try a different search or filter." compact />,
        }}
        sx={{
          border: 0,
          // Room for the empty state when autoHeight would otherwise collapse
          // an empty grid to a sliver.
          "& .MuiDataGrid-overlayWrapper": { minHeight: 160 },
          "& .MuiDataGrid-row": onRowClick ? { cursor: "pointer" } : undefined,
        }}
        {...rest}
      />
    </Paper>
  );
}

// ------------------------------------------------------------- phone cards

// What a column shows for a row, computed the way the grid computes it, so a
// card says exactly what the table cell would: valueGetter, then
// valueFormatter, then renderCell for anything drawn (chips, buttons).
function cellContent(column, row, id) {
  const raw = column.valueGetter ? column.valueGetter(row[column.field], row, column) : row[column.field];
  const formatted = column.valueFormatter ? column.valueFormatter(raw, row, column) : raw;
  if (column.renderCell) {
    return column.renderCell({ value: raw, formattedValue: formatted, row, id, field: column.field, colDef: column });
  }
  return formatted;
}

const isBlank = (v) => v === null || v === undefined || v === "" || (typeof v === "string" && !v.trim());

function CardList({ rows, columns, loading, rowCount, paginationModel, onPaginationModelChange, onRowClick, getRowId, empty: Empty, mobileTitle }) {
  const titleColumn = columns.find((c) => c.field === mobileTitle) || columns.find((c) => c.field !== "actions") || columns[0];
  const actionsColumn = columns.find((c) => c.field === "actions");
  const detailColumns = columns.filter((c) => c !== titleColumn && c !== actionsColumn);

  const { page, pageSize } = paginationModel;
  const from = rowCount === 0 ? 0 : page * pageSize + 1;
  const to = Math.min(rowCount, (page + 1) * pageSize);

  if (loading && rows.length === 0) {
    return (
      <Stack spacing={1.5}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} variant="rounded" height={120} />
        ))}
      </Stack>
    );
  }

  if (rows.length === 0) {
    return (
      <Paper variant="outlined">
        <Empty />
      </Paper>
    );
  }

  return (
    <Stack spacing={1.5} sx={{ opacity: loading ? 0.6 : 1, transition: "opacity 150ms" }}>
      {rows.map((row) => {
        const id = getRowId(row);
        const title = cellContent(titleColumn, row, id);
        return (
          <Paper
            key={id}
            variant="outlined"
            onClick={onRowClick ? () => onRowClick({ id, row }) : undefined}
            sx={{
              p: 2,
              ...(onRowClick && { cursor: "pointer", "&:active": { bgcolor: "action.hover" } }),
            }}
          >
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
              <Typography variant="subtitle1" fontWeight={600} sx={{ minWidth: 0, wordBreak: "break-word" }} component="div">
                {isBlank(title) ? "—" : title}
              </Typography>
              {actionsColumn && (
                // Taps on the row's own buttons must not also open the row.
                <Box onClick={(e) => e.stopPropagation()} sx={{ flexShrink: 0 }}>
                  {cellContent(actionsColumn, row, id)}
                </Box>
              )}
            </Stack>

            <Box
              component="dl"
              sx={{
                m: 0,
                mt: 1,
                display: "grid",
                gridTemplateColumns: "minmax(90px, auto) 1fr",
                columnGap: 1.5,
                rowGap: 0.5,
                alignItems: "center",
              }}
            >
              {detailColumns.map((column) => {
                const content = cellContent(column, row, id);
                if (isBlank(content)) return null;
                return [
                  <Typography key={`${column.field}-l`} component="dt" variant="caption" color="text.secondary">
                    {column.headerName || column.field}
                  </Typography>,
                  <Typography key={`${column.field}-v`} component="dd" variant="body2" sx={{ m: 0, minWidth: 0, wordBreak: "break-word" }}>
                    {content}
                  </Typography>,
                ];
              })}
            </Box>
          </Paper>
        );
      })}

      {/* Simple paging: the same server pages as the table, 10 at a time. */}
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Typography variant="body2" color="text.secondary">
          {from}–{to} of {rowCount}
        </Typography>
        <Stack direction="row">
          <IconButton
            aria-label="Previous page"
            disabled={page === 0}
            onClick={() => onPaginationModelChange({ ...paginationModel, page: page - 1 })}
          >
            <ChevronLeftIcon />
          </IconButton>
          <IconButton
            aria-label="Next page"
            disabled={to >= rowCount}
            onClick={() => onPaginationModelChange({ ...paginationModel, page: page + 1 })}
          >
            <ChevronRightIcon />
          </IconButton>
        </Stack>
      </Stack>
    </Stack>
  );
}
