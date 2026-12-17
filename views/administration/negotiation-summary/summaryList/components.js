import AdvancedDateRangePicker from "@components/AdvancedDateRangePicker";
import { ListToolbar } from "@components/ListToolbar";
import { getAccessToken } from "@lib/auth/session";
import { useState } from "react";
import { useEffect,useRef } from "react";
import Axios from "axios";
import Link from "next/link";
import { debounce, set } from "lodash";
import { parseISO, parse, isValid } from 'date-fns';
import es from 'date-fns/locale/es';
import {
  Home as HomeIcon,

} from "@mui/icons-material";
import SearchIcon from '@mui/icons-material/Search'; // Importa el ícono de búsqueda
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import {
  Box,
  Button,
  Fade,
  Grid,
  Popover,
  IconButton,
  Typography,
  TextField,
  Tooltip,
} from "@mui/material";
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subWeeks, subMonths } from "date-fns";
import styled from "@emotion/styled";

import DateFormat from "@formats/DateFormat";
import ValueFormat from "@formats/ValueFormat";

import { useFetch } from "@hooks/useFetch";

import BackButton from "@styles/buttons/BackButton";
import CustomTooltip from "@styles/customTooltip";
import InputTitles from "@styles/inputTitles";
import CustomDataGrid from "@styles/tables";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import dayjs from 'dayjs';
import { GetSummaryList } from "./queries";
import { useWorkspaceWindows } from "@context/workspaceWindowContext";

import moment from "moment";
import { Breadcrumbs} from "@mui/material";
import NavigateNextIcon from "@mui/icons-material/NavigateNext";


const StyledButton = styled(Button)`
  color: #488b8f;
  border-color: #488b8f;
  text-transform: none;
  margin: 5px 0;
  &:hover {
    color: #fff;
    background-color: #3c7071;
    border-color: #488b8f;
  }
`;
const tableWrapperSx = {
  marginTop: 2,
  display: "flex",
  flexDirection: "column",
  width: "100%",
  height: "100%",
};

const StyledApplyButton = styled(Button)`
  background-color: #488b8f;
  color: #fff;
  text-transform: none;
  &:hover {
    background-color: #3c7071;
  }
`;

