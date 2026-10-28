
type AppraisalProgressProps = {
  status: string;
};

const stages = [
  { key: "draft", label: "Draft" },
  { key: "self_assessment_submitted", label: "Self-assessment" },
  { key: "manager_review", label: "Manager review" },
  { key: "hr_review", label: "HR review" },
  { key: "approved", label: "Approved" },
];

export default function AppraisalProgress({
  status,
}: AppraisalProgressProps) {
  const currentIndex = stages.findIndex((stage) => stage.key === status);

  return (
    <ol className="space-y-4">
      {stages.map((stage, index) => {
        const completed = currentIndex >= 0 && index < currentIndex;
        const current = index === currentIndex;

        return (
          <li key={stage.key} className="flex items-center gap-3">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                completed
                  ? "bg-green-100 text-green-700"
                  : current
                    ? "bg-blue-100 text-blue-700"
                    : "bg-slate-100 text-slate-500"
              }`}
            >
              {completed ? "✓" : index + 1}
            </span>

            <span
              className={`text-sm ${
                current
                  ? "font-semibold text-slate-900"
                  : completed
                    ? "text-green-700"
                    : "text-slate-500"
              }`}
            >
              {stage.label}
              {current ? " — Current stage" : ""}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
