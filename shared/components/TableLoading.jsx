import { forwardRef, useEffect, useRef } from "react";
import { Box, Skeleton, TableCell, TableRow } from "@mui/material";
import {
  DataGrid,
  gridDensityRowHeightSelector,
  gridVisibleColumnDefinitionsSelector,
  useGridApiContext,
  useGridSelector,
} from "@mui/x-data-grid";

function Placeholder({ row, index, field = "" }) {
  const icon = /editar|imprimir|action|accion|men[uú]|expand|^idIcon/i.test(field);
  const checkbox = field === "__check__";
  return (
    <Skeleton
      variant={icon ? "circular" : "rounded"}
      width={icon ? 22 : checkbox ? 16 : ["72%", "55%", "84%", "65%"][(row + index) % 4]}
      height={icon ? 22 : checkbox ? 16 : 12}
      sx={{ bgcolor: "#e6eeee", maxWidth: "100%", "@media (prefers-reduced-motion: reduce)": { animation: "none" } }}
    />
  );
}

function GridLoading() {
  const api = useGridApiContext();
  const columns = useGridSelector(api, gridVisibleColumnDefinitionsSelector);
  const height = useGridSelector(api, gridDensityRowHeightSelector);
  const body = useRef(null);

  // MUI renders overlays outside the horizontally scrollable viewport.
  useEffect(() => {
    const sync = ({ left }) => {
      if (body.current) body.current.scrollLeft = left;
    };
    sync(api.current.getScrollPosition());
    return api.current.subscribeEvent("scrollPositionChange", sync);
  }, [api]);

  return (
    <Box ref={body} role="status" aria-label="Cargando tabla"
      sx={{ position: "absolute", inset: 0, zIndex: 4, overflow: "hidden", bgcolor: "background.paper" }}>
      {Array.from({ length: 20 }, (_, row) => (
        <div key={row} aria-hidden="true" style={{ display: "flex", height, width: "max-content", borderBottom: "1px solid #f1f5f5", boxSizing: "border-box" }}>
          {columns.map(({ field, computedWidth, align }, index) => (
            <div key={field} style={{ display: "flex", alignItems: "center", justifyContent: align || "left", boxSizing: "border-box", paddingInline: 10, width: computedWidth }}>
              <Placeholder {...{ row, index, field }} />
            </div>
          ))}
        </div>
      ))}
    </Box>
  );
}

function LoadingPagination() {
  return <Skeleton variant="rounded" width={112} height={14} sx={{ mx: 2 }} />;
}

export const LoadingDataGrid = forwardRef(function LoadingDataGrid({ components, ...props }, ref) {
  return <DataGrid {...props} ref={ref} components={{ ...components, LoadingOverlay: GridLoading, ...(props.loading && { Pagination: LoadingPagination }) }} />;
});

export function LoadingRows({ fields, rows = 8, height = 54 }) {
  return Array.from({ length: rows }, (_, row) => (
    <TableRow key={row} aria-hidden="true" sx={{ height }}>
      {fields.map((field, index) => (
        <TableCell component="td" key={index} sx={{ py: 0 }}>
          <Box display="flex" justifyContent={field === "right" ? "flex-end" : "flex-start"}>
            <Placeholder {...{ row, index, field }} />
          </Box>
        </TableCell>
      ))}
    </TableRow>
  ));
}
