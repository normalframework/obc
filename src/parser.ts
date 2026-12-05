import { Graph } from "@dagrejs/graphlib";
import clc from "cli-color";
import fs from "fs";
import path from "path";
import { allConnections, connections, dependencies } from "./graph";
import {
  ExecutionEdge,
  ExecutionEdgeBlock,
  ExecutionParameter,
  Link,
  Node,
} from "./types";
export const EXECUTION_START_NODE = "START";
export const EXECUTION_END_NODE = "END";

function parseNodesLinks(
  nodes: Node[],
  links: Link | Link[] | undefined,
  processor: (id: string, node: Node) => void
) {
  parseLinks(links, (id) => {
    const node = nodes.find((item) => item["@id"] === id);
    if (!node) {
      console.error(clc.red("[ERROR]"), "Node not found", id);
      return;
    }
    processor(id, node);
  });
}

function parseLinks(
  links: Link | Link[] | undefined,
  processor: (id: string) => void
) {
  if (!links) {
    return;
  }
  if (Array.isArray(links)) {
    links.forEach((link) => {
      processor(link["@id"]);
    });
  } else {
    processor(links["@id"]);
  }
}

function parseLinkIds(links: Link | Link[] | undefined): string[] {
  if (!links) {
    return [];
  }
  return (
    Array.isArray(links) ? links.map((link) => link["@id"]) : [links["@id"]]
  ).map(parseIdentifier);
}

const KNOWN_VALUES = {};

function findMatchingFile(baseDir: string, importPath: string) {
  const targetSuffix = path.normalize(importPath);
  const matches: string[] = [];

  function search(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        search(fullPath);
      } else if (entry.isFile()) {
        const normalizedPath = path.normalize(fullPath);
        if (normalizedPath.endsWith(targetSuffix)) {
          matches.push(normalizedPath);
        }
      }
    }
  }

  search(baseDir);
  return matches[0] ?? null;
}

