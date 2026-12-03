import { useEffect, useRef, useState } from "react";
import { Box, Button } from "@mui/material";

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export default function CaptchaGate({ onToken }) {
  const container = useRef(null);
  const onTokenRef = useRef(onToken);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [widgetSize, setWidgetSize] = useState(null);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  useEffect(() => {
    if (!siteKey || !container.current) return undefined;
    const element = container.current;
    const updateSize = () => setWidgetSize(element.clientWidth >= 300 ? "flexible" : "compact");
    updateSize();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", updateSize);
      return () => window.removeEventListener("resize", updateSize);
    }
    const observer = new ResizeObserver(updateSize);
    observer.observe(element);
    return () => observer.disconnect();
  }, [siteKey]);

  useEffect(() => {
    if (!siteKey || !container.current || !widgetSize) return undefined;

    let active = true;
    let widgetId;
    onTokenRef.current("");
    let script = document.querySelector(`script[src="${SCRIPT_URL}"]`);
    const handleError = () => {
      if (!active) return;
      onTokenRef.current("");
      setError(true);
    };
    const render = () => {
      if (!active || !window.turnstile || !container.current || widgetId !== undefined) return;
      try {
        widgetId = window.turnstile.render(container.current, {
          sitekey: siteKey,
          size: widgetSize,
          theme: "light",
          appearance: "always",
          callback: (token) => {
            if (active) {
              setError(false);
              onTokenRef.current(token);
            }
          },
          "expired-callback": () => onTokenRef.current(""),
          "error-callback": handleError,
        });
      } catch (_error) {
        handleError();
      }
    };

    if (!script) {
      script = document.createElement("script");
      script.src = SCRIPT_URL;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener("load", render);
    script.addEventListener("error", handleError);
    if (window.turnstile) render();

    return () => {
      active = false;
      script.removeEventListener("load", render);
      script.removeEventListener("error", handleError);
      if (widgetId !== undefined && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, [siteKey, attempt, widgetSize]);

  const retry = () => {
    const script = document.querySelector(`script[src="${SCRIPT_URL}"]`);
    if (script && !window.turnstile) script.remove();
    setError(false);
    setAttempt((current) => current + 1);
  };

  if (!siteKey) {
    return <Box role="alert" sx={{ color: "error.main", fontSize: "0.75rem", mt: 1 }}>
      La verificación de seguridad no está disponible temporalmente. Intenta más tarde.
    </Box>;
  }

  return <Box sx={{ mt: 1 }}>
    <Box ref={container} />
    {error && <Box role="alert" sx={{ color: "error.main", fontSize: "0.75rem" }}>
      No se pudo completar la verificación de seguridad.
      <Button type="button" size="small" onClick={retry}>Reintentar verificación</Button>
    </Box>}
  </Box>;
}
