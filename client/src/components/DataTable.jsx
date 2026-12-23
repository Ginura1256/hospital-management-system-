import { DataGrid } from "@mui/x-data-grid";
import { Paper } from "@mui/material";
import EmptyState from "./EmptyState";

// Server-side paging throughout: the grid never holds more than one page, so the
// row count has to be supplied rather than inferred from the rows array.
//
// emptyTitle / emptyMessage replace the grid's bare "No rows" with the same
// empty state the rest of the app uses, so every table says what is missing
// and, where it helps, what to do about it.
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
  ...rest
}) {
  const emptyOverlay = error
    ? () => <EmptyState title="Could not load this list" compact />
    : () => <EmptyState title={emptyTitle} message={emptyMessage} compact />;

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
