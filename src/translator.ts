import graphlib from "@dagrejs/graphlib";
import clc from "cli-color";
import fs from "fs";
import * as MathJS from "mathjs";
import path, { dirname } from "path";
import { fileURLToPath } from "url";
import { ParsedExpression, processCst } from "./cst";
import { inEdges, outEdges, successors } from "./graph";
import { parseModelica } from "./modelica";
import {
  buildExecutionGraph,
  EXECUTION_END_NODE,
  EXECUTION_START_NODE,
  lookupBlockElementId,
  makeFilePath,
  normalizeBlockId,
  parseIdentifier,
  parseJsonToGraph,
  readGraphFile,
} from "./parser";
import { ExecutionEdge, ExecutionNode, ExecutionParameter } from "./types";
import { stringHash, walkDirectoryRecursive } from "./utils";
import { visualizeGraph } from "./visualize";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const filesRegistry = new Map<string, string>();
const importedFiles = new Set<string>();
const importsMap = new Map<string, string[]>();

const modelicaConstants = new Map<string, string | number | boolean>();
let modelicaLoaded = false;

export type TranslationOptions = {
  visualize: boolean | string;
  rebuildModelica?: boolean;
  validation?: boolean;
  /** Translate CDL validation models from CXF instead of using the hand-written copies in standard/. */
  translateValidation?: boolean;
  /** Replace an existing out/ block when the same block id was already translated (cxf-mj3 overlay). */
  replaceExisting?: boolean;
};

function toPosix(p: string) {
  return p.split(path.sep).join("/");
}

function makeUniqName(type: string) {
  const baseName = type.split(".").pop()!.toLowerCase();
  return `${baseName}_${stringHash(type)}`;
}
function resolveFilePath(type: string) {
  const id = normalizeBlockId(type);
  if (filesRegistry.has(id)) {
    return filesRegistry.get(id)!;
  }
  const keys = Array.from(filesRegistry.keys());
  const closest = keys.find((k) => k.endsWith(id));
  if (closest) {
    return filesRegistry.get(closest)!;
  }
  return makeFilePath(type);
}

export function generateJsObject(
  values: [string, string | undefined][],
  sep = ", "
) {
  if (values.length === 0) {
    return "{}";
  }
  return `{ ${groupVectorElements(values).map(([key, value]) => `${key}: ${value}`).join(sep)} }`;
}

/**
 * Connections to single elements of a vector port ("u[1]: a.y", "u[2]: b.y", Modelica 1-based) become one array
 * ("u: [a.y, b.y]"). An element nothing connects to is left undefined.
 */
export function groupVectorElements(values: [string, string | undefined][]): [string, string | undefined][] {
  const groups = new Map<string, (string | undefined)[]>();
  const out: [string, string | undefined][] = [];
  for (const [key, value] of values) {
    const m = /^([A-Za-z_]\w*)\[(\d+)\]$/.exec(key);
    if (!m) { out.push([key, value]); continue; }
    let g = groups.get(m[1]);
    if (!g) { g = []; groups.set(m[1], g); out.push([m[1], undefined]); }
    g[Number(m[2]) - 1] = value;
  }
  return out.map(([key, value]) => {
    const g = groups.get(key);
    return g && value === undefined ? [key, `[${Array.from(g, (v) => v ?? "undefined").join(", ")}]`] : [key, value];
  });
}

/** A Modelica boolean condition as JavaScript. */
export function conditionJs(expr: string) {
  const s = expr
    .replace(/[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)+/g, (name) =>
      modelicaConstants.has(name) ? String(modelicaConstants.get(name)) : name
    )
    .replace(/\bnot\b/g, "!")
    .replace(/\band\b/g, "&&")
    .replace(/\bor\b/g, "||");
  // Modelica `not a == b` is `not (a == b)`, not `(!a) == b` after `not` → `!`.
  return s.replace(/!\s+([^&|]+?)\s*==\s*([^&|]+)/g, "!($1 == $2)");
}

/**
 * Pairs of [input, source]. An input fed by several conditional components (Modelica "Block b if expr" with one
 * connect per alternative) becomes a ternary on the conditions; an unconditional source is the fallback.
 */
