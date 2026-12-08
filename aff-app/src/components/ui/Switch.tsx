/** Interrupteur accessible (case à cocher native, rôle switch) avec libellé et aide. */
export function Switch({
  name,
  label,
  help,
  defaultChecked,
}: {
  name: string;
  label: string;
  help?: string;
  defaultChecked?: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-1">
      <span className="flex flex-col gap-0.5">
        <span className="text-[15px] font-semibold">{label}</span>
        {help ? <span className="text-[13px] text-muted">{help}</span> : null}
      </span>
      <input
        type="checkbox"
        role="switch"
        name={name}
        defaultChecked={defaultChecked}
        className="toggle mt-0.5 flex-none border-line-strong bg-surface text-line-strong checked:border-green-dark checked:bg-green-dark checked:text-white"
      />
    </label>
  );
}
