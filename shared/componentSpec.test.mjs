import test from "node:test";
import assert from "node:assert/strict";
import { componentSpec, buildComponentCatalog } from "./componentSpec.js";

const EXPECTED_TYPES = [
  "text",
  "metric",
  "table",
  "editor",
  "notes",
  "checklist",
  "tasks",
  "form",
  "chart",
  "progress",
  "kanban",
  "stack",
  "grid",
  "calculator",
];

test("componentSpec defines all registered component types", () => {
  assert.deepEqual(Object.keys(componentSpec), EXPECTED_TYPES);
});

test("only stack and grid canHaveChildren", () => {
  for (const [type, spec] of Object.entries(componentSpec)) {
    if (type === "stack" || type === "grid") {
      assert.equal(spec.canHaveChildren, true, `${type} should allow children`);
    } else {
      assert.equal(spec.canHaveChildren, false, `${type} should not allow children`);
    }
  }
});

test("metric and table share filtering props; table has sorting; chart has groupBy", () => {
  assert.ok(componentSpec.metric.allowedProps.includes("filterField"));
  assert.ok(componentSpec.metric.allowedProps.includes("filterValue"));
  assert.ok(componentSpec.table.allowedProps.includes("filterField"));
  assert.ok(componentSpec.table.allowedProps.includes("filterValue"));
  assert.ok(componentSpec.table.allowedProps.includes("sortBy"));
  assert.ok(componentSpec.table.allowedProps.includes("sortOrder"));
  assert.ok(componentSpec.chart.allowedProps.includes("groupBy"));
});

test("dataset compatibility is strictly separated by type", () => {
  assert.deepEqual(componentSpec.editor.acceptedDatasetTypes, ["notes"]);
  assert.deepEqual(componentSpec.checklist.acceptedDatasetTypes, ["tasks"]);
  assert.deepEqual(componentSpec.progress.acceptedDatasetTypes, ["tasks"]);
  assert.deepEqual(componentSpec.form.acceptedDatasetTypes, ["records"]);
  assert.deepEqual(componentSpec.table.acceptedDatasetTypes, ["records"]);
  assert.deepEqual(componentSpec.chart.acceptedDatasetTypes, ["records"]);
  assert.deepEqual(componentSpec.metric.acceptedDatasetTypes, ["records"]);
  assert.deepEqual(componentSpec.kanban.acceptedDatasetTypes, ["records"]);
});

test("buildComponentCatalog derives all types from componentSpec", () => {
  const catalog = buildComponentCatalog();
  for (const type of EXPECTED_TYPES) {
    assert.ok(catalog.includes(`- ${type}:`), `Catalog missing ${type}`);
  }
  assert.ok(!catalog.includes("filter:"), "Catalog must not advertise unsupported filter object");
});
