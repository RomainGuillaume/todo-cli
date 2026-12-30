import { createCommand } from "../../utils/command-factory.js";
import pkg from "../../../../../package.json" with { type: "json" };

export const versionCommand = createCommand()
	.name("version")
	.description("Shows the CLI version")
	.action(() => console.log(`${pkg.name} ${pkg.version}`));
