import { formatYears, t, type Role } from "@/content";

export function RoleList({ roles }: { roles: Role[] }) {
  return (
    <ol className="flex flex-col">
      {roles.map((role) => (
        <li
          key={role.id}
          className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-hair py-4 last:border-b"
        >
          <span className="text-label text-quiet tabular-nums">
            {formatYears(role.period)}
          </span>
          <span className="flex flex-col gap-1">
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-lead font-semibold">{role.company}</span>
              <span className="text-small text-quiet">{t(role.title)}</span>
            </span>
            <span className="max-w-reading text-body text-quiet">
              {t(role.summary)}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}