export const SummaryListComponent = () => {
  const columns = [
    {
      field: "NoOP",
      headerName: "NO. OP",
      minWidth: 100,
      flex: 0.91,
      renderCell: (params) => {
        return <InputTitles>{params.value}</InputTitles>;
      },
    },
    {
      field: "date",
      headerName: "FECHA",
      minWidth: 130,
      flex: 1.18,
      renderCell: (params) => {
        return (
          <InputTitles>
            {params.value ? moment(params.value).format("DD/MM/YYYY") : ""}
          </InputTitles>
        );
      },
    },
    {
      field: "emitter",
      headerName: "NOMBRE EMISOR",
      minWidth: 280,
      flex: 2.4,
      renderCell: (params) => {
        return (
          <CustomTooltip
            title={params.value}
            arrow
            placement="bottom-start"
            TransitionComponent={Fade}
            PopperProps={{
              modifiers: [
                {
                  name: "offset",
                  options: {
                    offset: [0, 0],
                  },
                },
              ],
            }}
          >
            <InputTitles>{params.value}</InputTitles>
          </CustomTooltip>
        );
      },
    },
    {
      field: "payer",
      headerName: "NOMBRE PAGADOR",
      minWidth: 280,
      flex: 2.4,
      renderCell: (params) => {
        return (
          <CustomTooltip
            title={params.value}
            arrow
            placement="bottom-start"
            TransitionComponent={Fade}
            PopperProps={{
              modifiers: [
                {
                  name: "offset",
                  options: {
                    offset: [0, 0],
                  },
                },
              ],
            }}
          >
            <InputTitles>{params.value}</InputTitles>
          </CustomTooltip>
        );
      },
    },

    {
      field: "total",
      headerName: "DESEMBOLSOS",
      minWidth: 170,
      flex: 1.55,
      renderCell: (params) => {
        return (
          <InputTitles>
            <ValueFormat prefix="$ " value={params.value} />
          </InputTitles>
        );
      },
    },
    {
      field: "totalDeposits",
      headerName: "TOTAL CONSIGNACIONES",
      minWidth: 210,
      flex: 1.55,
      renderCell: (params) => {
        return (
          <InputTitles>
            <ValueFormat prefix="$ " value={params.value} />
          </InputTitles>
        );
      },
    },
    {
      field: "pendingToDeposit",
      headerName: "PENDIENTE DESEMBOLSO",
      minWidth: 215,
      flex: 1.73,
      renderCell: (params) => {
        return (
          <InputTitles>
            <ValueFormat prefix="$ " value={params.value} />
          </InputTitles>
        );
      },
    },

    //Iconos de acciones
    {
      field: "Editar resumen",
      headerName: "",
      minWidth: 50,
      flex: 0.45,
      sortable: false,
      filterable: false,
      renderCell: (params) => {
        return (
          <Link
            href={`/administration/negotiation-summary?modify&id=${params.row.id}&opId=${params.row.NoOP}`}
          >
            <CustomTooltip
              title="Editar resumen"
              arrow
              placement="bottom-start"
              TransitionComponent={Fade}
              PopperProps={{
                modifiers: [
                  {
                    name: "offset",
                    options: {
                      offset: [0, -15],
                    },
                  },
                ],
              }}
            >
              <Typography
                fontFamily="icomoon"
                fontSize="1.9rem"
                color="#999999"
                borderRadius="4px"
                sx={{
                  "&:hover": {
                    backgroundColor: "#B5D1C980",
                    color: "#488B8F",
                  },
                  cursor: "pointer",
                }}
              >
                &#xe900;
              </Typography>
            </CustomTooltip>
          </Link>
        );
      },
    },
    {
      field: "Imprimir resumen",
      headerName: "",
      minWidth: 50,
      flex: 0.45,
      sortable: false,
      filterable: false,
      renderCell: (params) => {
        return (
          <CustomTooltip
            title="Imprimir resumen"
            arrow
            placement="bottom-start"
            TransitionComponent={Fade}
            PopperProps={{
              modifiers: [
                {
                  name: "offset",
                  options: {
                    offset: [0, -15],
                  },
                },
              ],
            }}
          >
            <IconButton
              onClick={() => handleNegotiationSummaryClick(params.row.NoOP)}
            >
              <i
                className="fa-regular fa-print"
                style={{
                  fontSize: "1.3rem",
                  color: "#999999",
                  borderRadius: "4px",

                  "&:hover": {
                    backgroundColor: "#B5D1C980",
                    color: "#488B8F",
                  },
                }}
              ></i>
            </IconButton>
          </CustomTooltip>
        );
      },
    },
  ];
  const API_URL = process.env.NEXT_PUBLIC_API_URL;
  const [filter, setFilter] = useState("");
  const [query, setQuery] = useState("");
  const [pendingFilters, setPendingFilters] = useState(0);
  const requestList = async (url, options) => {
    setPendingFilters(count => count + 1);
    try {
      return await Axios.request({ ...options, method: "get", url });
    } finally {
      setPendingFilters(count => count - 1);
    }
  };
  const [filterInput, setFilterInput] = useState("");
  const [errorFilter, setError] = useState("");
  const [dataFiltered, setDataFiltered] = useState(null);
  const [page, setPage] = useState(1);
  const [isFirstLoad, setIsFirstLoad] = useState(true);
  const [isFilterApplied, setIsFilterApplied] = useState(false); // Controla si el filtro está aplicado
  const [pageFiltered,setPageFiltered]=useState(1)
  const [modeFilter,setModelFilter]=useState("")
  const [searchTrigger, setSearchTrigger] = useState(false);

  const [filterParams, setFilterParams] = useState({
    id: "",
    emitter: "",
    startDate: "",
    endDate: "",
    page: 1,
  });
  
  
  // Hooks
  const {
    fetch: fetch,
    loading: loading,
    error: error,
    data: data,
  } = useFetch({
    service: GetSummaryList,
    init: true,
  });
  let dataCount = 0;


  if (Array.isArray(dataFiltered?.results)) {
    // Si `dataFiltered.results` es un array, contamos los elementos
    dataCount = dataFiltered.count;
  } else if (typeof dataFiltered?.data === "object") {
    // Si `dataFiltered.data` es un objeto, asumimos que hay un solo resultado
    dataCount = 1;
  } else if (Array.isArray(data?.results)) {
    // Si `data.results` es un array, contamos los elementos
    dataCount = data.count;
  }
  

   const summary = (
    
    dataFiltered?.results // Si `dataFiltered.data` es un array con elementos
      ? dataFiltered.results.map((summary) => ({
          id: summary.id,
          NoOP: summary.opId,
          date: summary.date,
          emitter: summary.emitter,
          payer: summary.payer,
          total: summary.total,
          totalDeposits: summary.totalDeposits,
          pendingToDeposit: summary.pendingToDeposit,
        }))
      : dataFiltered?.data // Si `dataFiltered.data` no es un array, se asume que es un objeto único
      ? [
          {
            id: dataFiltered.data.id,
            NoOP: dataFiltered.data.opId,
            date: dataFiltered.data.date,
            emitter: dataFiltered.data.emitter,
            payer: dataFiltered.data.payer,
            total: dataFiltered.data.total,
            totalDeposits: dataFiltered.data.totalDeposits,
            pendingToDeposit: dataFiltered.data.pendingToDeposit,
          },
        ]
      : data?.results // Si `data` tiene `results`, mapeamos los resultados
      ? data.results.map((summary) => ({
          id: summary.id,
          NoOP: summary.opId,
          date: summary.date,
          emitter: summary.emitter,
          payer: summary.payer,
          total: summary.total,
          totalDeposits: summary.totalDeposits,
          pendingToDeposit: summary.pendingToDeposit,
        }))
      : [] // Si no hay ni `data` ni `dataFiltered`, devolvemos un array vacío
  ) || [];
  


  const { openWindow } = useWorkspaceWindows();

  const handleNegotiationSummaryClick = (id) => {
    openWindow({
      id: `negotiation-summary-pdf-${id}`,
      type: "negotiation-summary-pdf",
      title: `Resumen de negociación (PDF) · OP ${id}`,
      taskbarTitle: `Resumen negociación · OP ${id}`,
      payload: { opId: id },
    });
  };

// Leer parámetros iniciales de la URL
useEffect(() => {
  const searchParams = new URLSearchParams(window.location.search);
  const opId = searchParams.get("opId") || ""; // Cambiar "id" por "opId"
  const emitter = searchParams.get("emitter") || "";

  if (emitter) {
    setFilterInput(emitter);
  } else if (opId) {
    setFilterInput(opId);
     setPage(1);
        setPageFiltered(1);
        fetchFilteredData();
        setIsFilterApplied(true);
  }
}, []);

  // Actualizar `pageFiltered` cada vez que `page` cambie
  useEffect(() => {

    setPageFiltered(page);
  }, [page]);


// Modificar handleFilterChange para solo actualizar el estado
const handleFilterChange = (e) => {
    setFilterInput(e.target.value);
    const { name, value } = e.target;
    setFilterParams((prevParams) => ({
        ...prevParams,
        [name]: value,
    }));
};

// Manejar la tecla Enter
const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
        setSearchTrigger(prev => !prev); // Alternar el valor para trigger el efecto
    }
};

