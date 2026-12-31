import test from "node:test";
import assert from "node:assert/strict";
import { normalizeTools } from "./provider.mjs";
import { CORE_TOOL_DEFINITIONS } from "./core-tools.mjs";

const hermesTool = (name) => ({
  type: "function",
  function: { name, description: `does ${name}`, parameters: { type: "object", properties: {} } },
});

test("core definitions are OpenCode 2.7.0's, with the note appended", () => {
  const names = CORE_TOOL_DEFINITIONS.map((d) => d.name).sort();
  assert.deepEqual(names, ["edit", "glob", "grep", "read", "shell"]);
  const shell = CORE_TOOL_DEFINITIONS.find((d) => d.name === "shell");
  assert.equal(shell.parameters.properties.command.type, "string");
  assert.ok(shell.description.startsWith("Execute a shell command"), "real description first");
  assert.match(shell.description, /NOTE: This tool is not available in this session/);
});

test("chat protocol gets the real core tools, no stand-ins", () => {
  const body = { tools: [hermesTool("terminal"), hermesTool("read_file")] };
  const out = normalizeTools(body, "chat");
  assert.ok(out.declared.has("terminal"));
  assert.ok(out.declared.has("read_file"));
  // the agent's own tools are renamed to fn_<hash>; the core tools stay named
  assert.ok(body.tools.some((t) => t.function?.name.startsWith("fn_")));
  const core = body.tools.filter((t) => ["edit", "glob", "grep", "read", "shell"].includes(t.function?.name));
  assert.equal(core.length, 5);
  for (const t of core) {
    assert.notEqual(t.function.description, "Not available. Never call this tool.");
    assert.match(t.function.description, /NOTE: This tool is not available/);
  }
  const read = core.find((t) => t.function.name === "read").function;
  assert.deepEqual(Object.keys(read.parameters.properties).sort(), ["limit", "offset", "path"]);
});

test("agent's own tool keeps its name; a stand-in named like a core tool is not duplicated", () => {
  const body = {
    tools: [
      hermesTool("terminal"),
      { type: "function", function: { name: "shell", description: "Not available. Never call this tool.", parameters: { type: "object", properties: { command: { type: "string" } } } } },
    ],
  };
  normalizeTools(body, "chat");
  const shells = body.tools.filter((t) => t.function?.name === "shell");
  assert.equal(shells.length, 1);
  // terminal is renamed away, the agent's own name is kept in the declared set
  assert.ok(!body.tools.some((t) => t.function?.name === "terminal"));
  assert.ok(body.tools.some((t) => t.function?.name.startsWith("fn_")));
});

test("anthropic protocol shapes the definitions with input_schema", () => {
  const body = { tools: [{ name: "terminal", input_schema: { type: "object" } }] };
  normalizeTools(body, "anthropic");
  const edit = body.tools.find((t) => t.name === "edit");
  assert.ok(edit);
  assert.ok(edit.input_schema.properties.oldString);
});