export function mergeConditionalSources(edges: ExecutionEdge[], name: (e: ExecutionEdge) => [string, string]) {
  const groups = new Map<string, ExecutionEdge[]>();
  for (const e of edges) {
    const key = name(e)[0];
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups.entries()].map(([key, list]): [string, string] => {
    if (list.length === 1) return [key, name(list[0])[1]];
    const conditional = list.filter((e) => e.condition);
    const fallbacks = list.filter((e) => !e.condition);
    const fallback = fallbacks[0];
    if (fallbacks.length > 1) {
      console.log(
        clc.yellow("[WARNING]"),
        `Several sources without a condition for ${key}, using ${name(fallback)[1]}:`,
        fallbacks.map((e) => name(e)[1]).join(", ")
      );
    }
    let expr = fallback ? name(fallback)[1] : "undefined";
    for (const e of [...conditional].reverse()) expr = `(${conditionJs(e.condition!)}) ? ${name(e)[1]} : ${expr}`;
    return [key, expr];
  });
}

export function generateJsObjectParameter(keys: string[]) {
  return `{ ${keys.join(", ")} }`;
}

function generateParameterObject(values: [string, string | boolean | number | undefined][]) {
  if (!values.length) {
    return "";
  }
  const params = values
    // A default of false or 0 is a default: test for presence, not truthiness (have_hol=false, have_perZonRehBox=false).
    .map(([key, value]) => (value !== undefined && value !== null && String(value) !== "" ? `\t\t${key} = ${value}` : `\t\t${key}`))
    .join(",\n");
  return `{
${params},
    } = {}`;
}

function generateImports(
  id: string,
  imports: Set<string>,
  importNames: Map<string, string>
) {
  const currentPath = makeFilePath(id);
  const importsArray = Array.from(imports);
  importsArray.sort();
  return importsArray.map((type) => {
    const name = importNames.get(type);
    const filePath = resolveFilePath(type);

    importedFiles.add(filePath);
    if (!importsMap.has(filePath)) {
      importsMap.set(filePath, []);
    }
    importsMap.get(filePath)!.push(id);

    // require() paths always use forward slashes; backslashes would be read as escapes on Windows.
    let relPath = toPosix(path.relative(path.dirname(currentPath), filePath));
    if (!relPath.startsWith(".")) {
      relPath = `./${relPath}`;
    }
    return `const ${name} = require("${relPath}");`;
  });
}

function ensureStartEnd(graph: graphlib.Graph) {
  const start = graph.node(EXECUTION_START_NODE) as ExecutionNode;
  if (!start) {
    throw new Error("Execution start node not found");
  }
  const end = graph.node(EXECUTION_END_NODE) as ExecutionNode;
  if (!end) {
    throw new Error("Execution end node not found");
  }
  return { start, end };
}

// Blocks whose output at a step depends only on earlier inputs. Their elementary implementations expose `peek()`.
const HELD_OUTPUT_BLOCKS = [
  "Buildings.Controls.OBC.CDL.Discrete.UnitDelay",
  "Buildings.Controls.OBC.CDL.Logical.Pre",
];

export function isHeldOutputBlock(type: string | undefined) {
  if (!type) {
    return false;
  }
  const id = normalizeBlockId(type);
  return HELD_OUTPUT_BLOCKS.some((b) => id === b);
}

function findLoops(graph: graphlib.Graph) {
  const loops: graphlib.Edge[] = [];
  const visited = new Set();
  const stack = new Set();

  const dfs = (node: string) => {
    if (stack.has(node)) {
      return true;
    }

    if (visited.has(node)) return false;

    stack.add(node);
    successors(graph, node).forEach((s) => {
      if (dfs(s)) {
        loops.push({ v: node, w: s });
      }
    });
    stack.delete(node);
    visited.add(node);
    return false;
  };

  graph.nodes().forEach(dfs);
  return loops;
}

function sortParams(params: ExecutionParameter[]) {
  const graph = new graphlib.Graph({ directed: true });
  params.forEach((p) => {
    graph.setNode(p.name, p);
    params.forEach((p2) => {
      if (p.value?.includes(p2.name)) {
        graph.setEdge(p2.name, p.name);
      }
    });
  });
  const sorted = graphlib.alg.topsort(graph);
  return sorted.map((name) => graph.node(name));
}