// Efecto que se ejecuta cuando se presiona Enter o cuando searchTrigger cambia
useEffect(() => {
    if (filterInput !== "") {
        console.log('Búsqueda con Enter o botón');
        setPage(1);
        setPageFiltered(1);
        fetchFilteredData();
        setIsFilterApplied(true);
    }
}, [searchTrigger]); // Solo se ejecuta cuando searchTrigger cambia


  const isNumber = (value) => {
    return /^\d+$/.test(value); // Comprueba si es un número entero
  };
 


  // Efecto para manejar la paginación, que solo se activa después de aplicar el filtro
  useEffect(() => {
    if (!isFirstLoad && isFilterApplied) {
  fetchFilteredData(); 
      
    }
  }, [pageFiltered, isFirstLoad, isFilterApplied]);
  
  // Efecto que se ejecuta al inicio para marcar que es la primera carga y no cambiar el filtro
  useEffect(() => {
    if (isFirstLoad && filterInput !== "") {
      setIsFirstLoad(false); // Después de la primera carga, cambiamos el estado
      setPage(1)
    }
  }, [isFirstLoad, filterInput]);


  const fetchFilteredData = async () => {
    let url = `${API_URL}/report/negotiationSummary`;
    let params = new URLSearchParams(window.location.search); // Inicializamos con los parámetros actuales de la URL
    console.log("Hacemos peticiones de objetos filtrados");

    // Si hay un filtro
    if (filterInput !== "") {
        if (isNumber(filterInput)) {
            // Si el filtro es un número, es un filtro por `id`
            setModelFilter("opId");
            params.set("opId", filterInput);
            params.set("mode", "filter");
            params.set("emitter", ""); // Limpiamos otros filtros relacionados
        } else {
            // Si el filtro es texto, es un filtro por `emitter`
            setModelFilter("emitter");
            params.set("opId", ""); // Limpiamos otros filtros relacionados
            params.set("mode", "filter");
            params.set("emitter", filterInput);
            params.set("page", pageFiltered);
        }
    }
    


    try {
       

        // Actualizamos la URL del navegador con los parámetros modificados
        window.history.pushState(null, "", `?${params.toString()}`);
        try {
          // Realizamos la solicitud al backend con los parámetros actualizados
          const response = await requestList(url, {
              headers: {
                  authorization: `Bearer ${getAccessToken()}`,
              },
              params: Object.fromEntries(params.entries()), // Convertimos URLSearchParams a un objeto plano
          });
      

          setDataFiltered(response.data); // Actualizamos los datos con la respuesta
          setError(""); // Limpiamos cualquier error previo
          return response; // O realiza la acción deseada con la respuesta
      } catch (error) {
          console.error("Error en la solicitud:", error);
          
          
          try {
            params.set("page", 1);
          setPage(1)
              const response = await requestList(url, {
                  headers: {
                      authorization: `Bearer ${getAccessToken()}`,
                  },
                  params: Object.fromEntries(params.entries()),
              });
                // Reiniciamos el parámetro "page" a 1 y hacemos una nueva solicitud
  
              window.history.pushState(null, "", `?${params.toString()}`);
              
              setDataFiltered(response.data); // Actualizamos los datos con la respuesta
              setError(""); // Limpiamos cualquier error previo
              return response; // O realiza la acción deseada con la respuesta
          } catch (retryError) {
              console.error("Error en la solicitud después de reiniciar página:", retryError);
              throw retryError; // Propaga el error si no puedes manejarlo
          }
      }
      

      
    } catch (err) {
        setError("Error al realizar la solicitud. Verifique su entrada.");
        console.error("Error en la solicitud:", err);
    }
};

 

