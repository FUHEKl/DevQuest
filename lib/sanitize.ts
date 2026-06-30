export function sanitizeText(input: string, maxLength: number): string {
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .trim()
    .slice(0, maxLength);
}

export function sanitizeUsername(input: string): string {
  return input.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20);
}
