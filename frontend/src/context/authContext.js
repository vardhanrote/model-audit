import { createContext } from "react";

// { authRequired: boolean, signOut: () => void }
export const AuthContext = createContext({
  authRequired: false,
  signOut: () => {},
});
