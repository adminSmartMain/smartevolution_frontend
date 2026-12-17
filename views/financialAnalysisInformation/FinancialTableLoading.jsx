import { Box, Skeleton } from "@mui/material";

export default function FinancialTableLoading({ periods, rows }) {
  // Each period groups the amount and its two comparison columns.
  const count = periods || 2;
  return (
    <Box role="status" aria-label="Cargando información financiera"
      sx={{ width: "100%", bgcolor: "#F7F9F9", borderRadius: 2, overflow: "hidden", p: 2 }}>
      <Skeleton width={180} height={30} sx={{ mb: 2 }} />
      <Box sx={{ display: "grid", gridTemplateColumns: "250px repeat(" + count + ", 150px 82px 82px)", gap: 1, px: 1 }}>
        {Array.from({ length: rows * (1 + 3 * count) }, (_, index) => (
          <Skeleton key={index} height={24} width={index % (1 + 3 * count) ? "80%" : "65%"} />
        ))}
      </Box>
    </Box>
  );
}
