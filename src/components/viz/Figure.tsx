import type { ReactNode } from 'react';

export interface FigureProps {
  title?: string;
  /** Rendered below the figure; the place for the commentary on the data. */
  caption?: ReactNode;
  /** Control panel, placed beside the canvas on wide screens. */
  controls?: ReactNode;
  children: ReactNode;
}

/** Shared chrome for every interactive figure, so widgets look consistent across notes. */
export default function Figure({ title, caption, controls, children }: FigureProps) {
  return (
    <figure className="viz-figure">
      {title && <div className="viz-figure-title">{title}</div>}
      <div className={controls ? 'viz-figure-body has-controls' : 'viz-figure-body'}>
        <div className="viz-figure-canvas">{children}</div>
        {controls && <div className="viz-figure-controls">{controls}</div>}
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
