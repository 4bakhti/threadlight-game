/**
 * A line that Git leaves behind in a half-resolved merge. The formatter rewrites markers in
 * Markdown as nested quotes, so `> > > > > > > branch` counts as well.
 */
const MARKER = /^(?:<{7}|>{7}|\|{7})(?: |$)|^(?:> ){6}>(?: |$)/;

/** Numbers of the lines with a conflict marker, counted from 1. */
export function conflictLines(text: string): number[] {
  return text.split(/\r?\n/).flatMap((line, index) => (MARKER.test(line) ? [index + 1] : []));
}
