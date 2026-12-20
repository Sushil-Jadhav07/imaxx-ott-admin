import { cancelAllUploads } from "@/lib/uploads";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "@/ui";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { onSessionEnd } from "@/lib/client";
import { TOKEN_KEY } from "@/api-client";

export function Providers({ children }) {
  const navigate = useNavigate();
  const [qc] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: (n, e) => n < 1 && (e?.status === 0 || e?.status >= 500), refetchOnWindowFocus: false, staleTime: 15_000 } } }));
  useEffect(() => {
    const leave = (reason) => { cancelAllUploads(); qc.clear(); navigate("/login", { replace: true, state: { reason } }); };
    const off = onSessionEnd(leave);
    // Signing out in one tab signs the others out too.
    const onStorage = (e) => { if (e.key === TOKEN_KEY && e.newValue === null) leave("SIGNED_OUT"); };
    window.addEventListener("storage", onStorage);
    return () => { off(); window.removeEventListener("storage", onStorage); };
  }, [qc, navigate]);
  return <QueryClientProvider client={qc}><ToastProvider>{children}</ToastProvider></QueryClientProvider>;
}
