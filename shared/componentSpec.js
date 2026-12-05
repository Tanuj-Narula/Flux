export const componentSpec = {
  text: {
    canHaveChildren: false,
    acceptedDatasetTypes: [],
    allowedProps: ["content", "variant"],
    requiredProps: ["content"],
    summary: "{content, variant: heading|subheading|body|caption}",
  },
  metric: {
    canHaveChildren: false,
    acceptedDatasetTypes: ["records"],
    allowedProps: [
      "label",
      "value",
      "prefix",
      "suffix",
      "dataId",
      "field",
      "aggregation",
      "filterField",
      "filterValue",
    ],
    requiredProps: [],
    summary:
      "{label, value?, prefix?, suffix?, dataId?(records), field?(req for sum/avg), aggregation: count|sum|average, filterField?, filterValue?}",
  },
  table: {
    canHaveChildren: false,
    acceptedDatasetTypes: ["records"],
    allowedProps: [
      "columns",
      "rows",
      "dataId",
      "sortBy",
      "sortOrder",
      "filterField",
      "filterValue",
    ],
    requiredProps: ["columns"],
    summary:
      "{columns:[{key,label}], rows?, dataId?(records), sortBy?, sortOrder?: asc|desc, filterField?, filterValue?}",
  },
  editor: {
    canHaveChildren: false,
    acceptedDatasetTypes: ["notes"],
    allowedProps: ["initialContent", "dataId"],
    requiredProps: [],
    summary: "{initialContent?, dataId?(notes)}",
  },
  notes: {
    canHaveChildren: false,
    acceptedDatasetTypes: ["notes"],
    allowedProps: ["initialContent", "dataId"],
    requiredProps: [],
    summary: "{initialContent?, dataId?(notes)}",
  },
  checklist: {
    canHaveChildren: false,
    acceptedDatasetTypes: ["tasks"],
    allowedProps: ["initialTasks", "dataId"],
    requiredProps: [],
    summary:
      "{initialTasks?:string[], dataId?(tasks)} (has built-in task input; do NOT pair with form)",
  },
  tasks: {
    canHaveChildren: false,
    acceptedDatasetTypes: ["tasks"],
    allowedProps: ["initialTasks", "dataId"],
    requiredProps: [],
    summary: "{initialTasks?:string[], dataId?(tasks)}",
  },
  form: {
    canHaveChildren: false,
    acceptedDatasetTypes: ["records"],
    allowedProps: ["dataId", "fields", "submitLabel"],
    requiredProps: ["dataId", "fields"],
    summary:
      '{dataId(records ONLY,req), submitLabel?, fields:[{key(unique,!="id"),label,type:text|number|date|select,required?,options?,min?,max?}]}',
  },
  chart: {
    canHaveChildren: false,
    acceptedDatasetTypes: ["records"],
    allowedProps: [
      "dataId",
      "rows",
      "chartType",
      "labelKey",
      "valueKey",
      "title",
      "groupBy",
    ],
    requiredProps: [],
    summary:
      '{title?, chartType:"bar", dataId?(records), rows?, labelKey, valueKey(numeric field != "id", finite>=0), groupBy?:boolean}',
  },
  progress: {
    canHaveChildren: false,
    acceptedDatasetTypes: ["tasks"],
    allowedProps: ["label", "value", "max", "dataId"],
    requiredProps: [],
    summary: "{label?, value?, max?, dataId?(tasks)}",
  },
  kanban: {
    canHaveChildren: false,
    acceptedDatasetTypes: ["records"],
    allowedProps: ["dataId", "columns", "titleKey", "statusKey"],
    requiredProps: ["dataId", "columns"],
    summary: "{dataId(records,req), titleKey?, statusKey?, columns:[{id,label}]}",
  },
  stack: {
    canHaveChildren: true,
    acceptedDatasetTypes: [],
    allowedProps: ["direction", "gap"],
    requiredProps: [],
    summary: "{direction:vertical|horizontal, gap:0..32} + children",
  },
  grid: {
    canHaveChildren: true,
    acceptedDatasetTypes: [],
    allowedProps: ["columns", "gap"],
    requiredProps: [],
    summary: "{columns:1..4, gap:0..32} + children",
  },
  calculator: {
    canHaveChildren: false,
    acceptedDatasetTypes: [],
    allowedProps: [],
    requiredProps: [],
    summary: "{}",
  },
};

export function buildComponentCatalog() {
  const lines = Object.entries(componentSpec).map(
    ([type, spec]) => `- ${type}: ${spec.summary}`,
  );
  return `COMPONENTS:\n${lines.join("\n")}`;
}
