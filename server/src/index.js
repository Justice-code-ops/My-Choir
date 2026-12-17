import { app } from "./app.js";
import { validateEnv } from "./config/env.js";

validateEnv();

export default app;
