#!/usr/bin/env node
import {initializeCli} from "../interfaces/cli/index.js";

await initializeCli().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    process.exitCode = 1;
});