function resolveImport(currentFilePath: string, importPath: string) {
  let dir = path.dirname(currentFilePath);

  while (dir !== process.cwd()) {
    if (fs.existsSync(path.join(dir, importPath))) {
      return path.join(dir, importPath);
    }
    // path.dirname('.') === '.' and path.dirname('/') === '/': a relative path
    // or a file outside cwd never reaches cwd, so stop at the top instead of
    // spinning forever.
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }

  const roots = [
    path.join(process.cwd(), "cxf-mj3", "modelica-buildings"),
    path.join(process.cwd(), "cxf", "modelica-buildings"),
  ];
  for (const root of roots) {
    const candidate = path.join(root, importPath);
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return null;
}

function parseInlineValue(value: string | number | undefined) {
  if (value == null) {
    return value;
  }
  const knownValue = KNOWN_VALUES[value];
  if (knownValue) {
    return knownValue;
  }
  return value;
}

function parseNode(graph: Graph, node: Node) {
  let value = node["S231P:value"] ?? "";
  if (typeof value === "object") {
    value = value["@value"];
  }
  graph.setNode(node["@id"], {
    id: node["@id"],
    value: parseInlineValue(value),
    type: node["@type"] ?? "",
    // Modelica conditional component ("Block b if expr"); the translator picks between alternative sources with it.
    condition: (node as any)["S231P:conditionalExpression"],
    // Vector of component instances ("Block b[n]"); the translator calls one instance per element.
    arraySize: vectorSize(node),
  });
}

function vectorSize(node: Node): string | undefined {
  const n = node as any;
  if (!n["S231P:isArray"] || !n["@type"] || String(n["@type"]).startsWith("S231P:")) {
    return undefined;
  }
  const dims = Number(n["S231P:numberDimensions"] ?? 1);
  if (dims !== 1) {
    throw new Error(`${n["@id"]}: ${dims}-dimensional component arrays are not supported`);
  }
  return String(n["S231P:sizeOfDimensions"] ?? "").replace(/^\s*\(\s*|\s*\)\s*$/g, "");
}

export function parseJsonToGraph(filePath: string, nodes: Node[]): Graph {
  const graph = new Graph({ directed: true, compound: true });
  const blockTypes = ["S231P:Block", "S231P:ElementaryBlock"];
  const mainNode = nodes.find((item) =>
    blockTypes.includes(item["@type"] ?? "")
  );

  const connectionTypes = new Map<string, "input" | "output" | "parameter">();
  // Ports of each contained block, for connections to a vector element ("b.u[2]") the block has no instance node for.
  const blockPorts = new Map<string, { inputs: string[]; outputs: string[] }>();
  const resolveElementLink = (linkId: string) => {
    if (connectionTypes.has(linkId)) return;
    const m = /^(.*)\.([A-Za-z_]\w*)\[[^\]]*\]$/.exec(linkId);
    const ports = m && blockPorts.get(m[1]);
    if (!m || !ports) return;
    const kind = ports.inputs.includes(m[2]) ? "input" : ports.outputs.includes(m[2]) ? "output" : undefined;
    if (!kind) return;
    if (!graph.hasNode(linkId)) graph.setNode(linkId, { id: linkId });
    connectionTypes.set(linkId, kind);
    if (kind === "input") graph.setEdge(linkId, m[1], { label: "input" });
    else graph.setEdge(m[1], linkId, { label: "output" });
  };

  if (!mainNode) {
    throw new Error("No main node found");
  }

  const id = mainNode["@id"];

  // Modelica "constant" declarations of this block (S231P:Constant); parameters and blocks can reference them.
  const constants = nodes
    .filter((n) => n["@type"] === "S231P:Constant" && String(n["@id"] ?? "").startsWith(id + "."))
    .map((n) => {
      let value: any = n["S231P:value"];
      if (value && typeof value === "object") value = value["@value"];
      return { id: n["@id"], name: parseIdentifier(n["@id"]), value };
    });
  graph.setNode(id, {
    id: id,
    type: mainNode["@type"],
    constants,
  });

  parseNodesLinks(nodes, mainNode["S231P:containsBlock"], (linkId, node) => {
    const type = node["@type"];
    if (!type) {
      return;
    }
    const nodeFile = makeFilePath(type) + ".jsonld";
    const nodeFilePath = resolveImport(filePath, nodeFile);
    if (!nodeFilePath) {
      console.error(clc.red("[ERROR]"), "Node file is invalid", nodeFile);
      return;
    }
    const nodeData = readGraphFile(nodeFilePath);

    if (!nodeData) {
      console.error(clc.red("[ERROR]"), "Node file is invalid", nodeFile);
      return;
    }
    const nodeBlock = nodeData.find((item) =>
      blockTypes.includes(item["@type"] ?? "")
    );
    if (!nodeBlock) {
      console.error(
        clc.red("[ERROR]"),
        `Node block not found. ${filePath} - ${nodeFile} - ${linkId}`
      );
      return;
    }

    parseNode(graph, node);

    const inputs = parseLinkIds(nodeBlock["S231P:hasInput"]);
    const outputs = parseLinkIds(nodeBlock["S231P:hasOutput"]);
    const parameters = parseLinkIds(nodeBlock["S231P:hasParameter"]);
    blockPorts.set(linkId, { inputs, outputs });

    parseLinks(node["S231P:hasInstance"], (instanceId) => {
      const instanceNode = nodes.find((item) => item["@id"] === instanceId);
      if (instanceNode) {
        parseNode(graph, instanceNode);
      } else {
        graph.setNode(instanceId, {
          id: instanceId,
        });
      }
      // "b.y[1]": one element of a vector port (modelica-json writes connect(b[1].y, ...) this way).
      const identifier = parseIdentifier(instanceId).replace(/\[[^\]]*\]$/, "");
      if (inputs.includes(identifier)) {
        connectionTypes.set(instanceId, "input");
        graph.setEdge(instanceId, linkId, {
          label: "input",
        });
      } else if (outputs.includes(identifier)) {
        connectionTypes.set(instanceId, "output");
        graph.setEdge(linkId, instanceId, {
          label: "output",
        });
      } else if (parameters.includes(identifier)) {
        connectionTypes.set(instanceId, "parameter");
        graph.setEdge(instanceId, linkId, {
          label: "parameter",
        });
      } else {
        console.log(
          clc.yellow("[WARNING]"),
          `Unknown link. ${filePath} -> ${nodeFilePath} -> ${instanceId}`
        );
      }
    });
    graph.setParent(linkId, id);
  });

  parseNodesLinks(nodes, mainNode["S231P:hasInput"], (linkId, node) => {
    parseNode(graph, node);
    graph.setEdge(linkId, id, {
      label: "input",
    });
    connectionTypes.set(linkId, "output"); // Input of block we treat as output variable for connections
  });

  parseNodesLinks(nodes, mainNode["S231P:hasOutput"], (linkId, node) => {
    parseNode(graph, node);
    graph.setEdge(id, linkId, {
      label: "output",
    });
    connectionTypes.set(linkId, "input"); // Output of block we treat as input variable for connections
  });

  parseNodesLinks(nodes, mainNode["S231P:hasParameter"], (linkId, node) => {
    parseNode(graph, node);
    graph.setEdge(linkId, id, {
      label: "parameter",
    });
    connectionTypes.set(linkId, "output"); // Output of block we treat as input variable for connections
  });

  nodes.forEach((item) => {
    const id = item["@id"];
    if (!id) {
      return;
    }
    resolveElementLink(id);
    parseLinks(item["S231P:isConnectedTo"], (linkId) => {
      resolveElementLink(linkId);
      switch (connectionTypes.get(linkId)) {
        case "input":
          graph.setEdge(id, linkId, {
            label: "connection",
          });
          break;
        case "output":
          graph.setEdge(linkId, id, {
            label: "connection",
          });
          break;
        case "parameter":
          graph.setEdge(linkId, id, {
            label: "connection",
          });
          break;
        default:
          // fallback logic for old files
          if (id.endsWith(".y")) {
            graph.setEdge(id, linkId, {
              label: "connection",
            });
          } else {
            graph.setEdge(linkId, id, {
              label: "connection",
            });
          }
      }
    });
  });

  return graph;
}

