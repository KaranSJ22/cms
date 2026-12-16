import { createMockPortal } from "./portal.js";

createMockPortal().listen(5174, "127.0.0.1", (error) => {
  if (error) throw error;
  console.log("Local mock SSO → http://localhost:5174");
});
