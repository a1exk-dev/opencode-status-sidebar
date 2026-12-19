// GitHub ends an annotation at a raw newline and decodes %25, %0D, and %0A in the message.
export function errorAnnotation(message: string): string {
  const encoded = message.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
  return `::error::${encoded}`;
}
