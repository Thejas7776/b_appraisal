
type NotificationProps = {
  type: "success" | "error" | "info" | "warning";
  message: string;
};

const notificationStyles = {
  success: "border-green-200 bg-green-50 text-green-800",
  error: "border-red-200 bg-red-50 text-red-800",
  info: "border-blue-200 bg-blue-50 text-blue-800",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
};

export default function Notification({
  type,
  message,
}: NotificationProps) {
  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={`rounded-lg border px-4 py-3 text-sm font-medium ${notificationStyles[type]}`}
    >
      {message}
    </div>
  );
}