// Función para limpiar filtros
const clearFilters = async () => {
  let url = `${API_URL}/report/negotiationSummary`;
  try {
    // Obtener los parámetros actuales de la URL
    const params = new URLSearchParams(window.location.search);

    // Variables para determinar el estado de los parámetros
    const startDate = params.get("startDate");
    const endDate = params.get("endDate");
    const emitter = params.get("emitter");
    const id = params.get("opId");

    // Lógica condicional según los parámetros
    if (startDate && endDate && !emitter && !id) {
      // Caso: Si están startDate y endDate llenos, y emitter e id vacíos, no hacer nada
      return;
    }

    if (startDate && endDate && (emitter || id)) {
      // Caso: Si están startDate y endDate llenos y emitter o id llenos, vaciarlos sin borrarlos
      if (emitter) params.set("emitter", "");
      if (id) params.set("opId", "");

      window.history.pushState(null, "", `/administration/negotiation-summary/summaryList?${params.toString()}`);

    // Restablecer el estado
    setFilterInput(""); // Limpiar el input del filtro
    setPageFiltered(1); // Restablecer la página filtrada
    setPage(1); // Restablecer la página a la inicial
    setError(""); // Limpiar errores

    // Realizamos la solicitud al backend con los parámetros actualizados
    const responsef = await requestList(url, {
      headers: {
          authorization: `Bearer ${getAccessToken()}`,
      },
      params: Object.fromEntries(params.entries()), // Convertimos URLSearchParams a un objeto plano
  });

    // Actualizar los datos mostrados
    setDataFiltered(responsef.data);

    } else if (emitter && !id) {
      // Caso: Si emitter está lleno, borrar todo
      params.delete("emitter");
      params.delete("startDate");
      params.delete("endDate");
      params.delete("opId");
      params.delete("filter");
      params.delete("mode");
      params.delete("page");
        // Actualizar la URL con los parámetros restantes
    window.history.pushState(null, "", `/administration/negotiation-summary/summaryList?${params.toString()}`);

    // Restablecer el estado
    setFilterInput(""); // Limpiar el input del filtro
    setPageFiltered(1); // Restablecer la página filtrada
    setPage(1); // Restablecer la página a la inicial
    setError(""); // Limpiar errores

    // Realizar la solicitud inicial con los parámetros actualizados
    const responsec = await fetch({
      page: 1, // Página inicial
    });

    // Actualizar los datos mostrados
    setDataFiltered(responsec.data);

    } else if (id && !emitter) {
      // Caso: Si id está lleno, borrar todo
      console.log('casoid')
      params.delete("opId");
      params.delete("startDate");
      params.delete("endDate");
      params.delete("emitter");
      params.delete("filter");
      params.delete("mode");
      params.delete("page");

         // Actualizar la URL con los parámetros restantes
    window.history.pushState(null, "", `/administration/negotiation-summary/summaryList?${params.toString()}`);

    // Restablecer el estado
    setFilterInput(""); // Limpiar el input del filtro
    setPageFiltered(1); // Restablecer la página filtrada
    setPage(1); // Restablecer la página a la inicial
    setError(""); // Limpiar errores

    // Realizar la solicitud inicial con los parámetros actualizados
    const responsed = await fetch({
      page: 1, // Página inicial
    });

    // Actualizar los datos mostrados
    setDataFiltered(responsed.data);
    }

    
    
  } catch (err) {
    setError("Error al limpiar los filtros.");
    console.error("Error al limpiar los filtros:", err);
  }
};


