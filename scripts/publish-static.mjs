import { cp } from "node:fs/promises";
import { join } from "node:path";

const output = "out";
const rootFiles = ["404.html", "favicon.ico", "icon.svg", "index.html"];

for (const file of rootFiles) {
  await cp(join(output, file), file);
}

for (const directory of ["_next", "models"]) {
  await cp(join(output, directory), directory, { recursive: true, force: true });
}
