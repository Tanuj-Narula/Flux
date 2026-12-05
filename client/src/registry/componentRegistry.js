import Notes from "../components/apps/Notes";
import Tasks from "../components/apps/Task";
import Calculator from "../components/apps/Calculator";
import Text from "../components/primitives/Text";
import Metric from "../components/primitives/Metric";
import Table from "../components/primitives/Table";
import Editor from "../components/primitives/Editor";
import Checklist from "../components/primitives/Checklist";
import Form from "../components/primitives/Form";
import Chart from "../components/primitives/Chart";
import Progress from "../components/primitives/Progress";
import Kanban from "../components/primitives/Kanban";
import Stack from "../components/layouts/Stack";
import Grid from "../components/layouts/Grid";

const componentRegistry = {
  notes: Notes,
  tasks: Tasks,
  calculator: Calculator,
  progress: Progress,
  text: Text,
  metric: Metric,
  table: Table,
  editor: Editor,
  checklist: Checklist,
  form: Form,
  chart: Chart,
  kanban: Kanban,
  stack: Stack,
  grid: Grid,
};

export function getComponent(type) {
  return Object.hasOwn(componentRegistry, type)
    ? componentRegistry[type]
    : null;
}

export function getAvailableComponents() {
  return Object.keys(componentRegistry);
}

export default componentRegistry;