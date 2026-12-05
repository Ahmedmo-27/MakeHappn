import { TasksChrome } from "@/components/tasks/tasks-chrome";

export default function TasksLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="page page-wide">
      <TasksChrome />
      {children}
    </div>
  );
}
