import { actionSx } from "./ListToolbar";

export const formRowSx = {
  display: "grid",
  gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
  gap: 2, alignItems: "start", mb: 2,
  "& > :only-child": { gridColumn: "1 / -1" },
  // Legacy selects set their own viewport widths on nested containers.
  "& .MuiBox-root, & .MuiAutocomplete-root, & .MuiFormControl-root": {
    boxSizing: "border-box", width: "100%", minWidth: 0, maxWidth: "100%", m: 0,
  },
  "& .MuiTextField-root:has(.MuiInput-root)": {
    height: 42, p: "0 10px", borderRadius: "8px", justifyContent: "center",
    "& .MuiInput-root": { height: 40 },
  },
  "& .MuiTypography-root:first-child": { display: "block", mb: 1, lineHeight: "18px" },
  "& .MuiInputBase-root:not(.MuiInputBase-multiline)": {
    boxSizing: "border-box", height: 42, fontSize: 14, borderRadius: "8px", py: 0, mt: 0,
    "& input": { py: 0, mt: "0 !important", height: "100%", boxSizing: "border-box" },
  },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "#91bfc0" },
  "& .MuiFormHelperText-root": { position: "static", mx: 0 },
};

export const dialogSx = {
  width: "min(680px, calc(100% - 24px))",
  height: "auto", maxHeight: "calc(100dvh - 32px)", overflowY: "auto",
  boxSizing: "border-box", borderRadius: "12px", p: { xs: 2, sm: 3 },
  "& > .MuiBox-root > .MuiTypography-root": { fontSize: { xs: 18, sm: 21 }, pr: 4, pb: 1 },
  "& > .MuiBox-root:first-child": { mr: 2 },
  "& [aria-label=close] i": { fontSize: 16 },
  "& .MuiButton-root": { ...actionSx, mb: 0, minWidth: 0 },
};
