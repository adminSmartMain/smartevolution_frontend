import React from "react";
import { Box, Switch, TextField } from "@mui/material";
import { calculateOperation } from "@lib/preOperationCalculations";

export default function GastoMantenimiento({ values, factura, setValues, formatCurrency, index }) {
  const updateInvoice = (changes) => {
    const facturas = values.facturas.map((current, currentIndex) => (
      currentIndex === index ? { ...current, ...changes } : current
    ));
    setValues({
      ...values,
      facturas: calculateOperation(facturas, {
        opDate: values.opDate,
        discountTax: values.discountTax,
      }),
    }, false);
  };

  return (
    <Box
      sx={{
        display: "flex", alignItems: "flex-start", gap: 0.5,
        "& .MuiSwitch-root": { mt: 1 },
      }}
    >
      <Switch inputProps={{ "aria-label": "Aplicar gasto de mantenimiento" }}
        checked={Boolean(factura.applyGm)}
        onChange={(event) => updateInvoice({ applyGm: event.target.checked })}
        sx={{
          "& .MuiSwitch-switchBase.Mui-checked": { color: "#488B8F" },
          "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": { backgroundColor: "#488B8F" },
        }}
      />
      <TextField fullWidth label="Gasto de mantenimiento"
        type="text"
        placeholder="$ 0"
        id="gastoMantenimientoname"
        data-testid="campo-gastoMantenimiento"
        value={formatCurrency(factura.gastoMantenimiento ?? 0)}
        disabled
        helperText="2‰ del valor presente del inversionista"
      />
    </Box>
  );
}
