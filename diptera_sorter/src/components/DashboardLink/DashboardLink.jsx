import React, {createContext, useContext} from "react";
import "./style.css";

export const DashboardNavigation = createContext(null);

export function DashboardLink({machineId, sessionId, children}) {
    const navigate = useContext(DashboardNavigation);
    const page = machineId ? "Machines" : "Sessions";
    const id = machineId || sessionId;
    return <button type="button" className="dashboard-link"
        title={machineId ? "Open machine dashboard" : "Open session dashboard"}
        onClick={() => navigate(page, id)}>
        {children || id}
    </button>;
}