function buildEdge(
  from: ExecutionEdgeBlock,
  to: ExecutionEdgeBlock,
  condition?: string
): ExecutionEdge {
  // Modelica subscripts are 1-based.
  const parameter = from.parameter.replace(/\[([^\]]+)\]$/, (_, i) => `[${/^\d+$/.test(i) ? Number(i) - 1 : `(${i}) - 1`}]`);
  let fromLabel = `${from.name}.${parameter}`;
  if (from.name === EXECUTION_START_NODE) {
    // An element of a vector input of the block itself ("u[1]"): 0-based like any other subscript.
    fromLabel = parameter;
  }
  let toLabel = to.parameter;
  return {
    label: `${fromLabel} -> ${toLabel}`,
    ...(condition ? { condition } : {}),
    from: {
      block: from,
      name: fromLabel,
    },
    to: {
      block: to,
      name: toLabel,
    },
  };
}

export function lookupBlockElementId(graph: Graph) {
  const res = graph.nodes().find((node) => !graph.parent(node));
  if (!res) {
    throw new Error("No main element found");
  }
  return res;
}
function tryParseArray(input: string): [boolean, any[]] {
  try {
    if (typeof input !== "string") return [false, []];
    const s = input.trim();
    if (!s) return [false, []];

    const coerce = (v) => {
      const t = v.trim();
      if (!t) return t; // empty stays empty
      const n = Number(t);
      return Number.isNaN(n) ? t : n;
    };

    // --- Set: { ... } => 1D
    if (s.startsWith("{") && s.endsWith("}")) {
      const inner = s.slice(1, -1).trim();
      if (!inner) return [true, []];
      const items = inner.split(",").map(coerce);
      return [true, items];
    }

    // --- Vector/Matrix: [ ... ]
    if (s.startsWith("[") && s.endsWith("]")) {
      const inner = s.slice(1, -1).trim();
      if (!inner) return [true, []];

      // Split rows by ';' (matrix rows). Filter empty rows to allow trailing ';'.
      const rows = inner
        .split(";")
        .map((r) => r.trim())
        .filter((r) => r.length > 0);

      // If only one row (no ';' present), it's a vector.
      if (rows.length <= 1) {
        const row = rows[0] ?? inner;
        const items = row
          .split(",")
          .map(coerce)
          .filter((x) => !(typeof x === "string" && x.trim() === ""));
        return [true, items];
      }

      // Otherwise, matrix: each row is comma-separated values.
      const matrix = rows.map((r) => {
        const cols = r
          .split(",")
          .map(coerce)
          .filter((x) => !(typeof x === "string" && x.trim?.() === ""));
        if (cols.length === 0) throw new Error("Empty matrix row");
        return cols;
      });

      return [true, matrix];
    }

    // Unknown wrapper
    return [false, []];
  } catch {
    return [false, []];
  }
}

