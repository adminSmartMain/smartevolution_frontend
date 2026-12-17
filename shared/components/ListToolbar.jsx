import Link from "next/link";
import { Box, Button, IconButton, MenuItem, TextField } from "@mui/material";
import ClearIcon from "@mui/icons-material/Clear";
import TuneIcon from "@mui/icons-material/Tune";

export const actionSx = {
  height: 42, borderRadius: "8px", px: 2, fontSize: 14,
  textTransform: "none", fontWeight: 500, boxShadow: "none",
  "&.MuiButton-outlined": {
    borderColor: "#5EA3A3", color: "#488B8F",
    "&:hover": { bgcolor: "#488B8F", borderColor: "#488B8F", color: "white" },
  },
  "&.MuiButton-contained": {
    bgcolor: "#488B8F", color: "white", fontWeight: 600, px: 2.5,
    "&:hover": { bgcolor: "#39777B", boxShadow: "none" },
  },
  "&.Mui-disabled": { color: "#667575", bgcolor: "#edf1f1", borderColor: "#dbe4e4" },
};

export const fieldSx = {
  "& .MuiOutlinedInput-root": {
    height: 42, fontSize: 14, borderRadius: "8px", bgcolor: "white",
    "& fieldset": { borderColor: "#5EA3A3" },
    "&:hover fieldset, &.Mui-focused fieldset": { borderColor: "#488B8F" },
  },
  "& .MuiOutlinedInput-input": { p: "8px 10px" },
};

export function ListToolbar({
  placeholder, value, onChange, onKeyDown, onClear, children, href, primary,
  filters, filter, setFilter,
}) {
  return (
    <Box role="search" sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 2, width: "100%", minWidth: 0 }}>
      <TextField fullWidth size="small" variant="outlined" placeholder={placeholder}
        inputProps={{ "aria-label": placeholder }}
        value={value} onChange={onChange} onKeyDown={onKeyDown}
        sx={{ ...fieldSx, flex: { xs: "1 1 100%", lg: "1 1 320px" }, minWidth: 0 }}
        InputProps={{
          endAdornment: onClear && (
            <IconButton size="small" aria-label="Limpiar filtros" onClick={onClear} sx={{ color: "#488B8F" }}>
              <ClearIcon fontSize="small" />
            </IconButton>
          ),
        }}
      />
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, width: { xs: "100%", lg: "auto" },
        "& > *": { flexGrow: { xs: 1, lg: 0 } }, "& > a": { display: "flex" } }}>
        {filters && (
          <TextField select size="small" value={filter} onChange={event => setFilter(event.target.value)}
            SelectProps={{ displayEmpty: true, inputProps: { "aria-label": "Buscar por" } }}
            InputProps={{ startAdornment: <TuneIcon fontSize="small" sx={{ color: "#488B8F" }} /> }}
            sx={{ ...fieldSx, minWidth: 155, "& .MuiSelect-select.MuiOutlinedInput-input": { pr: 4, color: "#488B8F" } }}>
            <MenuItem value="">Buscar por</MenuItem>
            {Object.entries(filters).map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
          </TextField>
        )}
        {children}
        {href && (
          <Link href={href} passHref>
            <Button component="a" variant="contained" sx={actionSx}>{primary}</Button>
          </Link>
        )}
      </Box>
    </Box>
  );
}
