import { buildParameterExpression } from "../src/parser.ts";
import { conditionJs } from "../src/translator.ts";

const mode = process.argv[2];
if (mode === "condition") {
  console.log(conditionJs("not freSta == 2 and have_frePro"));
} else if (mode === "numeric") {
  for (const c of ["11*3600", "1/3600", " 2.5e-3 "]) {
    console.log(buildParameterExpression(c, []));
  }
} else {
  process.exit(1);
}