export function buildParameterExpression(
  value: string | undefined | number | any[],
  tokens: string[]
) {
  if (value == null) {
    return undefined;
  }

  if (
    typeof value === "number" ||
    typeof value === "boolean" ||
    !isNaN(Number(value))
  ) {
    return value.toString();
  }
  // Arithmetic on number literals only, such as 1/3600 or 11*3600.
  if (typeof value === "string" && /^[\d.eE+\-*/()\s]+$/.test(value) && /\d/.test(value)) {
    return value;
  }
  if (Object.values(KNOWN_VALUES).includes(value)) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((v) => buildParameterExpression(v, tokens))
  }

  const [isArray, array] = tryParseArray(value);
  if (isArray) {
    return buildParameterExpression(array, tokens);
  }

  const expressionTokens = value
    .replace(/\s+/g, "")
    .split(/([()+\-*/])/)
    .filter(Boolean);

  const isJsExpression = expressionTokens.some((t) => tokens.includes(t));

  if (isJsExpression) {
    return value;
  }

  // A string parameter (Assert message, ...) as a valid JS string literal. A value that is already a Modelica string
  // literal ("..." with \" escapes) is unquoted first.
  const literal = /^"((?:[^"\\]|\\.)*)"$/s.exec(value.trim());
  return JSON.stringify(literal ? literal[1].replace(/\\(.)/g, "$1") : value);
}

function buildParameters(
  graph: Graph,
  params: string[],
  tokens: string[] = []
): ExecutionParameter[] {
  return params.map((p) => {
    const value = graph.node(p)?.value;
    return {
      id: p,
      name: parseIdentifier(p),
      value: buildParameterExpression(value, tokens),
    };
  });
}

export function buildExecutionGraph(graph: Graph) {
  const executionGraph = new Graph({ directed: true, multigraph: true });
  const mainElement = lookupBlockElementId(graph);
  const blocks = graph.children(mainElement);
  const { inputs, outputs, parameters } = dependencies(graph, mainElement);

  const constants: { id: string; name: string; value: any }[] = graph.node(mainElement)?.constants ?? [];
  const parametersIdentifiers = [...parameters.map(parseIdentifier), ...constants.map((c) => c.name)];
  executionGraph.setNode(EXECUTION_START_NODE, {
    id: EXECUTION_START_NODE,
    parameters: buildParameters(graph, parameters, parametersIdentifiers),
    constants: constants.map((c) => ({ ...c, value: buildParameterExpression(c.value, parametersIdentifiers) })),
  });
  executionGraph.setNode(EXECUTION_END_NODE, { id: EXECUTION_END_NODE });

  const buildExecutionEdge = (
    input: string,
    blockId: string,
    block: string
  ) => {
    const id = parseIdentifier(input);
    for (const connection of allConnections(graph, input)) {
      const { block: connectionBlock, connection: connectionNode } = connection;
      const connectionId = parseIdentifier(connectionNode);

      if (inputs.includes(connectionNode)) {
        executionGraph.setEdge(
          EXECUTION_START_NODE,
          block,
          buildEdge(
            {
              name: EXECUTION_START_NODE,
              parameter: connectionId,
              id: EXECUTION_START_NODE,
            },
            {
              name: blockId,
              parameter: id,
              id: block,
            }
          ),
          // One edge per (source, input) pair: a source wired to two inputs of one block keeps both.
          `${connectionId}->${id}`
        );
      } else if (outputs.includes(connectionNode)) {
        console.log(
          clc.yellow("[WARNING]"),
          "Detected self look in block",
          blockId,
          `${connectionNode} -> ${input}`
        );
      } else if (connectionBlock) {
        const inputBlockId = parseIdentifier(connectionBlock);
        executionGraph.setEdge(
          connectionBlock,
          block,
          buildEdge(
            {
              id: connectionBlock,
              name: inputBlockId,
              parameter: connectionId,
            },
            {
              name: blockId,
              parameter: id,
              id: block,
            },
            graph.node(connectionBlock)?.condition
          ),
          // One edge per (source, input) pair: a source wired to two inputs of one block keeps both.
          `${connectionId}->${id}`
        );
      }
    }
  };

  blocks.forEach((block) => {
    const value = graph.node(block);
    const blockId = parseIdentifier(block);
    const nodeDeps = dependencies(graph, block);

    const node = {
      ...value,
      ...nodeDeps,
      parameters: buildParameters(
        graph,
        nodeDeps.parameters,
        parametersIdentifiers
      ),
      name: blockId,
      arraySize: value?.arraySize
        ? buildParameterExpression(value.arraySize, parametersIdentifiers)
        : undefined,
    };

    executionGraph.setNode(block, node);

    const { inputs } = nodeDeps;
    inputs.forEach((input) => buildExecutionEdge(input, blockId, block));
  });

  outputs.forEach((output) =>
    buildExecutionEdge(output, EXECUTION_END_NODE, EXECUTION_END_NODE)
  );

  return executionGraph;
}

