import path from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "@xenova/transformers";

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = path.join(appRoot, "vendor/models");