// Tiny class-name joiner: cn('a', cond && 'b', undefined) -> 'a b'
export function cn(...parts) {
  return parts.filter(Boolean).join(' ');
}