const RESERVED_KEYWORDS = [
  "switch",
  "case",
  "default",
  "break",
  "return",
  "const",
  "var",
  "let",
  "if",
  "else",
  "for",
  "while",
  "do",
  "function",
  "class",
  "extends",
  "super",
  "new",
  "this",
  "null",
  "true",
  "false",
  "typeof",
  "instanceof",
  "void",
  "delete",
  "in",
  "of",
  "try",
  "catch",
  "finally",
  "throw",
  "async",
  "await",
  "import",
  "from",
  "export",
  "as",
  "default",
  "with",
  "yield",
  "let",
  "static",
  "get",
  "set",
  "constructor",
  "arguments",
  "eval",
  "implements",
  "interface",
  "package",
  "private",
  "protected",
  "public",
  "static",
  "yield",
  "abstract",
  "boolean",
  "byte",
  "char",
  "double",
  "final",
  "float",
  "goto",
  "int",
  "long",
  "native",
  "short",
];

export function normalizeBlockId(blockId: string) {
  return blockId.split("#").pop()!;
}

export function makeFilePath(blockId: string) {
  return path.posix.join(...normalizeBlockId(blockId).split("."));
}

export function parseIdentifier(id: string) {
  const res = id.split(".").pop()!;

  if (RESERVED_KEYWORDS.includes(res)) {
    return `_${res}`;
  }
  return res;
}

export function readGraphFile(filePath: string) {
  const json = JSON.parse(fs.readFileSync(filePath, "utf-8"));
  if (!json["@graph"]) {
    console.error(clc.red("[ERROR]"), "Invalid json jsonld", filePath);
    return;
  }
  return normalizeCxf(json)["@graph"];
}

/**
 * modelica-json 3.x writes CXF with the "S231" prefix (http://data.ashrae.org/S231#) and compact "ex:" ids; the
 * parser expects the older "S231P" prefix and full IRIs. Rewrite the newer form to the older one so both translate.
 */
function decodeBrackets(v: any): any {
  if (Array.isArray(v)) return v.map(decodeBrackets);
  if (v && typeof v === "object") {
    const out: Record<string, any> = {};
    for (const [k, x] of Object.entries(v)) out[k] = k === "@context" ? x : decodeBrackets(x);
    return out;
  }
  return typeof v === "string" && v.includes("%5B") ? v.replace(/%5B/g, "[").replace(/%5D/g, "]") : v;
}

export function normalizeCxf(json: any): any {
  const ctx = json && json["@context"];
  // Both CXF forms percent-encode the brackets of vector element ids ("b.u%5B1%5D"); decode them so a connection to
  // one element of a vector port ("b.u[1]") is parsed as that port.
  if (!ctx || typeof ctx !== "object" || !("S231" in ctx)) return decodeBrackets(json);
  const ex = typeof ctx.ex === "string" ? ctx.ex : "http://example.org#";
  const iri = (s: string) => (s.includes("%5B") ? s.replace(/%5B/g, "[").replace(/%5D/g, "]") : s);
  const str = (s: string) =>
    iri(s.startsWith("S231:") ? "S231P:" + s.slice(5) : s.startsWith("ex:") ? ex + s.slice(3) : s);
  const walk = (v: any): any => {
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") {
      const out: Record<string, any> = {};
      for (const [k, x] of Object.entries(v)) out[k === "@context" ? k : str(k)] = k === "@context" ? x : walk(x);
      return out;
    }
    return typeof v === "string" ? str(v) : v;
  };
  return walk(json);
}
