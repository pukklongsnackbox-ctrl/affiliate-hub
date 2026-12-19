import type { ReactNode } from "react";

type Props = {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
};

// กล่องกระจกแยกส่วนของหน้าจอ
export default function SectionCard({
  title,
  description,
  action,
  children,
  className = "",
}: Props) {
  return (
    <section
      className={`rounded-[28px] border border-line bg-surface p-5 shadow-glass md:p-6 ${className}`}
    >
      {(title || action) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-base font-semibold">{title}</h2>}
            {description && (
              <p className="mt-0.5 text-sm text-muted">{description}</p>
            )}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}