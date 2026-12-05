import useDataStore from "../stores/useDataStore";
import useWindowStore from "../stores/useWindowStore";

export default function createCompositeDemo() {
  const { createDataset } = useDataStore.getState();
  const { openWindow, windows } = useWindowStore.getState();

  const offset = (windows.length % 4) * 24;

  const initialExpenses = [
    { name: "Food", amount: 450 },
    { name: "Travel", amount: 200 },
  ].map((item) => ({
    id: crypto.randomUUID(),
    name: item.name,
    amount: item.amount,
  }));

  const expenseDataId = createDataset("records", initialExpenses);

  openWindow({
    type: "stack",
    title: "Expense Dashboard",
    x: 40 + offset,
    y: 76 + offset,
    width: 560,
    height: 520,
    props: {
      direction: "vertical",
      gap: 4,
    },
    children: [
      {
        id: "expense-heading",
        type: "text",
        props: {
          variant: "heading",
          content: "Expense Dashboard",
        },
      },
      {
        id: "expense-metrics-grid",
        type: "grid",
        props: {
          columns: 2,
          gap: 3,
        },
        children: [
          {
            id: "expense-total-metric",
            type: "metric",
            props: {
              label: "Total Spending",
              prefix: "$",
              dataId: expenseDataId,
              field: "amount",
              aggregation: "sum",
            },
          },
          {
            id: "expense-count-metric",
            type: "metric",
            props: {
              label: "Transaction Count",
              dataId: expenseDataId,
              aggregation: "count",
            },
          },
        ],
      },
      {
        id: "expense-chart",
        type: "chart",
        props: {
          dataId: expenseDataId,
          chartType: "bar",
          labelKey: "name",
          valueKey: "amount",
          title: "Expenses Overview",
        },
      },
      {
        id: "expense-table",
        type: "table",
        props: {
          dataId: expenseDataId,
          columns: [
            { key: "name", label: "Expense" },
            { key: "amount", label: "Amount ($)" },
          ],
        },
      },
    ],
  });

  openWindow({
    type: "form",
    title: "Add Expense",
    x: 620 + offset,
    y: 76 + offset,
    width: 320,
    height: 300,
    props: {
      dataId: expenseDataId,
      submitLabel: "Add Expense",
      fields: [
        {
          key: "name",
          label: "Expense Name",
          type: "text",
          required: true,
        },
        {
          key: "amount",
          label: "Amount ($)",
          type: "number",
          required: true,
          min: 0,
        },
      ],
    },
  });
}
