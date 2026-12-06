import { competitionImportHandler } from "../_shared/competition-import-handler.ts";

Deno.serve(competitionImportHandler("hoopers"));