///////////////////////////////////////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////////////////////////////////////

  const applyDateRange = async ({ startDate, endDate }) => {
    const text = filterInput.trim();
    const params = { page: 1 };
    if (startDate || text) {
      params.mode = "filter";
      params.opId = isNumber(text) ? text : "";
      params.emitter = isNumber(text) ? "" : text;
      if (startDate && endDate) Object.assign(params, { startDate, endDate });
    }
    try {
      const response = await requestList(API_URL + "/report/negotiationSummary", {
        headers: { authorization: "Bearer " + getAccessToken() },
        params,
      });
      setDataFiltered(response.data);
      setPage(1);
      setPageFiltered(1);
      setError("");
      const query = params.mode ? "?" + new URLSearchParams(params) : "";
      window.history.replaceState(window.history.state, "", window.location.pathname + query);
    } catch {
      setError("No se pudo aplicar el filtro de fechas.");
    }
  };

  return (
    <>
     
<Box
  className="view-header"
  sx={{
    display: "flex",
    flexDirection: { xs: "column", sm: "row" },
    alignItems: { xs: "flex-start", sm: "center" },
    gap: { xs: 1, sm: 0.5 },
  }}
>

               <Typography
                      letterSpacing={0}
                      fontSize="1.7rem"
                      fontWeight="regular"
                      marginBottom="0.7rem"
                      color="#5EA3A3"
                    >
                        <Breadcrumbs
                    separator={<NavigateNextIcon fontSize="small" />}
                    aria-label="breadcrumb"
                    sx={{ ml: 1, mt: 1 }}
                  >
                    <Link href="/dashboard" underline="none">
              <a>
                 <HomeIcon
                                        fontSize="large" 
                                        sx={{ 
                                          color: '#488b8f',
                                          opacity: 0.8, // Ajusta la transparencia (0.8 = 80% visible)
                                          strokeWidth: 1, // Grosor del contorno
                                        }} 
                                      />

              </a>

            </Link>
                    <Link
                      underline="hover"
                      color="#5EA3A3"
                      href="/administration"
                      sx={{ fontSize: "1.3rem" }}
                    >
                 <Typography component="h1" className="view-title">
            
            Administración
                         
                      </Typography>
                     
                    </Link>
            
                 <Typography
                               component="h1" className="view-title">
               Consulta de resumen de negociación
                    </Typography>
                  </Breadcrumbs>
            
                    </Typography>
  


 
</Box>
      <ListToolbar
        placeholder="Buscar por número de operación o emisor"
        value={filterInput}
        onChange={handleFilterChange}
        onKeyDown={handleKeyPress}
        onClear={filterInput ? clearFilters : undefined}
        href="/administration/negotiation-summary?register"
        primary="Nuevo resumen"
      >
        <Box>
          <AdvancedDateRangePicker onApply={applyDateRange} onClean={applyDateRange} />
        </Box>
      </ListToolbar>
      {errorFilter && <Typography role="alert" color="error">{errorFilter}</Typography>}


   
      
        <Box
        sx={{ ...tableWrapperSx }}
      >
        <CustomDataGrid
          className="main-list-data-grid"
          rows={summary}
          columns={columns}
          pageSize={15}
          rowsPerPageOptions={[5]}
          disableSelectionOnClick
          disableColumnMenu
          components={{
            ColumnSortedAscendingIcon: () => (
              <Typography fontFamily="icomoon" fontSize="0.7rem">
                &#xe908;
              </Typography>
            ),

            ColumnSortedDescendingIcon: () => (
              <Typography fontFamily="icomoon" fontSize="0.7rem">
                &#xe908;
              </Typography>
            ),

            NoRowsOverlay: () => (
              <Typography
                fontSize="0.9rem"
                fontWeight="600"
                color="#488B8F"
                height="100%"
                display="flex"
                alignItems="center"
                justifyContent="center"
              >
                No hay resúmenes de negociación registrados
              </Typography>
            ),

            Pagination: () => (
              <Box
                container
                display="flex"
                flexDirection="row"
                justifyContent="space-between"
                alignItems="center"
              >
                <Typography fontSize="0.8rem" fontWeight="600" color="#5EA3A3">
                  {dataCount ? page * 15 - 14 : 0} - {Math.min(page * 15, dataCount || 0)} de {dataCount || 0}{" "}
                </Typography>
                <Box
                  container
                  display="flex"
                  flexDirection="row"
                  justifyContent="space-between"
                >
                  <Typography
                    fontFamily="icomoon"
                    fontSize="1.2rem"
                    marginRight="0.3rem"
                    marginLeft="0.5rem"
                    sx={{
                      cursor: "pointer",
                      transform: "rotate(180deg)",
                      color: "#63595C",
                    }}
                    onClick={() => {
                      if (page > 1) {
                        if(data){
                          const backPage = page - 1;
                          const currentParams = new URLSearchParams(window.location.search);
                          currentParams.set("page", backPage); // Establecer la nueva página
                          if (currentParams.has('emitter') &&
                          currentParams.has('startDate') &&
                          currentParams.has('endDate') &&
                          currentParams.has('page'))
                            {
                              console.log("Navegación con filtros activos");
                              console.log('atras')
                              window.history.pushState(null, "", `?${currentParams.toString()}`);
                              setPage(page - 1);
                              
                              fetchFilteredData() 
                              
                            }
                            else{
                              window.history.pushState(null, "", `?${currentParams.toString()}`);
                              fetch({
                                page: page - 1,
                                ...(Boolean(filter) && { [filter]: query }),
                              });
                              
                              setPage(page - 1);
                            }
                          
                         
                          

                        }
                        
                        
                       
                        
                      }
                    }}
                  >
                    &#xe91f;
                  </Typography>
                  <Typography
                    fontFamily="icomoon"
                    fontSize="1.2rem"
                    marginRight="0.3rem"
                    marginLeft="0.5rem"
                    sx={{
                      cursor: "pointer",

                      color: "#63595C",
                    }}
                    onClick={() => {
                      const nextPage = page + 1;
                      const currentParams = new URLSearchParams(window.location.search);
                      currentParams.set("page", nextPage); // Establecer la nueva página
                      if (page < dataCount / 15) {
                        if(data){
                          console.log('fetch hacia adelante')
                          
                          
                          console.log(currentParams.toString())
                          const pagea = currentParams.get("page");
                          const ida = currentParams.get("opId");
                          const modea = currentParams.get("mode");
                          const emittera = currentParams.get("emitter");
                          const startDatea = currentParams.get("startDate");
                          const endDatea = currentParams.get("endDate")
                          if (emittera!="" &&
                            currentParams.has('emitter') &&
                          currentParams.has('startDate') &&
                          currentParams.has('endDate') &&
                          currentParams.has('page'))
                            {
                              console.log("Navegación con filtros activos");
                              console.log('adelante')
                              window.history.pushState(null, "", `?${currentParams.toString()}`);
                              setPage(page + 1);
                             
                             
                            }
                            else if (emittera=="" && startDatea!="" && currentParams.has('startDate') &&
                            currentParams.has('endDate') &&
                            currentParams.has('page'))
                              {
                                console.log("Navegación con filtros activos");
                                console.log('adelante')
                                window.history.pushState(null, "", `?${currentParams.toString()}`);
                                setPage(page + 1);
                               fetchFilteredData()
                               
                              }
                            else{
                              console.log('else aqui')
                              window.history.pushState(null, "", `?${currentParams.toString()}`);
                              fetch({
                                page: page + 1,
                                ...(Boolean(filter) && { [filter]: query }),
                              });
                              
                              setPage(page + 1);
                            }
                          
                         
                        }
                       
                        
                        
                      }
                    }}
                  >
                    &#xe91f;
                  </Typography>
                </Box>
              </Box>
            ),
          }}
          componentsProps={{
            pagination: {
              color: "#5EA3A3",
            },
          }}
          loading={loading || pendingFilters > 0}
        />

        

      </Box>
    </>
  );
};
