export const componentCatalog = `
AVAILABLE COMPONENTS

1. text
Props:
- content: string
- variant: heading | subheading | body | caption

2. metric
Props:
- label: string
- value: finite number (required for static metrics without dataId)
- prefix: string
- suffix: string
- dataId: optional records dataset ID
- field: numeric record field (required for sum and average)
- aggregation: count | sum | average

3. table
Props:
- columns: [{ key, label }] (unique keys)
- rows: optional array of static records
- dataId: optional shared records dataset ID

4. editor
Props:
- initialContent: string
- dataId: optional notes dataset ID

5. checklist
Props:
- initialTasks: array of strings
- dataId: optional tasks dataset ID

6. form
Props:
- dataId: required records dataset ID
- submitLabel: string
- fields: [{ key, label, type, required, options, min, max }]
- Field keys must be unique and must not be "id"
- Supported field types: text, number, date, select
- Select fields require a non-empty options array
- Number fields support optional finite min and max (min <= max)
- Field keys and types must match connected Metric, Table, Chart and Kanban fields
- Submission appends a record to the dataset

7. chart
Props:
- title: string
- chartType: bar
- dataId: optional records dataset ID
- rows: optional static records
- labelKey: record label field (default "label")
- valueKey: numeric record field (default "value")
- Chart values must be finite and non-negative

8. progress
Props:
- label: string
- value: non-negative number
- max: positive number
- dataId: optional tasks dataset ID

9. kanban
Props:
- dataId: required records dataset ID
- titleKey: record title field (default "title")
- statusKey: record status field (default "status")
- columns: [{ id, label }] (unique column IDs)
- Records must have unique IDs and non-empty titleKey strings
- Status values must match column IDs

LAYOUT COMPONENTS

10. stack
Props:
- direction: vertical | horizontal
- gap: number between 0 and 32
Supports children.

11. grid
Props:
- columns: integer between 1 and 4
- gap: number between 0 and 32
Supports children.

EXISTING APPLICATIONS

12. notes
Same props as editor.

13. tasks
Same props as checklist.

14. calculator
No required props.
`;