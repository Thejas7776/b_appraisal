
"use client";

type Team = {
  id: string;
  team_name: string;
};

type TeamSelectorProps = {
  teams: Team[];
  value: string;
  onChange: (teamId: string) => void;
  disabled?: boolean;
};

export default function TeamSelector({
  teams,
  value,
  onChange,
  disabled = false,
}: TeamSelectorProps) {
  return (
    <div className="space-y-2">
      <label
        htmlFor="team-selector"
        className="block text-sm font-medium text-slate-700"
      >
        Select Team
      </label>

      <select
        id="team-selector"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100"
      >
        <option value="">All teams</option>

        {teams.map((team) => (
          <option key={team.id} value={team.id}>
            {team.team_name}
          </option>
        ))}
      </select>
    </div>
  );
}
