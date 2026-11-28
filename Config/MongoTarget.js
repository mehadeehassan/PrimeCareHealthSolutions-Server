/** Parse MongoDB target metadata without feeding credentials to URL/log output. */
export function parseMongoTarget(connectionString) {
  const match = String(connectionString || '').match(
    /^(mongodb(?:\+srv)?):\/\/([^/?#]+)(\/[^?#]*)?(?:\?([^#]*))?$/i,
  );
  if (!match) throw new Error('MONGODB_URL is not a valid MongoDB connection string.');

  const [, scheme, authority, path = '/', query = ''] = match;
  const at = authority.lastIndexOf('@');
  const hostAuthority = authority.slice(at + 1);
  const hosts = hostAuthority.split(',').map((entry) => {
    const hostname = entry.trim().replace(/:\d+$/, '').toLowerCase();
    if (!hostname || !/^[a-z0-9.-]+$/.test(hostname)) {
      throw new Error('MONGODB_URL contains an invalid MongoDB host list.');
    }
    return hostname;
  });
  const options = new URLSearchParams(query);
  const usesSrv = scheme.toLowerCase() === 'mongodb+srv:';
  const tlsEnabled = options.get('tls')?.toLowerCase() === 'true' || options.get('ssl')?.toLowerCase() === 'true';
  const isAtlas = hosts.every((host) => host.endsWith('.mongodb.net')) && (usesSrv || tlsEnabled);

  let databaseName = '';
  try {
    databaseName = decodeURIComponent(path.replace(/^\//, ''));
  } catch {
    throw new Error('MONGODB_URL contains an invalid database path.');
  }

  return { hosts, databaseName, isAtlas };
}
