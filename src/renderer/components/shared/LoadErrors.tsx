import { observer } from "mobx-react";
import { type LoadErrorsSource, loadErrorMessage, loadErrorsText } from "../../utils/load-errors";
import style from "./load-errors.module.scss";

import type React from "react";

export interface LoadErrorsProps {
  sources: LoadErrorsSource[];
  /** What to show when every source was read, such as "None" for an empty store. */
  children?: React.ReactNode;
}

/**
 * Which of the stores a view reads could not be loaded, or only in part, and why, a line for each, with the messages of
 * the API server in its tooltip; the children when all of them could. An observer: it reads the `loadErrors` of the
 * stores while it renders.
 */
export const LoadErrors = observer(function LoadErrors({ sources, children }: LoadErrorsProps) {
  const failed = sources.flatMap((source) => {
    const text = loadErrorsText(source);
    return text === undefined ? [] : [{ source, text }];
  });
  if (failed.length === 0) return <>{children}</>;

  return (
    <>
      {failed.map(({ source, text }) => (
        <div
          key={source.kind}
          className={style.loadErrors}
          title={source.store?.loadErrors.map(loadErrorMessage).join("\n")}
        >
          {text}
        </div>
      ))}
    </>
  );
});
