export interface PageHeaderProps {
  readonly eyebrow: string;
  readonly title: string;
  readonly description: string;
}

export function PageHeader({ description, eyebrow, title }: PageHeaderProps) {
  return (
    <header className="page-header">
      <p className="page-header__eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
  );
}
