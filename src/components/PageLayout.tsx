import { useRef, type ComponentPropsWithoutRef } from 'react';

export default function PageLayout({
  children,
  className = '',
  ...props
}: ComponentPropsWithoutRef<'main'>) {
  const content = useRef<HTMLElement>(null);
  return (
    <>
      <a
        href="#main-content"
        className="skip-link"
        onClick={(event) => {
          event.preventDefault();
          content.current?.focus();
        }}
      >
        Skip to main content
      </a>
      <main
        {...props}
        id="main-content"
        ref={content}
        tabIndex={-1}
        className={`page-layout ${className}`}
      >
        {children}
      </main>
    </>
  );
}
