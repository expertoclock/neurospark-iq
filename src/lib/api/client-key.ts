/**
 * Best-effort client key for the profile-creation rate limit. The attempt and
 * answer routes key on the authenticated profile id instead. Never log this.
 */
export function clientKeyFromRequest(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();

  if (forwarded) {
    return forwarded;
  }

  return request.headers.get('x-real-ip')?.trim() || 'direct';
}
