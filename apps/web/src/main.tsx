import { QueryClientProvider } from "@tanstack/react-query";
import { Toast } from "@heroui/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { queryClient } from "./api/client";
import { router } from "./router";
import { TreeSettingsSyncProvider } from "./store/TreeSettingsSyncProvider";
import "./i18n/i18n";
import "./store/theme";
import "./index.css";

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <QueryClientProvider client={queryClient}>
            <TreeSettingsSyncProvider>
                <RouterProvider router={router} />
                <Toast.Provider placement="bottom" maxVisibleToasts={1} />
            </TreeSettingsSyncProvider>
        </QueryClientProvider>
    </StrictMode>,
);
