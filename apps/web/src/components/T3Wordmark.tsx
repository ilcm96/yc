import type { SVGProps } from "react";

import { T3_WORDMARK_PATH } from "./t3WordmarkPath";

/** The YC wordmark in Stack Sans Notch (OFL); it keeps the upstream name so every place that shows the product mark follows it. */
export function T3Wordmark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} viewBox="20 -716 1301 732" xmlns="http://www.w3.org/2000/svg">
      <path d={T3_WORDMARK_PATH} fill="currentColor" />
    </svg>
  );
}
