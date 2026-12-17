import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import CloseIcon from "@mui/icons-material/Close";
import { CircularProgress } from '@mui/material';
import {
  Box,
  Button,
  Divider,
  Dialog, 
  DialogActions, 
  DialogContent, 
  DialogTitle,
  Fade,
  IconButton,
  InputAdornment,
  TextField,
  Typography,
} from "@mui/material";
import { DesktopDatePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";

import Modal from "@components/modals/modal";
import TitleModal from "@components/modals/titleModal";
import AccountTypeSelect from "@components/selects/accountTypeSelect";
import AccountingAccountSelect1 from "@components/selects/accountingAccountSelect";
import AccountingAccountSelect from "@components/selects/accountingAccountSelect2";
import BankSelect from "@components/selects/bankSelect";
import ClientSelect1 from "@components/selects/customerSelect";
import ClientSelect from "@components/selects/customerSelect2";
import EgressSelect1 from "@components/selects/egressSelect";
import EgressSelect from "@components/selects/egressSelect2";

//Toastify
import { Toast } from "@components/toast";

import DateFormat from "@formats/DateFormat";
import ValueFormat from "@formats/ValueFormat";

import { useFetch } from "@hooks/useFetch";

import BackButton from "@styles/buttons/BackButton";
import MuiButton from "@styles/buttons/button";
import RedButtonModal from "@styles/buttons/noButtonModal";
import GreenButtonModal from "@styles/buttons/yesButtonModal";
import CustomTooltip from "@styles/customTooltip";
import MuiTextField from "@styles/fields";
import BaseField from "@styles/fields/BaseField";
import HelperText from "@styles/helperText";
import InputTitles from "@styles/inputTitles";
import scrollSx from "@styles/scroll";

import {
  CreateNegotiationSummary,
  GetRiskProfile,
  GetPurchaseOrderPDF,
  ModifyNegotiationSummary,
} from "./queries";

import dayjs from "dayjs";
import moment from "moment/moment";

const steps = ["Primer paso", "Segundo paso", "Tercer paso"];

export const NegotiationSummary = ({
  formik,
  formik2,
  ToastContainer,
  Deposits: deposit,
  loaded,
  removed,
  busy,
  depositSaved,
  discountSaved,
  PendingAccounts,
  expectedPendingAccounts,
  expectedDeposits,
  handleDeletePendingAccount,
  handleDeleteDeposits,
  option,
}) => {
  const {
    fetch: fetchCreateSummary,
    loading: loadingCreateSummary,
    error: errorCreateSummary,
    data: dataCreateSummary,
  } = useFetch({ service: CreateNegotiationSummary, init: false });

  const {
    fetch: fetchModifySummary,
    loading: loadingModifySummary,
    error: errorModifySummary,
    data: dataModifySummary,
  } = useFetch({ service: ModifyNegotiationSummary, init: false });

  const {
    fetch: fetchPurchaseOrder,
    loading: loadingPurchaseOrder,
    error: errorPurchaseOrder,
    data: dataPurchaseOrder,
  } = useFetch({ service: GetPurchaseOrderPDF, init: false });

  const router = useRouter();
  const id = router.query.id;
  const opIdSelected = router.query.opId;
  const [OpID, setOpID] = useState(opIdSelected || "");
  const currentSummary = option === "modify" ? loaded?.summary : null;
  const data = loaded?.operation;
  const operation = currentSummary || data?.data?.operation;
  const isOperationExists = option === "register" && Boolean(loaded?.summary);
  const [modalOpen, setModalOpen] = useState(isOperationExists);
  const handleCloseModal = () => setModalOpen(false);
  const moneyValue = (value) => Number(value) || 0;
  const [manualAdjustment, setManualAdjustment] = useState(moneyValue(currentSummary?.manualAdjustment));
  const [observations, setObservations] = useState(currentSummary?.observations || "");
  const saving = useRef(false);
  const disabled = !data || busy || isOperationExists || OpID !== opIdSelected ||
    loadingCreateSummary || loadingModifySummary || Boolean(dataModifySummary || dataCreateSummary);
  const discountTotal = PendingAccounts.reduce((total, item) => total + moneyValue(item.amount), 0);
  const operationValues = operation || {};
  const discountsChanged = JSON.stringify(PendingAccounts) !== JSON.stringify(loaded?.summary?.pendingAccounts || []);
  const totalToDisburse = currentSummary?.total != null && !discountsChanged
    ? moneyValue(currentSummary.total) : Math.round(
    moneyValue(operationValues.valueToDiscount) - moneyValue(operationValues.investorDiscount) -
    moneyValue(operationValues.billValue) - discountTotal
  );
  const totalDeposited = (deposit || []).reduce((total, item) => total + moneyValue(item.amount), 0);
  const pendingToDisburse = totalToDisburse - totalDeposited - moneyValue(manualAdjustment);

  const savedBillId = (currentSummary?.billId || "").replace(/^FE-/i, "");
  const [billId, setBillId] = useState(savedBillId);
  const handleOpIdChange = (e) => {
    if (/^\d*$/.test(e.target.value)) setOpID(e.target.value);
  };
  const handleOpEntered = () => {
    if (OpID && option === "register" && OpID !== opIdSelected) {
      router.push({ pathname: router.pathname, query: { register: "", opId: OpID } });
    }
  };

  const dirty = billId !== savedBillId || observations !== (currentSummary?.observations || "") ||
    manualAdjustment !== moneyValue(currentSummary?.manualAdjustment) ||
    discountsChanged;
  useEffect(() => {
    if (dataCreateSummary || dataModifySummary || !(dirty || busy || formik.dirty || formik2.dirty ||
        loadingCreateSummary || loadingModifySummary)) return;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const confirmNavigation = (url) => {
      if (window.confirm("Hay cambios pendientes. ¿Quieres salir sin esperar a que se guarden?")) return;
      const cancelled = Object.assign(new Error("Navegación cancelada"), { cancelled: true });
      router.events.emit("routeChangeError", cancelled, url, { shallow: false });
      throw cancelled;
    };
    window.addEventListener("beforeunload", warn);
    router.events.on("routeChangeStart", confirmNavigation);
    return () => {
      window.removeEventListener("beforeunload", warn);
      router.events.off("routeChangeStart", confirmNavigation);
    };
  }, [router.events, dirty, busy, formik.dirty, formik2.dirty, loadingCreateSummary, loadingModifySummary,
      dataCreateSummary, dataModifySummary]);

  useEffect(() => {
    if (dataCreateSummary) {
      
        Toast("Resumen de negociación creado con éxito", "success");
        setTimeout(() => {
         router.push("/administration/negotiation-summary/summaryList");
        }, 2000);
        
      

      } 
      
     
if (errorCreateSummary) {
  if (typeof errorCreateSummary.message === "object") {
    // Si es un array u objeto, mostrar un toast por cada error
    const errorMessages = Object.values(errorCreateSummary.message);
    errorMessages.forEach(errorMsg => {
      Toast(`${errorMsg}`, "error");
    });
  } else {
    // Si es un string, mostrar un solo toast
    Toast(`${errorCreateSummary.message}`, "error");
  }
}
  }, [dataCreateSummary, errorCreateSummary, router]);


  useEffect(() => {
    if (dataModifySummary) {
      Toast("Resumen de negociación modificado con éxito", "success");
      setTimeout(() => {
        router.push("/administration/negotiation-summary/summaryList");
      }, 2000);
    }

    if (errorModifySummary) {
      typeof errorModifySummary.message === "object"
        ? Toast(`${Object.values(errorModifySummary.message)}`, "error")
        : Toast(`${errorModifySummary.message}`, "error");
    }
  }, [dataModifySummary, errorModifySummary, router]);

  useEffect(() => {
    if (discountSaved) setOpen([false, null]);
  }, [discountSaved]);

  useEffect(() => {
    if (depositSaved) setOpen2([false, null]);
  }, [depositSaved]);

  const [open, setOpen] = useState([false, null]);

  //maneja la apertura del cuadrado de agregar descuentos. cuando se crea el descuento toma la option add
  
  const handleOpen = (option) => {
    
    if (option === "add") {
      formik.resetForm();
      formik.setFieldValue("opId", OpID);
     
      setOpen([true, null]);
    } else {
      setOpen([true, option]);
    }
   
  };


  const handleClose = () => {
    formik.resetForm();
    setOpen([false, null]);
  };


  
  const [profile, setProfile] = useState(null);
  const emitterId = data?.data?.emitter?.id;
  useEffect(() => {
    if (!emitterId) return;
    let active = true;
    GetRiskProfile(emitterId)
      .then((result) => { if (active) setProfile(result.data); })
      .catch(() => { if (active) setProfile(null); });
    return () => { active = false; };
  }, [emitterId]);

  const [open2, setOpen2] = useState([false, null]);

  
  const handleOpen2 = () => {
    formik2.resetForm();
    formik2.setValues({
      ...formik2.initialValues,
      requestId: crypto.randomUUID(),
      client: data.data.emitter.id,
      bank: profile?.bank?.id || profile?.bank || null,
      accountNumber: profile?.account_number || "",
      accountType: profile?.account_type?.id || profile?.account_type || null,
    }, false);
    setActiveStep(0);
    setOpen2([true, "add"]);
  };

  const handleClose2 = () => {
    if (busy) return;
    formik2.resetForm();
    setOpen2([false, null]);
  };

  const [open3, setOpen3] = useState(false);
  const handleOpen3 = () => {
    setOpen3(true);
  };
  const handleClose3 = () => {
    setOpen3(false);
  };

  const [open4, setOpen4] = useState([false, null]);
  

  const handleOpen4 = (item) => {
    
    setOpen4([true, item]);
  };

  const handleClose4 = () => {
    if (!busy) setOpen4([false, null]);
  };

  const [open5, setOpen5] = useState([false, null]);
  
  
  const handleOpen5 = (item) => {
    
    setOpen5([true, item]);
  };

  const handleClose5 = () => {
    setOpen5([false, null]);
  };

  const [valueD, setValue] = useState(dayjs());

  const [activeStep, setActiveStep] = useState(0);

  const handleChange = (newValue) => {
    setValue(newValue);
  };

  const handleNext = () => {
    setActiveStep((prevActiveStep) => prevActiveStep + 1);
  };

  const handleBack = () => {
    setActiveStep((prevActiveStep) => prevActiveStep - 1);
  };

  const handleManualAdjustment = (value) => {
    setManualAdjustment(value ?? 0);
  };

  const handleObservations = (e) => setObservations(e.target.value);
  const handlePurchaseOrderClick = () => {
    fetchPurchaseOrder(id);
    handleOpen3();
  };

  const handleEditDepositClick = (item) => {
    const control = item.accountingControls?.[0];
    formik2.resetForm();
    formik2.setValues({
      id: item.id, client: item.client, amount: item.amount, date: item.date,
      beneficiary: item.beneficiary, bank: item.bank?.id || item.bank,
      accountNumber: item.accountNumber, accountType: item.accountType,
      operation: item.operation, expectedUpdatedAt: item.updated_at,
      account: control?.account || null, egressType: control?.type || null,
      observations: control?.observations || "", modify: true,
    }, false);
    setActiveStep(0);
    setOpen2([true, "edit"]);
  };

  const handleEditPendingClick = (item) => {
    formik.resetForm();
    formik.setValues({ ...item, modify: true }, false);
    handleOpen("edit");
  };

  const handleDeleteDepositClick = async (item) => {
    if (await handleDeleteDeposits(item)) setOpen4([false, null]);
  };

  const handleDeletePendingClick = (item) => {
    handleDeletePendingAccount(item);
    handleClose5();
  };

  const handleButtonClick = async () => {
    if (disabled || saving.current) return;
    saving.current = true;
    const invoice = billId ? "FE-" + billId : "";
    const common = {
      opId: opIdSelected, observations, manualAdjustment: moneyValue(manualAdjustment),
      pendingAccounts: PendingAccounts,
    };
    try {
      if (option === "modify") {
        await fetchModifySummary({
          ...common,
          expectedDeposits,
          ...(billId !== savedBillId && { billId: invoice }),
          expectedSummary: currentSummary.expectedSummary,
          expectedPendingAccounts,
          removedPendingAccountIds: removed,
        }, id);
      } else {
        const { emitter, payer } = data.data;
        await fetchCreateSummary({
          ...operation, ...common, expectedDeposits, emitter: emitter.name, emitterId: emitter.document,
          payer: payer.name, payerId: payer.document, billId: invoice,
          date: moment().format("YYYY-MM-DD"),
        });
      }
    } finally {
      saving.current = false;
    }
  };

const handleButtonGoToSummaryClick = () => {
  const baseUrl = window.location.origin;
  
  // Cambiar la URL para que use los parámetros correctos que espera SummaryListComponent
  const url = `${baseUrl}/administration/negotiation-summary/summaryList?opId=${opIdSelected}&mode=filter&emitter=`;
  
  // Usar window.location.href para redirección completa
  window.location.href = url;
};
  
  return (
    <>
      <Box display="flex" flexDirection="column">
        <Box display="flex" flexDirection="row" justifyContent="space-between">
          <BackButton path="/administration/negotiation-summary/summaryList" />
          <Typography role="status" color="text.secondary" sx={{ alignSelf: "center" }}>
            {busy ? "Confirmando giro…" : dirty && !dataCreateSummary && !dataModifySummary
              ? "Cambios pendientes de guardar" : ""}
          </Typography>

    <Button
  variant="contained"
  color="primary"
  size="large"
  onClick={handleButtonClick}
  disabled={disabled}
  sx={{
    height: "2.6rem",
    backgroundColor: (dataCreateSummary || dataModifySummary) ? "#4caf50" : "#488B8F",
    border: "1.4px solid",
    borderColor: (dataCreateSummary || dataModifySummary) ? "#4caf50" : "#5EA3A3",
    borderRadius: "4px",
    "&:hover": {
      backgroundColor: (dataCreateSummary || dataModifySummary) ? "#4caf50" : 
                     (isOperationExists && option === "register") ? "#cccccc" : "#5EA3A3", // Manejar hover cuando está deshabilitado por existencia
    },
    "&:disabled": {
      backgroundColor: (dataCreateSummary || dataModifySummary) ? "#4caf50" : "#cccccc",
      borderColor: (dataCreateSummary || dataModifySummary) ? "#4caf50" : "#999999",
      cursor: (dataCreateSummary || dataModifySummary) ? "default" : "not-allowed"
    }
  }}
>
  {(loadingCreateSummary || loadingModifySummary) ? (
    <>
      <CircularProgress size={16} color="inherit" sx={{ mr: 1 }} />
      <Typography
        letterSpacing={0}
        fontSize="80%"
        fontWeight="bold"
        color="#FFFFFF"
      >
        GUARDANDO...
      </Typography>
    </>
  ) : (
    <>
      <Typography
        letterSpacing={0}
        fontSize="80%"
        fontWeight="bold"
        color="#FFFFFF"
      >
        {(dataCreateSummary || dataModifySummary) 
          ? "GUARDADO" 
          : (isOperationExists && option === "register") 
            ? "RESUMEN EXISTE"  // Texto diferente cuando ya existe
            : option === "modify" ? "MODIFICAR" : "GUARDAR"}
      </Typography>
      <i
        className="fa-regular fa-floppy-disk"
        style={{ 
          color: "#FFFFFF", 
          marginLeft: "0.5rem",
          // Ocultar icono cuando ya está guardado o cuando existe resumen
          display: (dataCreateSummary || dataModifySummary || (isOperationExists && option === "register")) 
            ? "none" 
            : "inline-block"
        }}
      ></i>
    </>
  )}
</Button>
        </Box>
        <Box marginBottom={3}>
          <Typography
            letterSpacing={0}
            fontSize="1.7vw"
            fontWeight="regular"
            color="#488B8F"
          >
            Resumen de Negociación
          </Typography>
        </Box>
      </Box>
      <Box display="flex" flexDirection="column" sx={{ ...scrollSx }}>
        <Box display="flex" flexDirection="column">
          <Box
            display="grid"
            gridTemplateColumns="1fr 1fr 1fr 1fr"
            gridTemplateRows="1fr 1fr"
            gap={2}
            width="90%"
          >
<Box display="flex" flexDirection="column">


<Box display="flex" flexDirection="column">
  <InputTitles marginBottom={1}>N° operación</InputTitles>
  <TextField 
    id="opId"
    placeholder="# OP"
    variant="outlined"
    size="small"
    type="number"
    onChange={handleOpIdChange}
    disabled={option === "modify" || busy || (Boolean(data) && dirty)}
    value={OpID}
    onKeyDown={(e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleOpEntered(e);
      }
    }}
    onWheel={(e) => e.target.blur()}
    sx={{
      color: "#333333",
      width: "35%",
      "& .MuiOutlinedInput-root": {
        borderRadius: "4px",
        backgroundColor: option === "modify" ? "#E8E8E8" : "#F5F5F5",
        "& fieldset": {
          borderColor: "#5C9E9F",
        },
        "&:hover fieldset": {
          borderColor: "#5C9E9F",
        },
        "&.Mui-focused fieldset": {
          borderColor: "#5C9E9F",
        },
      },
      "input::-webkit-outer-spin-button": {
        WebkitAppearance: "none",
        margin: 0,
      },
      "input::-webkit-inner-spin-button": {
        WebkitAppearance: "none",
        margin: 0,
      },
    }}
  />
</Box>

</Box>
            <TitleModal
              open={open[0]}
              handleClose={handleClose}
              containerSx={{
                width: "50%",
                height: "max-content",
              }}
              title={open[1] ? "Modificar descuento" : "Registrar descuento"}
            >
              <Box
                display="flex"
                flexDirection="column"
                mt={5}
                sx={{ ...scrollSx }}
                height="50vh"
              >
                <form onSubmit={formik.handleSubmit}>
                  <Box display="flex" flexDirection="column">
                    <Box
                      display="flex"
                      mb={4}
                      flexDirection="row"
                      position="relative"
                      justifyContent="center"
                    >
                      <Box width="17vw">
                        <InputTitles>Fecha</InputTitles>
                        <LocalizationProvider dateAdapter={AdapterDayjs}>
                          <DesktopDatePicker
                            value={formik.values.date}
                            onChange={formik.handleChange}
                            renderInput={(params) => (
                              <MuiTextField
                                id="date"
                                placeholder="Ingresa la fecha"
                                name="date"
                                type="date"
                                variant="standard"
                                margin="normal"
                                fullWidth
                                value={formik.values.date}
                                InputProps={{
                                  disableUnderline: true,
                                  sx: {
                                    marginTop: "-5px",
                                  },
                                }}
                                onChange={formik.handleChange}
                                error={
                                  formik.touched.date &&
                                  Boolean(formik.errors.date)
                                }
                                sx={
                                  formik.touched.date &&
                                  Boolean(formik.errors.date)
                                    ? {
                                        border: "1.4px solid #E6643180",
                                      }
                                    : null
                                }
                              />
                            )}
                            components={{
                              OpenPickerIcon: () => (
                                <Box color="#5EA3A3" width={24} height={24}>
                                  <i className="far fa-xs fa-calendar-range" />
                                </Box>
                              ),
                            }}
                          />
                        </LocalizationProvider>
                        <HelperText>
                          {formik.touched.date && formik.errors.date}
                        </HelperText>
                      </Box>
                      <Box ml={5} width="17vw">
                        <InputTitles>No. Operación Asociada</InputTitles>
                        <MuiTextField
                          id="opId"
                          name="opId"
                          type="text"
                          variant="standard"
                          margin="normal"
                          fullWidth
                          value={OpID}
                          disabled
                          InputProps={{
                            disableUnderline: true,
                            sx: {
                              marginTop: "-5px",
                            },
                          }}
                        />
                      </Box>
                    </Box>
                    <Box
                      display="flex"
                      mb={4}
                      flexDirection="row"
                      position="relative"
                      justifyContent="center"
                    >
                      <Box width="calc(34vw + 2.5em)">
                        <InputTitles>Descripción</InputTitles>
                        <MuiTextField
                          id="description"
                          name="description"
                          type="text"
                          variant="standard"
                          fullWidth
                          margin="normal"
                          value={formik.values.description}
                          InputProps={{
                            disableUnderline: true,
                            sx: {
                              marginTop: "-5px",
                            },
                          }}
                          onChange={formik.handleChange}
                          error={
                            formik.touched.description &&
                            Boolean(formik.errors.description)
                          }
                          sx={
                            formik.touched.description &&
                            Boolean(formik.errors.description)
                              ? { border: "1.4px solid #E6643180" }
                              : null
                          }
                        />

                        <HelperText>
                          {formik.touched.description &&
                            formik.errors.description}
                        </HelperText>
                      </Box>
                    </Box>
                    <Box
                      display="flex"
                      mb={4}
                      flexDirection="row"
                      position="relative"
                      justifyContent="center"
                    >
                      <Box width="17vw">
                        <InputTitles mb={2}>Monto</InputTitles>
                        <BaseField
                          sx={{
                            width: "18vw",

                            backgroundColor: "#F5F5F5",
                            "input::-webkit-outer-spin-button": {
                              WebkitAppearance: "none",
                              margin: 0,
                            },
                            "input::-webkit-inner-spin-button": {
                              WebkitAppearance: "none",
                              margin: 0,
                            },
                          }}
                          id="amount"
                          name="amount"
                          isMasked
                          thousandSeparator="."
                          decimalSeparator=","
                          decimalScale={0}
                          allowNegative={true}
                          error={
                            formik.touched.amount &&
                            Boolean(formik.errors.amount)
                          }
                          value={formik.values.amount}
                          onChangeMasked={(values) => {
                            formik.setFieldValue("amount", values.floatValue);
                          }}
                        />
                        <HelperText>
                          {formik.touched.amount && formik.errors.amount}
                        </HelperText>
                      </Box>
                      <ClientSelect formik={formik} customer={"Cliente"} />
                    </Box>
                    <Box
                      display="flex"
                      mb={4}
                      flexDirection="row"
                      position="relative"
                      justifyContent="center"
                    >
                      <Box position="relative">
                        <Box width="17vw">
                          <EgressSelect formik={formik} />
                        </Box>
                      </Box>
                      <Box ml={5} position="relative">
                        <Box width="17vw">
                          <AccountingAccountSelect formik={formik} />
                        </Box>
                      </Box>
                    </Box>
                  </Box>
                  <Box
                    sx={{
                      display: "flex",
                      flexDirection: "row",

                      justifyContent: "center",
                    }}
                  >
                    <Box>
                      <MuiButton
                        type="submit"
                        disabled={formik.isSubmitting}
                        sx={{
                          mb: 2,
                          boxShadow: "none",
                          borderRadius: "4px",
                        }}
                      >
                        <Typography fontSize="90%" fontWeight="bold">
                          {open[1] ? "Modificar" : "Registrar"}
                        </Typography>
                        <Typography
                          fontFamily="icomoon"
                          sx={{
                            color: "#fff",
                            ml: 2,
                            fontSize: "medium",
                          }}
                        >
                          &#xe91f;
                        </Typography>
                      </MuiButton>
                    </Box>
                  </Box>
                </form>
              </Box>
            </TitleModal>
            <TitleModal
              open={open2[0]}
              handleClose={handleClose2}
              containerSx={{
                width: "50%",
                height: "max-content",
              }}
              title={
                open2[1] === "edit" ? "Modificar giro-emisor" : "Registrar giro-emisor"
              }
            >
              <Box
                display="flex"
                flexDirection="column"
                mt={5}
                sx={{ ...scrollSx }}
                height="50vh"
                alignItems="center"
              >
                <form onSubmit={formik2.handleSubmit}>
                  {activeStep === 0 && (
                    <Box
                      display="flex"
                      flexDirection="column"
                      alignItems="center"
                    >
                      <Box
                        display="flex"
                        mb={6}
                        flexDirection="row"
                        position="relative"
                      >
                        <ClientSelect1 formik={formik2} customer={"Cliente"} />
                        <Box ml={5} width="17vw">
                          <InputTitles>Fecha</InputTitles>
                          <LocalizationProvider dateAdapter={AdapterDayjs}>
                            <DesktopDatePicker
                              label="Date desktop"
                              inputFormat="MM/DD/YYYY"
                              value={valueD}
                              onChange={handleChange}
                              renderInput={(params) => (
                                <MuiTextField
                                  id="date"
                                  placeholder="Ingresa la fecha"
                                  name="date"
                                  type="date"
                                  variant="standard"
                                  margin="normal"
                                  fullWidth
                                  value={formik2.values.date}
                                  InputProps={{
                                    disableUnderline: true,
                                    sx: {
                                      marginTop: "-5px",
                                    },
                                  }}
                                  onChange={formik2.handleChange}
                                  error={
                                    formik2.touched.date &&
                                    Boolean(formik2.errors.date)
                                  }
                                  sx={
                                    formik2.touched.date &&
                                    Boolean(formik2.errors.date)
                                      ? { border: "1.4px solid #E6643180" }
                                      : null
                                  }
                                />
                              )}
                            />
                          </LocalizationProvider>

                          <HelperText>
                            {formik2.touched.date && formik2.errors.date}
                          </HelperText>
                        </Box>
                      </Box>
                      <Box
                        display="flex"
                        flexDirection="row"
                        alignItems="center"
                      >
                        <Box width="17vw">
                          <InputTitles mb={1}>Monto operación</InputTitles>
                          <BaseField
                            sx={{
                              width: "17vw",
                              backgroundColor: "#F5F5F5",
                              "input::-webkit-outer-spin-button": {
                                WebkitAppearance: "none",
                                margin: 0,
                              },
                              "input::-webkit-inner-spin-button": {
                                WebkitAppearance: "none",
                                margin: 0,
                              },
                            }}
                            id="amount"
                            name="amount"
                            isMasked
                            thousandSeparator="."
                            decimalSeparator=","
                            decimalScale={0}
                            allowNegative={false}
                            error={
                              formik2.touched.amount &&
                              Boolean(formik2.errors.amount)
                            }
                            value={formik2.values.amount}
                            onChangeMasked={(values) => {
                              formik2.setFieldValue(
                                "amount",
                                values.floatValue
                              );
                            }}
                            placeholder="Ingresa monto de operación"
                          />

                          <HelperText>
                            {formik2.touched.amount && formik2.errors.amount}
                          </HelperText>
                        </Box>
                        <TextField label="Operación" value={opIdSelected || ""} disabled />
                      </Box>
                    </Box>
                  )}
                  {activeStep === 1 && (
                    <Box
                      display="flex"
                      flexDirection="column"
                      alignItems="center"
                    >
                      <Box
                        display="flex"
                        mb={6}
                        flexDirection="row"
                        position="relative"
                      >
                        <Box mb={4} width="17vw">
                          <InputTitles>Beneficiario</InputTitles>
                          <MuiTextField
                            id="beneficiary"
                            placeholder="Ingresa el beneficiario"
                            name="beneficiary"
                            type="text"
                            variant="standard"
                            margin="normal"
                            fullWidth
                            value={formik2.values.beneficiary}
                            InputProps={{
                              disableUnderline: true,
                              sx: {
                                marginTop: "-5px",
                              },
                            }}
                            onChange={formik2.handleChange}
                            error={
                              formik2.touched.beneficiary &&
                              Boolean(formik2.errors.beneficiary)
                            }
                            sx={
                              formik2.touched.beneficiary &&
                              Boolean(formik2.errors.beneficiary)
                                ? { border: "1.4px solid #E6643180" }
                                : null
                            }
                          />
                          <HelperText>
                            {formik2.touched.beneficiary &&
                              formik2.errors.beneficiary}
                          </HelperText>
                        </Box>
                        <Box ml={5} position="relative">
                          <Box width="17vw">
                            <BankSelect formik={formik2} />
                          </Box>
                        </Box>
                      </Box>
                      <Box
                        display="flex"
                        mb={6}
                        flexDirection="row"
                        position="relative"
                      >
                        <Box mb={4} position="relative">
                          <Box width="17vw">
                            <AccountTypeSelect formik={formik2} />
                          </Box>
                        </Box>
                        <Box ml={5} width="17vw">
                          <InputTitles>Número de cuenta</InputTitles>
                          <MuiTextField
                            id="accountNumber"
                            placeholder="Ingresa el número de cuenta"
                            name="accountNumber"
                            type="text"
                            variant="standard"
                            margin="normal"
                            fullWidth
                            value={formik2.values.accountNumber}
                            InputProps={{
                              disableUnderline: true,
                              sx: {
                                marginTop: "-5px",
                              },
                            }}
                            onChange={formik2.handleChange}
                            error={
                              formik2.touched.accountNumber &&
                              Boolean(formik2.errors.accountNumber)
                            }
                            sx={
                              formik2.touched.accountNumber &&
                              Boolean(formik2.errors.accountNumber)
                                ? { border: "1.4px solid #E6643180" }
                                : null
                            }
                          />
                          <HelperText>
                            {formik2.touched.accountNumber &&
                              formik2.errors.accountNumber}
                          </HelperText>
                        </Box>
                      </Box>
                    </Box>
                  )}
                  {activeStep === 2 && (
                    <Box
                      display="flex"
                      flexDirection="column"
                      alignItems="center"
                    >
                      <Box
                        display="flex"
                        mb={6}
                        flexDirection="row"
                        position="relative"
                      >
                        <Box mb={4} position="relative">
                          <Box width="17vw">
                            <EgressSelect1 formik={formik2} />
                          </Box>
                        </Box>
                        <Box ml={5} position="relative">
                          <Box width="17vw">
                            <AccountingAccountSelect1 formik={formik2} />
                          </Box>
                        </Box>
                      </Box>
                      <Box display="flex" flexDirection="row">
                        <Box mb={4} width="calc(34vw + 3%)">
                          <InputTitles>Observaciones</InputTitles>
                          <MuiTextField
                            id="observations"
                            placeholder="Ingresa una observación"
                            name="observations"
                            type="text"
                            variant="standard"
                            margin="normal"
                            fullWidth
                            value={formik2.values.observations}
                            InputProps={{
                              disableUnderline: true,
                              sx: {
                                marginTop: "-5px",
                              },
                            }}
                            onChange={formik2.handleChange}
                            error={
                              formik2.touched.observations &&
                              Boolean(formik2.errors.observations)
                            }
                            sx={
                              formik2.touched.observations &&
                              Boolean(formik2.errors.observations)
                                ? { border: "1.4px solid #E6643180" }
                                : null
                            }
                          />
                          <HelperText>
                            {formik2.touched.observations &&
                              formik2.errors.observations}
                          </HelperText>
                        </Box>
                      </Box>
                    </Box>
                  )}
                </form>

                <Box
                  sx={{
                    display: "flex",
                    flexDirection: "row",
                    width: "calc(34vw + 4rem)",
                    justifyContent: "space-between",
                  }}
                >
                  <Box>
                    <MuiButton
                      variant="standard"
                      disabled={busy || activeStep === 0}
                      onClick={handleBack}
                      sx={{
                        mb: 2,
                        boxShadow: "none",
                        borderRadius: "4px",
                        "&:disabled": {
                          color: "#999999",
                          backgroundColor: "#CECECE",
                        },
                      }}
                    >
                      <Typography
                        fontFamily="icomoon"
                        sx={{
                          color: "#fff",
                          mr: 2,
                          fontSize: "medium",
                          transform: "rotate(180deg)",
                        }}
                      >
                        &#xe91f;
                      </Typography>
                      <Typography fontSize="90%" fontWeight="bold">
                        Atrás
                      </Typography>
                    </MuiButton>
                  </Box>
                  <Box flexGrow={1} />
                  <Box>
                    {activeStep === steps.length - 1 ? (
                      <MuiButton
                        type="button"
                        onClick={formik2.handleSubmit}
                        disabled={busy || formik2.isSubmitting}
                        sx={{
                          mb: 2,
                          boxShadow: "none",
                          borderRadius: "4px",
                        }}
                      >
                        <Typography fontSize="90%" fontWeight="bold">
                          {open2[1] === "edit" ? "Modificar" : "Registrar"}
                        </Typography>
                        <Typography
                          fontFamily="icomoon"
                          sx={{
                            color: "#fff",
                            ml: 2,
                            fontSize: "medium",
                          }}
                        >
                          &#xe91f;
                        </Typography>
                      </MuiButton>
                    ) : (
                      <MuiButton
                        onClick={handleNext}
                        sx={{
                          mb: 2,
                          boxShadow: "none",
                          borderRadius: "4px",
                        }}
                      >
                        <Typography
                          fontSize="90%"
                          fontWeight="bold"
                          color="#fff"
                        >
                          Siguiente
                        </Typography>

                        <Typography
                          fontFamily="icomoon"
                          sx={{
                            color: "#fff",
                            ml: 2,
                            fontSize: "medium",
                          }}
                        >
                          &#xe91f;
                        </Typography>
                      </MuiButton>
                    )}
                  </Box>
                </Box>
              </Box>
            </TitleModal>
            <TitleModal
              open={open3}
              handleClose={handleClose3}
              containerSx={{
                width: "50%",
                height: "max-content",
              }}
              title={"Reporte de compra"}
            >
              <Box
                display="flex"
                flexDirection="column"
                mt={5}
                sx={{ ...scrollSx }}
                height="50vh"
                alignItems="center"
              >
                {dataPurchaseOrder && dataPurchaseOrder?.pdf && (
                  <iframe
                    src={`data:application/pdf;base64,${dataPurchaseOrder?.pdf}`}
                    width="100%"
                    height="100%"
                  />
                )}
              </Box>
            </TitleModal>
            <Box display="flex" flexDirection="column">
              <InputTitles marginBottom={1}>Emisor</InputTitles>
              <CustomTooltip
                title={data?.data?.emitter?.name}
                arrow
                placement="bottom-start"
                TransitionComponent={Fade}
                PopperProps={{
                  modifiers: [
                    {
                      name: "offset",
                      options: {
                        offset: [0, -10],
                      },
                    },
                  ],
                }}
              >
                <Typography
                  letterSpacing={0}
                  fontSize="100%"
                  fontWeight="medium"
                  color="#333333"
                >
                  {data?.data?.emitter?.name?.length > 20
                    ? data?.data?.emitter?.name?.substring(0, 20) + "..."
                    : data?.data?.emitter?.name}
                </Typography>
              </CustomTooltip>
            </Box>
            <Box display="flex" flexDirection="column">
              <InputTitles marginBottom={1}>
                {data?.data?.emitter?.typeDocument}
              </InputTitles>
              <Typography
                letterSpacing={0}
                fontSize="100%"
                fontWeight="medium"
                color="#333333"
              >
                {data?.data?.emitter?.document}
              </Typography>
            </Box>

            <Box display="flex" flexDirection="column">
              <InputTitles marginBottom={1}>Fecha</InputTitles>
              <Box borderRadius="4px">
                <InputTitles
                  sx={{
                    borderRadius: "4px",
                    border: "1.4px solid #63595C",
                    padding: "4px 8px",
                  }}
                >
                  {moment(currentSummary?.date || operation?.opDate).format("DD/MM/YYYY")}
                </InputTitles>
              </Box>
            </Box>

            <Box display="flex" flexDirection="column">
              <InputTitles marginBottom={1}>Título Negociado</InputTitles>
              <Typography
                letterSpacing={0}
                fontSize="100%"
                fontWeight="medium"
                color="#333333"
                noWrap
              >
                Facturas
              </Typography>
            </Box>
            <Box display="flex" flexDirection="column">
              <InputTitles marginBottom={1}>Pagador</InputTitles>
              <CustomTooltip
                title={data?.data?.payer?.name}
                arrow
                placement="bottom-start"
                TransitionComponent={Fade}
                PopperProps={{
                  modifiers: [
                    {
                      name: "offset",
                      options: {
                        offset: [0, -10],
                      },
                    },
                  ],
                }}
              >
                <Typography
                  letterSpacing={0}
                  fontSize="100%"
                  fontWeight="medium"
                  color="#333333"
                >
                  {data?.data?.payer?.name?.length > 20
                    ? data?.data?.payer?.name?.substring(0, 20) + "..."
                    : data?.data?.payer?.name}
                </Typography>
              </CustomTooltip>
            </Box>
            <Box display="flex" flexDirection="column">
              <InputTitles marginBottom={1}>
                {data?.data?.payer?.typeDocument}
              </InputTitles>
              <Typography
                letterSpacing={0}
                fontSize="100%"
                fontWeight="medium"
                color="#333333"
              >
                {data?.data?.payer?.document}
              </Typography>
            </Box>
          </Box>
        </Box>
        <Box display="flex" flexDirection="column" marginTop={6} width="90%">
          <Box
            display="flex"
            flexDirection="row"
            justifyContent="space-between"
          >
            <InputTitles marginBottom={3}>Valor Futuro</InputTitles>
            <InputTitles marginBottom={3}>
              <ValueFormat
                prefix="$ "
                value={operation?.futureValue || ""}
              />
            </InputTitles>
          </Box>
          <Box
            display="flex"
            flexDirection="row"
            justifyContent="space-between"
          >
            <InputTitles marginBottom={3}>% a descontar</InputTitles>
            <InputTitles
              marginBottom={3}
              sx={{
                color:
                  typeof operation?.payedPercent === "string"
                    ? "#488B8F"
                    : "#63595C",
                cursor:
                  typeof operation?.discountedDays === "string"
                    ? "pointer"
                    : null,
              }}
              onClick={
                typeof operation?.discountedDays === "string"
                  ? handlePurchaseOrderClick
                  : null
              }
            >
              {data?.data ? operation?.payedPercent : ""}
            </InputTitles>
          </Box>

          <Box
            display="flex"
            flexDirection="row"
            justifyContent="space-between"
          >
            <InputTitles marginBottom={3}>Valor a descontar</InputTitles>
            <InputTitles marginBottom={3}>
              <ValueFormat
                prefix="$ "
                value={operation?.valueToDiscount || ""}
              />
            </InputTitles>
          </Box>
          <Box
            display="flex"
            flexDirection="row"
            justifyContent="space-between"
          >
            <InputTitles marginBottom={3}>Tasa de descuento</InputTitles>
            <InputTitles marginBottom={3}>
              <ValueFormat value={operation?.discountTax || ""} /> %
            </InputTitles>
          </Box>
          <Box
            display="flex"
            flexDirection="row"
            justifyContent="space-between"
          >
            <InputTitles marginBottom={3}>DÍAS DESCONTADOS</InputTitles>
            <InputTitles
              marginBottom={3}
              sx={{
                color:
                  typeof operation?.discountedDays === "string"
                    ? "#488B8F"
                    : "#63595C",
                cursor:
                  typeof operation?.discountedDays === "string"
                    ? "pointer"
                    : null,
              }}
              onClick={
                typeof operation?.discountedDays === "string"
                  ? handlePurchaseOrderClick
                  : null
              }
            >
              {data?.data ? operation?.discountedDays : ""}
            </InputTitles>
          </Box>
          <Box
            display="flex"
            flexDirection="row"
            justifyContent="space-between"
          >
            <InputTitles marginBottom={3}>
              VALOR DESCUENTO SMART EVOLUTION
            </InputTitles>
            <InputTitles marginBottom={3}>
              <ValueFormat
                prefix="$ "
                value={operation?.SMDiscount || ""}
              />
            </InputTitles>
          </Box>
          <Box
            display="flex"
            flexDirection="row"
            justifyContent="space-between"
          >
            <InputTitles marginBottom={3}>
              VALOR VENTA INVERSIONISTAS
            </InputTitles>
            <InputTitles marginBottom={3}>
              <ValueFormat
                prefix="$ "
                value={operation?.investorValue || ""}
              />
            </InputTitles>
          </Box>
          <Box width="100%">
            <Divider
              sx={{
                borderBottomWidth: "1.4px",
                borderColor: "#575757",
                opacity: "0.5",
              }}
            />
          </Box>
          <Box
            display="flex"
            flexDirection="row"
            justifyContent="space-between"
            mt={3}
          >
            <InputTitles marginBottom={3}>
              DESCUENTO PRONTO PAGO PARA INVERSIONISTAS
            </InputTitles>
            <InputTitles marginBottom={3}>
              <ValueFormat
                prefix="$ "
                value={operation?.investorDiscount || ""}
              />
            </InputTitles>
          </Box>
          <Box
            display="flex"
            flexDirection="row"
            justifyContent="space-between"
          >
            <InputTitles marginBottom={3}>
              VALOR COMISIÓN MESA ANTES DE IMPUESTOS
            </InputTitles>
            <InputTitles marginBottom={3}>
              <ValueFormat
                prefix="$ "
                value={operation?.commissionValueBeforeTaxes || ""}
              />
            </InputTitles>
          </Box>
          <Box
            display="flex"
            flexDirection="row"
            justifyContent="space-between"
          >
            <InputTitles marginBottom={3}>
              COSTO OPERACIÓN (DESCUENTO PRONTO PAGO + COMISIÓN)
            </InputTitles>
            <InputTitles marginBottom={3}>
              <ValueFormat
                prefix="$ "
                value={operation?.operationValue || ""}
              />
            </InputTitles>
          </Box>
          <Box width="100%">
            <Divider
              sx={{
                borderBottomWidth: "1.4px",
                borderColor: "#575757",
                opacity: "0.5",
              }}
            />
          </Box>
          <Box
            display="flex"
            flexDirection="row"
            justifyContent="space-between"
            mt={3}
          >
            <InputTitles marginBottom={3}>Comisión mesa</InputTitles>
            <InputTitles marginBottom={3}>
              <ValueFormat
                prefix="$ "
                value={operation?.tableCommission || ""}
              />
            </InputTitles>
          </Box>
          <Box
            display="flex"
            flexDirection="row"
            justifyContent="space-between"
          >
            <InputTitles marginBottom={3}>IVA</InputTitles>
            <InputTitles marginBottom={3}>
              <ValueFormat
                prefix="$ "
                value={operation?.iva || ""}
              />
            </InputTitles>
          </Box>
          <Box
            display="flex"
            flexDirection="row"
            justifyContent="space-between"
          >
            <InputTitles marginBottom={3}>Retención IVA</InputTitles>
            <InputTitles marginBottom={3}>
              {operation?.retIva === 0 ? (
                "0"
              ) : (
                <ValueFormat
                  prefix="$ "
                  value={operation?.retIva || ""}
                />
              )}
            </InputTitles>
          </Box>
          <Box
            display="flex"
            flexDirection="row"
            justifyContent="space-between"
          >
            <InputTitles marginBottom={3}>RETENCIÓN EN LA FUENTE</InputTitles>
            <InputTitles marginBottom={3}>
              <ValueFormat
                prefix="$ "
                value={operation?.retFte || ""}
              />
            </InputTitles>
          </Box>
          <Box
            display="flex"
            flexDirection="row"
            justifyContent="space-between"
          >
            <InputTitles marginBottom={3}>ICA</InputTitles>
            <InputTitles marginBottom={3}>
              {operation?.retIca === 0 ? (
                "0"
              ) : (
                <ValueFormat
                  prefix="$ "
                  value={operation?.retIca || ""}
                />
              )}
            </InputTitles>
          </Box>
          <Box display="flex" flexDirection="row" width="100%">
            <Box>
              <InputTitles marginBottom={10}>Valor Factura</InputTitles>
            </Box>
            <Box flexGrow={1} />
            <Box
              display="flex"
              flexDirection="row"
              justifyContent="flex-end"
              alignItems="center"
              mb={10}
            >

<Box display="flex" alignItems="center" gap={1}>
  <Typography 
    sx={{ 
      color: "#63595C", 
      fontWeight: "bold",
      fontSize: "14px"
    }}
  >
    FE-
  </Typography>
  <TextField
    id="billId"
    variant="outlined"
    size="small"
    type="text"
    value={billId}
    disabled={disabled}
    onChange={(e) => {
      // Permitir letras, números y algunos caracteres especiales comunes
      // Remover solo caracteres no deseados, mantener alfanumérico y guiones
      const value = e.target.value.toUpperCase()
        .replace(/[^A-Z0-9\-_]/g, ''); // Solo permite letras, números, guiones y guiones bajos
      setBillId(value.replace(/^FE-/, ""));
    }}
    placeholder="Número de factura"
    sx={{
      color: "#333333",
      width: "200px", // Un poco más ancho para texto alfanumérico
      "& .MuiOutlinedInput-root": {
        borderRadius: "4px",
        backgroundColor: "transparent",
        "& fieldset": {
          borderColor: "#63595C",
        },
        "&:hover fieldset": {
          borderColor: "#63595C",
        },
        "&.Mui-focused fieldset": {
          borderColor: "#63595C",
        },
      },
    }}
  />
</Box>
              <InputTitles ml={2}>
                <ValueFormat
                  prefix="$ "
                  value={operation?.billValue || ""}
                />
              </InputTitles>
            </Box>
          </Box>
          <Box width="100%">
            <Divider
              sx={{
                borderBottomWidth: "1.4px",
                borderColor: "#575757",
                opacity: "0.5",
              }}
            />
          </Box>
          <Box
            display="flex"
            flexDirection="row"
            justifyContent="space-between"
            mt={5}
            mb={5}
          >
            <InputTitles sx={{ color: "#488B8F" }}>
              DETALLE DE SALDOS PENDIENTES,<br></br>COMPENSACIONES Y DESCUENTOS
            </InputTitles>
            <Box display="flex" flexDirection="row">
              <Button
                onClick={() => handleOpen("add")}
                variant="standard"
                startIcon={<i className="far fa-circle-plus" />}
                disabled={disabled}
                sx={{
                  color: "#5EA3A3",
                  backgroundColor: "#5EA3A31A",
                  borderRadius: "4px",
                  width: "14vw",
                  boxShadow: "none",
                  textTransform: "none",
                  fontWeight: "600",
                  "& .MuiButton-startIcon i": {
                    fontSize: "16px",
                  },
                }}
              >
                Agregar nuevo
              </Button>
            </Box>
          </Box>
          <Typography variant="body2" color="text.secondary" mb={2}>
            Los cambios en descuentos se confirman al guardar el resumen.
          </Typography>
          {PendingAccounts.length > 0 ? (
            <Box display="flex" flexDirection="column" width="100%" mb={5}>
              <Box display="flex" flexDirection="row" width="100%">
                <InputTitles width="60%">Descripción</InputTitles>
                <InputTitles width="20%">Fecha</InputTitles>
                <InputTitles width="20%">Monto</InputTitles>
              </Box>
              {PendingAccounts.map((item) => (
                <Box display="flex" flexDirection="row" mt={3} key={item.id || item.clientKey}>
                  <CustomTooltip
                    title={item.description}
                    arrow
                    placement="bottom-start"
                    TransitionComponent={Fade}
                    PopperProps={{
                      modifiers: [
                        {
                          name: "offset",
                          options: {
                            offset: [0, -10],
                          },
                        },
                      ],
                    }}
                  >
                    <Typography
                      letterSpacing={0}
                      fontSize="100%"
                      fontWeight="medium"
                      color="#333333"
                      width="60%"
                    >
                      {item.description?.length > 50
                        ? item.description.substring(0, 50) + "..."
                        : item.description}
                    </Typography>
                  </CustomTooltip>
                  <Typography
                    letterSpacing={0}
                    fontSize="100%"
                    fontWeight="medium"
                    color="#333333"
                    width="15%"
                  >
                    {moment(item.date).format("DD/MM/YYYY")}
                  </Typography>
                  <Typography
                    letterSpacing={0}
                    fontSize="100%"
                    fontWeight="medium"
                    color="#333333"
                    width="15%"
                  >
                    <ValueFormat prefix="$ " value={item.amount} />
                  </Typography>
                  <IconButton
                    sx={{ color: "#5EA3A3" }}
                    disabled={disabled}
                    aria-label={"Editar descuento " + item.description}
                    onClick={() => handleEditPendingClick(item)}
                  >
                    <i className="far fa-pen-to-square" />
                  </IconButton>
                  <IconButton
                    sx={{ color: "#5EA3A3" }}
                    aria-label={"Anular descuento " + item.description}
                    disabled={disabled}
                    onClick={() => handleOpen5(item)}
                  >
                    <i className="far fa-trash" />
                  </IconButton>
                </Box>
              ))}
            </Box>
          ) : null}
          <Box width="100%">
            <Divider
              sx={{
                borderBottomWidth: "1.4px",
                borderColor: "#575757",
                opacity: "0.5",
              }}
            />
          </Box>
          <Box
            display="flex"
            flexDirection="row"
            justifyContent="space-between"
            mt={5}
            mb={5}
          >
            <InputTitles sx={{ color: "#488B8F" }}>
              CONSIGNACIONES DE LA <br></br>OPERACIÓN
            </InputTitles>
            <Box display="flex" flexDirection="row">
              <Button
                onClick={handleOpen2}
                variant="standard"
                startIcon={<i className="far fa-circle-plus" />}
                disabled={disabled || currentSummary?.hasDetail === false}
                sx={{
                  color: "#5EA3A3",
                  backgroundColor: "#5EA3A31A",
                  borderRadius: "4px",
                  width: "14vw",
                  boxShadow: "none",
                  textTransform: "none",
                  fontWeight: "600",
                  "& .MuiButton-startIcon i": {
                    fontSize: "16px",
                  },
                }}
              >
                Agregar nuevo
              </Button>
            </Box>
          </Box>
          <Typography variant="body2" color="text.secondary" mb={2}>
            {currentSummary?.hasDetail === false
              ? "No hay detalles de operación para asociar nuevos giros."
              : "Cada giro se guarda o anula al confirmar su formulario."}
          </Typography>
          {deposit?.length > 0 ? (
            <Box display="flex" flexDirection="column" width="100%" mb={5}>
              <Box display="flex" flexDirection="row" width="100%">
                <InputTitles width="30%">Beneficiario</InputTitles>
                <InputTitles width="30%">Cuenta Bancaria</InputTitles>
                <InputTitles width="15%">Fecha</InputTitles>
                <InputTitles width="15%">Monto</InputTitles>
              </Box>
              {deposit?.map((item) => (
                <Box display="flex" flexDirection="row" mt={3} key={item.id}>
                  <CustomTooltip
                    title={item.beneficiary}
                    arrow
                    placement="bottom-start"
                    TransitionComponent={Fade}
                    PopperProps={{
                      modifiers: [
                        {
                          name: "offset",
                          options: {
                            offset: [0, -10],
                          },
                        },
                      ],
                    }}
                  >
                    <Typography
                      letterSpacing={0}
                      fontSize="100%"
                      fontWeight="medium"
                      color="#333333"
                      width="30%"
                    >
                      {item.beneficiary?.length > 30
                        ? item.beneficiary.substring(0, 30) + "..."
                        : item.beneficiary}
                    </Typography>
                  </CustomTooltip>
                  <CustomTooltip
                    title={`${item.accountNumber} - ${item.bank.description}`}
                    arrow
                    placement="bottom-start"
                    TransitionComponent={Fade}
                    PopperProps={{
                      modifiers: [
                        {
                          name: "offset",
                          options: {
                            offset: [0, -10],
                          },
                        },
                      ],
                    }}
                  >
                    <Typography
                      letterSpacing={0}
                      fontSize="100%"
                      fontWeight="medium"
                      color="#333333"
                      width="30%"
                    >
                      {item.accountNumber.length +
                        item.bank.description.length >
                      30
                        ? item.accountNumber
                            .concat(" - ", item.bank.description)
                            .substring(0, 30) + "..."
                        : item.accountNumber.concat(
                            " - ",
                            item.bank.description
                          )}
                    </Typography>
                  </CustomTooltip>
                  <Typography
                    letterSpacing={0}
                    fontSize="100%"
                    fontWeight="medium"
                    color="#333333"
                    width="15%"
                  >
                    {moment(item.date).format("DD/MM/YYYY")}
                  </Typography>
                  <Typography
                    letterSpacing={0}
                    fontSize="100%"
                    fontWeight="medium"
                    color="#333333"
                    width="15%"
                  >
                    <ValueFormat prefix="$ " value={item.amount} />
                  </Typography>
                  <IconButton
                    sx={{ color: "#5EA3A3" }}
                    disabled={disabled}
                    aria-label={"Editar giro " + item.beneficiary}
                    onClick={() => handleEditDepositClick(item)}
                  >
                    <i className="far fa-pen-to-square" />
                  </IconButton>
                  <IconButton
                    sx={{ color: "#5EA3A3" }}
                    aria-label={"Anular giro " + item.beneficiary}
                    disabled={disabled}
                    onClick={() => handleOpen4(item)}
                  >
                    <i className="far fa-trash" />
                  </IconButton>
                </Box>
              ))}
              <Box
                display="flex"
                flexDirection="row"
                justifyContent="space-between"
                width="89%"
                mt={3}
              >
                <InputTitles>Total Consignaciones</InputTitles>
                <InputTitles sx={{ fontSize: "16px" }}>
                  <ValueFormat
                    prefix="$ "
                    value={
                      deposit?.reduce(
                        (acc, item) => acc + parseFloat(item.amount),
                        0
                      ) || 0
                    }
                  />
                </InputTitles>
              </Box>
            </Box>
          ) : null}

          <Box width="100%">
            <Divider
              sx={{
                borderBottomWidth: "1.4px",
                borderColor: "#575757",
                opacity: "0.5",
              }}
            />
          </Box>
          <Box
            display="flex"
            flexDirection="column"
            mt={7}
            mb={5}
            border="1.4px solid #63595C"
            borderRadius="4px"
            p={2}
          >
            <Box
              display="flex"
              flexDirection="row"
              justifyContent="space-between"
            >
              <Box display="flex" flexDirection="column" width="32%">
                <InputTitles>Total de descuentos</InputTitles>
                <Typography
                  letterSpacing={0}
                  fontSize="100%"
                  fontWeight="medium"
                  color="#57575780"
                  mt={2}
                  border="1.4px solid #5EA3A380"
                  borderRadius="4px"
                  p="6px"
                  bgcolor="#EFEFEF"
                >
                  {PendingAccounts.length > 0 ? (
                    <ValueFormat
                      prefix="$ "
                      value={discountTotal}
                    />
                  ) : (
                    <ValueFormat prefix="$ " value={0} />
                  )}
                </Typography>
              </Box>
              <Box display="flex" flexDirection="column" width="32%">
                <InputTitles>Ajuste manual</InputTitles>
                <BaseField
                  sx={{
                    width: "100%",
                    mt: 2,
                    backgroundColor: "#F5F5F5",
                    "input::-webkit-outer-spin-button": {
                      WebkitAppearance: "none",
                      margin: 0,
                    },
                    "input::-webkit-inner-spin-button": {
                      WebkitAppearance: "none",
                      margin: 0,
                    },
                  }}
                  id="amount"
                  name="amount"
                  isMasked
                  thousandSeparator="."
                  decimalSeparator=","
                  decimalScale={0}
                  allowNegative={true}
                  value={manualAdjustment}
                  disabled={disabled}
                  onChangeMasked={(values) => {
                    handleManualAdjustment(values.floatValue);
                  }}
                />
              </Box>
              <Box display="flex" flexDirection="column" width="32%">
                <InputTitles>Monto + Ajuste</InputTitles>
                <Typography
                  letterSpacing={0}
                  fontSize="100%"
                  fontWeight="medium"
                  color="#57575780"
                  mt={2}
                  border="1.4px solid #5EA3A380"
                  borderRadius="4px"
                  p="6px"
                  bgcolor="#EFEFEF"
                >
                  <ValueFormat prefix="$ " value={discountTotal + moneyValue(manualAdjustment)} />
                </Typography>
              </Box>
            </Box>
            <Box
              display="flex"
              flexDirection="row"
              justifyContent="space-between"
              mt={3}
            >
              <InputTitles>Total a desembolsar</InputTitles>
              <InputTitles sx={{ fontSize: "16px" }}>
                <ValueFormat
                  prefix="$ "
                  value={totalToDisburse}
                />
              </InputTitles>
            </Box>
            <Box
              display="flex"
              flexDirection="row"
              justifyContent="space-between"
              mt={3}
            >
              <InputTitles>Pendiente a desembolsar</InputTitles>
              <InputTitles sx={{ fontSize: "16px" }}>
                <ValueFormat
                  prefix="$ "
                  value={
                    pendingToDisburse
                  }
                />
              </InputTitles>
            </Box>
          </Box>
          <InputTitles>Observaciones</InputTitles>
          <TextField
            sx={{
              width: "100%",
              mt: 2,
              mb: 2,
              backgroundColor: "#F5F5F5",

              "& .MuiOutlinedInput-root": {
                borderRadius: "4px",
                backgroundColor: "#F5F5F5",
                "& fieldset": {
                  borderColor: "#5C9E9F",
                },
                "&:hover fieldset": {
                  borderColor: "#5C9E9F",
                },
                "&.Mui-focused fieldset": {
                  borderColor: "#5C9E9F",
                },
              },
            }}
            id="observationsSummary"
            name="observationsSummary"
            value={observations}
            disabled={disabled}
            onChange={handleObservations}
          />
        </Box>
      </Box>
      <ToastContainer
        position="top-right"
        autoClose={2000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
      />
      <Modal open={open4[0]} handleClose={handleClose4}>
        <Box
          display="flex"
          flexDirection="column"
          alignItems="center"
          justifyContent="center"
          height="100%"
          width="100%"
        >
          <Typography
            letterSpacing={0}
            fontSize="1vw"
            fontWeight="medium"
            color="#63595C"
          >
            ¿Deseas anular el giro de {open4[1]?.beneficiary}
          </Typography>

          <Typography
            letterSpacing={0}
            fontSize="1vw"
            fontWeight="medium"
            color="#63595C"
            mt={2}
          >
            por <ValueFormat prefix="$ " value={open4[1]?.amount || 0} />?
          </Typography>

          <Box
            display="flex"
            flexDirection="row"
            alignItems="center"
            justifyContent="center"
            mt={4}
          >
            <GreenButtonModal onClick={handleClose4}>Volver</GreenButtonModal>
            <RedButtonModal
              sx={{
                ml: 2,
              }}
              disabled={busy}
              onClick={() => handleDeleteDepositClick(open4[1])}
            >
              Anular
            </RedButtonModal>
          </Box>
        </Box>
      </Modal>
      <Modal open={open5[0]} handleClose={handleClose5}>
        <Box
          display="flex"
          flexDirection="column"
          alignItems="center"
          justifyContent="center"
          height="100%"
          width="100%"
        >
          <Typography
            letterSpacing={0}
            fontSize="1vw"
            fontWeight="medium"
            color="#63595C"
          >
            ¿Estás seguro que deseas
          </Typography>

          <Typography
            letterSpacing={0}
            fontSize="1vw"
            fontWeight="medium"
            color="#63595C"
            mt={2}
          >
            anular el descuento {open5[1]?.description}?
          </Typography>

          <Box
            display="flex"
            flexDirection="row"
            alignItems="center"
            justifyContent="center"
            mt={4}
          >
            <GreenButtonModal onClick={handleClose5}>Volver</GreenButtonModal>
            <RedButtonModal
              sx={{
                ml: 2,
              }}
              onClick={() => handleDeletePendingClick(open5[1])}
            >
              Anular
            </RedButtonModal>
          </Box>
        </Box>
      </Modal>


      <Dialog
  open={modalOpen}
  onClose={handleCloseModal}
  sx={{
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backdropFilter: "blur(3px)", // Efecto de desenfoque en el fondo
    bgcolor: "rgba(0, 0, 0, 0.5)", // Fondo semitransparente
    zIndex: 1500, // Asegura que el modal esté por encima de otros elementos
    "& .MuiDialog-paper": {
      width: "500px", // Ajusta el ancho del modal
      height: "260px", // Ajusta la altura del modal
     
    },
  }}
>
  {/* Ícono de cierre */}
  <CloseIcon
    onClick={handleCloseModal}
    sx={{
      position: "absolute",
      top: 10,
      right: 10,
      cursor: "pointer",
      color: "#488B8F",
      "&:hover": {
        color: "#5EA3A3",
      },
    }}
  />

  {/* Título */}
  <DialogTitle
    sx={{
      textAlign: "center",
      fontWeight: "bold",
      color: "#488B8F",
    }}
  >
    Resumen de Negociación
  </DialogTitle>
 {/* Línea divisora */}
 <Divider
    sx={{
      width: "95%", // Línea más ancha
      borderWidth: "0.5px", // Más gruesa
      borderColor: "#488B8F", // Color personalizado
      mx: "auto", // Centrar la línea horizontalmente
    }}
  />

  {/* Contenido */}
  <DialogContent sx={{ textAlign: "center" }}>
    <Typography variant="body1" sx={{ mb: 3, fontSize: "1rem", color: "#000" }}>
      El resumen de negociación para la operación <br /> <strong>{opIdSelected}</strong> ya existe.
    </Typography>

    {/* Botón */}
    <Box
      sx={{
        display: "flex",
        justifyContent: "center",
        gap: 2,
        mt: 6,
      }}
    >
      <Button
        variant="contained"
        color="primary"
        onClick={handleButtonGoToSummaryClick}
        sx={{
          width: "45%",
          bgcolor: "#488B8F",
          color: "#fff",
          "&:hover": {
            bgcolor: "#5EA3A3",
            
          },
        }}
      >
        Ir al Resumen
      </Button>
    </Box>
  </DialogContent>
</Dialog>


    </>
  );
};
