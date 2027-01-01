
import { createContext, useContext } from "react";

export const InstallContext = createContext(null);

export const useInstall = () => useContext(InstallContext);
