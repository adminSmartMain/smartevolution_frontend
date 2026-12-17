import { Box, Skeleton } from "@mui/material";
import { useRef, useState } from "react";
import { useEffect } from "react";
import { ToastContainer } from "react-toastify";

import Head from "next/head";
import { useRouter } from "next/router";

import { Toast } from "@components/toast";



import { NegotiationSummary } from "./components";
import {
  GetNegotiationSummary,
  DeleteDepositById,
  GetSummaryByID,
  ModifyDepositQuery,
  RegisterDepositQuery,
} from "./queries";

import { useFormik } from "formik";
import { object, string } from "yup";
import { format } from "date-fns";

export default function SummaryPage() {
  const router = useRouter();
  if (!router.isReady) return null;
  const { id, opId } = router.query;
  const option = "modify" in router.query ? "modify" : "register";
  return <SummaryForm key={JSON.stringify([option, id, opId])} {...{ option, id, opId }} />;
}

function SummaryForm({ option, id, opId }) {
  const [loaded, setLoaded] = useState(null);
  const [failure, setFailure] = useState("");
  const [pendingAccounts, setPendingAccounts] = useState([]);
  const [removed, setRemoved] = useState([]);
  const [deposits, setDeposits] = useState([]);
  const [busy, setBusy] = useState(false);
  const writing = useRef(false);
  const [discountSaved, setDiscountSaved] = useState(0);
  const [depositSaved, setDepositSaved] = useState(0);

  useEffect(() => {
    if (!opId) return;
    let active = true;
    async function load() {
      let operation, response;
      if (option === "modify") {
        response = await GetSummaryByID(opId, id);
        const row = response.data;
        operation = { data: {
          emitter: { id: row.emitterClient, name: row.emitter, document: row.emitterId, typeDocument: row.emitterType },
          payer: { name: row.payer, document: row.payerId, typeDocument: row.payerType },
          operation: { opId: row.opId },
          emitterDeposits: row.emitterDeposits,
        } };
      } else {
        [operation, response] = await Promise.all([
          GetNegotiationSummary(opId),
          GetSummaryByID(opId).catch((err) => {
            if (err.response?.status === 404) return null;
            throw err;
          }),
        ]);
      }
      if (!active) return;
      const summary = response?.data;
      if (!Array.isArray(operation.data.emitterDeposits) ||
          (option === "modify" && (!Array.isArray(summary?.pendingAccounts) || !summary.expectedSummary))) {
        throw new Error("El resumen llegó incompleto. Recarga para evitar perder cambios.");
      }
      if (String(operation?.data?.operation?.opId) !== opId ||
          (option === "modify" && (!summary || summary.id !== id || String(summary.opId) !== opId))) {
        throw new Error("El resumen no corresponde a la operación seleccionada.");
      }
      setPendingAccounts(summary?.pendingAccounts || []);
      setDeposits(operation.data.emitterDeposits || []);
      setLoaded({ operation, summary });
    }
    load().catch((err) => {
      if (active) setFailure(err.response?.data?.message || err.message);
    });
    return () => { active = false; };
  }, [opId, id, option]);

  const initialValues = {
    id: null,
    opId,
    description: "",
    amount: null,
    date: format(new Date(), "yyyy-MM-dd"),
    third: null,
    accountingControl: null,
    typeExpenditure: null,
    modify: false,
  };

  const validationSchema = object({
    description: string("Ingresa una descripción").required(
      "La descripción es requerida"
    ),

    amount: string("Ingresa un monto")
      .nullable(true)
      .required("El monto es requerido"),

    date: string("Ingresa una fecha").required("La fecha es requerida"),

    third: string("Selecciona un tercero")
      .nullable(true)
      .required("El tercero es requerido"),

    accountingControl: string("Selecciona una cuenta contable")
      .nullable(true)
      .required("La cuenta es requerida"),

    typeExpenditure: string("Selecciona un tipo de egreso")
      .nullable(true)
      .required("El tipo de egreso es requerido"),
  });


  const formik = useFormik({
    initialValues,
    validationSchema,
    onSubmit: (values, helpers) => {
      const row = { ...values, opId, clientKey: values.clientKey || values.id || crypto.randomUUID() };
      setPendingAccounts((rows) => values.modify
        ? rows.map((item) => (item.id || item.clientKey) === (row.id || row.clientKey) ? row : item)
        : [...rows, row]);
      helpers.resetForm();
      setDiscountSaved((count) => count + 1);
      Toast("Guarda el resumen para confirmar los descuentos.", "success");
    },
  });

  const handleDeletePendingAccount = (item) => {
    const key = item.id || item.clientKey;
    if (!key) return;
    if (item.id) setRemoved((ids) => [...new Set([...ids, item.id])]);
    setPendingAccounts((rows) => rows.filter((row) => (row.id || row.clientKey) !== key));
    Toast("Guarda el resumen para confirmar la anulación.", "success");
  };

    const validationSchema2 = object({
  client: string("Selecciona el emisor")
    .nullable(true)
    .required("El emisor es requerido"),

  account: string("Selecciona la cuenta")
    .nullable(true)
    .required("La cuenta es requerida"),

  date: string("Ingresa la fecha de giro").required("La fecha es requerida"),

  amount: string("Ingresa el monto de operación").required(
    "El monto es requerido"
  ),

  observations: string("Ingresa una observación").nullable(true),

  beneficiary: string("Ingresa el beneficiario").required(
    "El beneficiario es requerido"
  ),

  bank: string("Ingresa el banco")
    .nullable(true)
    .required("El banco es requerido"),

  accountNumber: string("Ingresa el número de cuenta")
    .nullable(true)
    .required("El número de cuenta es requerido"),

  accountType: string("Selecciona el tipo de cuenta")
    .nullable(true)
    .required("El tipo de cuenta es requerido"),

  egressType: string("Selecciona el tipo de egreso")
    .nullable(true)
    .required("El tipo de egreso es requerido"),
});

//valores iniciales para el deposito
const initialValues2 = {
  client: null,
  account: null,
  amount: "",
  date: "",
  observations: "",
  beneficiary: "",
  bank: null,
  accountNumber: null,
  accountType: null,
  egressType: null,
  operation: null,
  modify: false,
};



  const expectedDeposits = Object.fromEntries(deposits.map((row) => [row.id, row.updated_at ?? null]));

  async function writeDeposit(values, cancel = false) {
    if (writing.current) return;
    writing.current = true;
    setBusy(true);
    try {
      const payload = { ...values, opId, expectedDeposits, summaryId: loaded.summary?.id };
      if (cancel) {
        await DeleteDepositById(values.id, values.updated_at, loaded.summary?.id, expectedDeposits);
        setDeposits((rows) => rows.filter((row) => row.id !== values.id));
      } else {
        const result = await (values.modify ? ModifyDepositQuery : RegisterDepositQuery)(payload);
        const saved = result.deposit;
        if (!saved?.id) throw new Error("Recarga para verificar el resultado del giro.");
        setDeposits((rows) => [saved, ...rows.filter((row) => row.id !== saved.id)]);
        setDepositSaved((count) => count + 1);
      }
      Toast(cancel ? "Giro anulado" : "Giro guardado", "success");
      return true;
    } catch (err) {
      const message = err.response?.data?.message;
      Toast(typeof message === "object" && message ? Object.values(message).flat().join(" ") :
        message || "No se pudo confirmar el giro. Verifica el listado antes de repetirlo.", "error");
      return false;
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }

  const formik2 = useFormik({
    initialValues: initialValues2,
    validationSchema: validationSchema2,
    onSubmit: async (values, helpers) => {
      if (await writeDeposit(values)) helpers.resetForm();
    },
  });

  if (failure) return (
    <p role="alert">
      {String(failure)} <button onClick={() => window.location.reload()}>Reintentar</button>
      <button onClick={() => window.history.back()}>Volver</button>
    </p>
  );
  if (option === "modify" && !opId) return <p role="alert">Falta el número de operación.</p>;
  if (opId && !loaded) return (
    <Box role="status" aria-label="Cargando resumen de negociación">
      <Box display="flex" justifyContent="space-between" mb={4}>
        <Skeleton width={80} />
        <Skeleton variant="rounded" width={120} height={42} />
      </Box>
      <Box display="grid" gridTemplateColumns={{ xs: "1fr 1fr", md: "repeat(4, 1fr)" }} gap={3} mb={5}>
        {Array.from({ length: 7 }, (_, i) => (
          <Box key={i}>
            <Skeleton width="35%" />
            <Skeleton width="70%" height={32} />
          </Box>
        ))}
      </Box>
      {Array.from({ length: 12 }, (_, i) => (
        <Box key={i} display="flex" justifyContent="space-between" mb={2}>
          <Skeleton width={i % 2 ? "26%" : "18%"} />
          <Skeleton width={110} />
        </Box>
      ))}
    </Box>
  );

  return (
    <>
      <Head>
        <title>Resumen de Negociación</title>
        <meta name="description" content="Generated by create next app" />
      </Head>
      <NegotiationSummary
        formik={formik}
        formik2={formik2}
        ToastContainer={ToastContainer}
        PendingAccounts={pendingAccounts}
        loaded={loaded}
        busy={busy}
        discountSaved={discountSaved}
        depositSaved={depositSaved}
        removed={removed}
        expectedDeposits={expectedDeposits}
        expectedPendingAccounts={(loaded?.summary?.pendingAccounts || []).map(({ id, updated_at }) => ({ id, updated_at }))}
        handleDeletePendingAccount={handleDeletePendingAccount}
        handleDeleteDeposits={(item) => writeDeposit(item, true)}
        option={option}
        Deposits={deposits}
      />
    </>
  );
}
