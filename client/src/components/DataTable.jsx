import { DataGrid } from "@mui/x-data-grid";
import { Paper } from "@mui/material";

// Server-side paging throughout: the grid never holds more than one page, so the
// row count has to be supplied rather than inferred from the rows array.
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
  ...rest
}) {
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
        sx={{
          border: 0,
          "& .MuiDataGrid-row": onRowClick ? { cursor: "pointer" } : undefined,
        }}
        {...rest}
      />
    </Paper>
  );
}
