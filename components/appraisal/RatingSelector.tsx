
"use client";

type RatingSelectorProps = {
  value: number | null;
  onChange: (rating: number) => void;
  disabled?: boolean;
};

const ratings = [
  { value: 1, label: "Poor" },
  { value: 2, label: "Needs improvement" },
  { value: 3, label: "Meets expectations" },
  { value: 4, label: "Exceeds expectations" },
  { value: 5, label: "Outstanding" },
];

export default function RatingSelector({
  value,
  onChange,
  disabled = false,
}: RatingSelectorProps) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-semibold text-slate-800">
        Performance rating
      </legend>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
        {ratings.map((rating) => {
          const selected = value === rating.value;

          return (
            <button
              key={rating.value}
              type="button"
              disabled={disabled}
              aria-pressed={selected}
              onClick={() => onChange(rating.value)}
              className={`rounded-lg border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                selected
                  ? "border-blue-700 bg-blue-50 ring-1 ring-blue-700"
                  : "border-slate-200 bg-white hover:border-slate-400"
              }`}
            >
              <span className="block text-lg font-bold text-slate-900">
                {rating.value}
              </span>
              <span className="mt-1 block text-xs text-slate-600">
                {rating.label}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

