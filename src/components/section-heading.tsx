export function SectionHeading({ id, label, title, children }: {
  id: string;
  label: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="section-heading">
      <p className="eyebrow"><span className="eyebrow-mark" aria-hidden="true" />{label}</p>
      <h2 id={id}>{title}</h2>
      {children && <p className="section-description">{children}</p>}
    </div>
  );
}