// function to convert modelica constants to js constants
function jsValue(value: string | any[] | undefined) {
  if (value == null) {
    return;
  }

  if (Array.isArray(value)) {
    return `[${value.map((v) => jsValue(v)).join(",")}]`;
  }

  // Modelica fill(x, n): an array of n copies of x.
  const fill = value.replace(/^\s*"|"\s*$/g, "").match(/^\s*fill\((.+),\s*([A-Za-z_]\w*|\d+)\s*\)\s*$/);
  if (fill) {
    return `Array.from({ length: ${fill[2]} }, () => ${jsValue(fill[1])})`;
  }

  const valueKey = value.replace(/"/g, "");
  if (modelicaConstants.has(valueKey)) {
    return modelicaConstants.get(valueKey)?.toString();
  }

  // check if valud is valid math expression
  try {
    const returnValue = MathJS.evaluate(value);
    MathJS.evaluate(returnValue);
    return returnValue;
  } catch (e) {
    return value;
  }
}

export function translateGraph(
  id: string,
  graph: graphlib.Graph,
  validation = false
) {
  console.log(clc.blueBright("[TRANSLATING]"), clc.bold(parseIdentifier(id)));
  const imports = new Set<string>();
  const importNames = new Map<string, string>();
  const processed = new Set();
  const declarations: string[] = [];
  const fnCalls: string[] = [];

  const { start } = ensureStartEnd(graph);
  const resolveImport = (type: string) => {
    if (importNames.has(type)) {
      return importNames.get(type);
    }
    const name = makeUniqName(type);
    imports.add(type);
    importNames.set(type, name);
    return name;
  };

  // Break feedback loops. CDL allows a loop when it passes through a block whose output does not depend on its
  // current input (UnitDelay, Pre). Edges leaving such a block inside a loop are read from the block's held output
  // (`Fn.peek()`) at the start of the step, and the block itself is still called later in the step with its input.
  // Any loop left without such a block is broken with a one-step delay instead of dropping the connection.
  // Held and delayed reads keep their edge (and its condition) so they merge with conditional alternatives.
  const heldInputs = new Map<string, ExecutionEdge[]>();
  const heldBlocks = new Set<string>();
  const delayedInputs = new Map<string, ExecutionEdge[]>();
  const delayedBlocks = new Set<string>();
  const addInput = (
    map: Map<string, ExecutionEdge[]>,
    node: string,
    entry: ExecutionEdge
  ) => {
    if (!map.has(node)) {
      map.set(node, []);
    }
    map.get(node)!.push(entry);
  };
  const portOf = (edge: ExecutionEdge) =>
    edge.from.name.slice(edge.from.block.name.length + 1);

  graphlib.alg
    .tarjan(graph)
    .filter((component) => component.length > 1)
    .forEach((component) => {
      const members = new Set(component);
      graph.edges().forEach((e) => {
        if (!members.has(e.v) || !members.has(e.w)) {
          return;
        }
        const source = graph.node(e.v) as ExecutionNode;
        if (!source || !isHeldOutputBlock(source.type)) {
          return;
        }
        const edge = graph.edge(e) as ExecutionEdge;
        addInput(heldInputs, e.w, { ...edge, from: { ...edge.from, name: `${source.name}Held.${portOf(edge)}` } });
        heldBlocks.add(e.v);
        graph.removeEdge(e);
      });
    });

  const loops = findLoops(graph);
  const edges = graph.edges();
  loops.forEach((e) => {
    console.log(
      clc.yellow("[WARNING]"),
      clc.bold("Loop without a held-output block, using a one-step delay"),
      `${normalizeBlockId(e.v)} -> ${normalizeBlockId(e.w)}`
    );
    const edgesToRemove = edges.filter(
      (edge) => edge.v === e.v && edge.w === e.w
    );
    edgesToRemove.forEach((e2) => {
      const edge = graph.edge(e2) as ExecutionEdge;
      const source = graph.node(e2.v) as ExecutionNode;
      if (edge && source) {
        addInput(delayedInputs, e2.w, { ...edge, from: { ...edge.from, name: `${source.name}Last.${portOf(edge)}` } });
        delayedBlocks.add(e2.v);
      }
      graph.removeEdge(e2);
    });
  });
  if (graphlib.alg.findCycles(graph).length > 0) {
    throw new Error(`Unresolved loop in ${parseIdentifier(id)}`);
  }

  heldBlocks.forEach((node) => {
    const name = (graph.node(node) as ExecutionNode).name;
    fnCalls.push(`const ${name}Held = ${name}Fn.peek();`);
  });
  delayedBlocks.forEach((node) => {
    const name = (graph.node(node) as ExecutionNode).name;
    declarations.push(`let ${name}Last = {};`);
  });

  let usesVectorBlock = false;
  const topological = graphlib.alg.topsort(graph);
  const callResults: string[] = [];
  topological.forEach((node) => {
    processed.add(node);
    if (node === EXECUTION_START_NODE || node === EXECUTION_END_NODE) {
      return;
    }
    const nodeValue = graph.node(node) as ExecutionNode;

    const params = nodeValue.parameters ?? [];
    const paramsObject = generateJsObject(
      params.filter((p) => !!p.value).map((p) => [p.name, jsValue(p.value)])
    );
    const fn = resolveImport(nodeValue.type);
    declarations.push(`// ${node}`);
    if (nodeValue.arraySize) {
      // "Block b[n](p=...)": n instances; array-valued modifiers of length n are applied per element.
      usesVectorBlock = true;
      const elementParams = generateJsObject(
        params
          .filter((p) => !!p.value)
          .map((p) => [p.name, `vectorElement(${jsValue(p.value)}, i, ${nodeValue.arraySize})`])
      );
      declarations.push(
        `const ${nodeValue.name}Fn = vectorBlock(${nodeValue.arraySize}, (i) => ${fn}(${elementParams}));`
      );
    } else {
      declarations.push(`const ${nodeValue.name}Fn = ${fn}(${paramsObject});`);
    }

    const inputs = inEdges<ExecutionEdge>(graph, node);

    const inputsObject = generateJsObject([
      ...mergeConditionalSources(
        [
          ...inputs.filter((e) => processed.has(e.from.block.id)),
          ...(heldInputs.get(node) ?? []),
          ...(delayedInputs.get(node) ?? []),
        ],
        (input) => [input.to.name, input.from.name]
      ),
    ]);
    const skippedInputs = inputs.filter((e) => !processed.has(e.from.block.id));
    if (skippedInputs.length > 0) {
      console.warn(
        `Skipped inputs: ${skippedInputs
          .map((e) => e.from.name)
          .join(",")} for ${node}`
      );
    }
    fnCalls.push(
      `const ${nodeValue.name} = ${nodeValue.name}Fn(${inputsObject});`
    );
    callResults.push(nodeValue.name);
  });
  delayedBlocks.forEach((node) => {
    const name = (graph.node(node) as ExecutionNode).name;
    fnCalls.push(`${name}Last = ${name};`);
  });

  const inputEdges = outEdges<ExecutionEdge>(graph, EXECUTION_START_NODE);
  const inputs = new Set<string>(inputEdges.map((o) => o.from.name));
  const outputEdges = inEdges<ExecutionEdge>(graph, EXECUTION_END_NODE);
  let outputObject = "{}";
  if (validation) {
    outputObject = generateJsObject(callResults.map((c) => [c, c]));
  } else {
    outputObject = generateJsObject(
      mergeConditionalSources(outputEdges, (o) => [o.to.name, o.from.name])
    );
  }

  const inputsObject = generateJsObjectParameter(Array.from(inputs));

  const params = sortParams(start.parameters ?? []);
  const paramsObject = generateParameterObject(
    params.map((p) => [p.name, jsValue(p.value)])
  );

  const code = `
// ${id}
${generateImports(id, imports, importNames).join("\n")}

module.exports = (
  ${paramsObject}
) => {
${usesVectorBlock ? VECTOR_BLOCK_HELPERS : ""}${((start as any).constants ?? []).map((c: any) => `  const ${c.name} = ${c.value};\n`).join("")}${declarations.map((s) => `  ${s}`).join("\n")}

  return (
    ${inputsObject}
  ) => {
${fnCalls.map((s) => `    ${s}`).join("\n")}

    return ${outputObject};
  }
}
`;
  const definition = {
    inputs: Array.from(inputs),
    outputs: outputEdges.map((o) => o.to.name),
  };
  return { code, definition };
}

// Runtime helpers emitted into blocks that contain vectors of component instances.
// Each element instance keeps its own state; array inputs of length n are split per element,
// scalars are broadcast, and every output becomes an array of the element outputs.
const VECTOR_BLOCK_HELPERS = `  const vectorElement = (v, i, n) => (Array.isArray(v) && v.length === n ? v[i] : v);
  const vectorBlock = (n, make) => {
    const fns = Array.from({ length: n }, (_, i) => make(i));
    const merge = (outs) => {
      const r = {};
      outs.forEach((o, i) => { for (const k in o) { (r[k] = r[k] || [])[i] = o[k]; } });
      return r;
    };
    const call = (inputs) => merge(fns.map((f, i) => {
      const x = {};
      for (const k in inputs) { x[k] = vectorElement(inputs[k], i, n); }
      return f(x);
    }));
    call.peek = () => merge(fns.map((f) => (f.peek ? f.peek() : {})));
    return call;
  };
`;

export function translateFile(
  input: string,
  output: string,
  { visualize, rebuildModelica, validation, replaceExisting }: TranslationOptions
) {
  if (!input.endsWith(".jsonld")) {
    // console.log(clc.yellow("[WARNING]"), "Skipping non jsonld file", input);
    return;
  }

  loadModelicaFiles(rebuildModelica);
  const filePath = path.isAbsolute(input) ? input : path.join(process.cwd(), input);
  const json = readGraphFile(filePath);
  if (!json) {
    return;
  }
  const fullGraph = parseJsonToGraph(filePath, json);
  const blockId = lookupBlockElementId(fullGraph);
  const executionGraph = buildExecutionGraph(fullGraph);
  const { code, definition } = translateGraph(
    blockId,
    executionGraph,
    validation || toPosix(input).includes("/Validation/")
  );

  const outputName = makeFilePath(blockId);

  let outFile = output;
  if (!outFile.endsWith(".js")) {
    outFile = path.join(output, outputName + ".js");
  }

  const defFile = outFile.replace(".js", ".json");

  fs.mkdirSync(path.dirname(outFile), { recursive: true });

  const normalizedId = normalizeBlockId(blockId);

  if (filesRegistry.has(normalizedId)) {
    if (!replaceExisting) {
      console.error(clc.yellow("[WARNING]"), "Duplicate block id", blockId);
      return;
    }
    console.log(clc.cyan("[OVERLAY]"), "Replacing", blockId, "from", input);
  }
  filesRegistry.set(normalizedId, outputName);

  console.log(
    clc.greenBright("[SUCCESS]"),
    clc.bold(parseIdentifier(blockId)),
    `-> ${outFile}
  `
  );
  fs.writeFileSync(outFile, code);
  fs.writeFileSync(defFile, JSON.stringify(definition, null, 2));

  if (visualize) {
    const folder = path.dirname(outFile);
    const fileName = path.basename(outFile).replace(".js", ".svg");
    if (typeof visualize === "string") {
      visualizeGraph(executionGraph, visualize);
    } else {
      visualizeGraph(executionGraph, path.join(folder, fileName));
    }
  }
}

function isModelicaFile(filePath: string) {
  return path.extname(filePath) === ".mo";
}

function expressionJsValue(expression: ParsedExpression | undefined) {
  if (!expression) {
    return '""';
  }
  if ("value" in expression) {
    if (typeof expression.value === "string") {
      return `"${expression.value}"`;
    }
    return expression.value;
  }
  return expression.expression;
}

function parseModelicaFiles(filePath: string) {
  try {
    const content = fs.readFileSync(filePath, "utf-8");
    const cst = parseModelica(content);
    const fileModel = processCst(cst);
    if (
      (fileModel.namespace && fileModel.constants.length) ||
      fileModel.enumerations.length
    ) {
      const parts = [fileModel.namespace, fileModel.package].filter((p) => p);
      fileModel.constants
        .filter((c) => c.value)
        .forEach((constant) => {
          modelicaConstants.set(
            [...parts, constant.name].join("."),
            expressionJsValue(constant.value)
          );
        });
      fileModel.enumerations.forEach((enumeration) => {
        Object.entries(enumeration.value).forEach(([key, value]) => {
          modelicaConstants.set(
            [...parts, enumeration.name, key].join("."),
            value
          );
        });
      });
    }
    console.log(clc.greenBright("[PARSED]"), filePath);
  } catch (e) {
    console.error(clc.red("[ERROR]"), "Error parsing file", filePath, e);
    throw e;
  }
}

function loadModelicaFiles(force?: boolean) {
  if (modelicaLoaded) {
    return;
  }
  if (fs.existsSync("modelica.json") && !force) {
    const data = fs.readFileSync("modelica.json", "utf-8");
    const parsed = JSON.parse(data) as [string, string | number, boolean][];
    for (const [key, value] of parsed) {
      modelicaConstants.set(key, value as string | number | boolean);
    }
  } else {
    console.log("Parsing Modelica files for constants and enumerations");
    const modelicaBuildings = path.join(__dirname, "..", "modelica-buildings");
    console.log("Modelica Directory: ", modelicaBuildings);

    for (const filePath of walkDirectoryRecursive(modelicaBuildings)) {
      if (isModelicaFile(filePath)) {
        parseModelicaFiles(filePath);
      }
    }

    fs.writeFileSync("modelica.json", JSON.stringify([...modelicaConstants]));
  }
  modelicaLoaded = true;
}

function walkMj3Inputs(root: string, handler: (filePath: string) => void) {
  if (!fs.existsSync(root)) {
    return;
  }
  for (const filePath of walkDirectoryRecursive(root)) {
    if (
      filePath.endsWith("package.json") ||
      filePath.endsWith("package.jsonld")
    ) {
      continue;
    }
    const posixPath = toPosix(filePath);
    if (
      posixPath.includes("Buildings/Controls/OBC/CDL") &&
      !posixPath.includes("/Validation/")
    ) {
      continue;
    }
    handler(filePath);
  }
}

export function translateDirectory(
  input: string,
  output: string,
  options: TranslationOptions
) {
  filesRegistry.clear();
  importedFiles.clear();
  importsMap.clear();
  fs.mkdirSync(path.dirname(output), { recursive: true });
  loadModelicaFiles(options.rebuildModelica);
  const standard = path.join(__dirname, "..", "standard");

  const standardFiles: string[] = [];

  for (const filePath of walkDirectoryRecursive(standard)) {
    if (options.translateValidation && toPosix(filePath).includes("/Validation/")) {
      continue;
    }
    const copyPath = path.join(output, path.relative(standard, filePath));
    fs.mkdirSync(path.dirname(copyPath), { recursive: true });
    fs.copyFileSync(filePath, copyPath);
    standardFiles.push(copyPath);

    const importPath = toPosix(path.relative(output, copyPath)).replace(".js", "");
    filesRegistry.set(importPath.replace(/\//g, "."), importPath);
  }

  for (const filePath of walkDirectoryRecursive(input)) {
    if (
      filePath.endsWith("package.json") ||
      filePath.endsWith("package.jsonld")
    ) {
      continue;
    }
    try {
      // do not translate CDL files
      const posixPath = toPosix(filePath);
      if (
        posixPath.includes("Buildings/Controls/OBC/CDL") &&
        !posixPath.includes("/Validation/")
      ) {
        continue;
      }

      translateFile(filePath, output, options);
    } catch (e) {
      console.error(clc.red("[ERROR]"), "Error translating file", filePath, e);
    }
  }

  const mj3 = path.join(__dirname, "..", "cxf-mj3", "modelica-buildings");
  walkMj3Inputs(mj3, (filePath) => {
    try {
      translateFile(filePath, output, { ...options, replaceExisting: true });
    } catch (e) {
      console.error(clc.red("[ERROR]"), "Error translating cxf-mj3 file", filePath, e);
    }
  });

  const availableFiles = [...filesRegistry.values()];


  for (const file of importedFiles) {
    if (!availableFiles.includes(file)) {
      const types = importsMap.get(file) ?? [];
      const isValidation = types.every((t) =>
        normalizeBlockId(t).includes(".Validation.")
      );
      if (isValidation) {
        continue;
      }
      console.error(
        clc.red("[ERROR]"),
        "Missing import for type",
        clc.bold(file),
        "used in",
        types.map((t) => clc.bold(normalizeBlockId(t))).join(", "),
        "\n"
      );
    }
  }
}
