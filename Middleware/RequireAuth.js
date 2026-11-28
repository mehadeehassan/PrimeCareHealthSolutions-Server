import { fromNodeHeaders } from 'better-auth/node';
import { auth } from '../Config/Auth.js';

// Reads the Better Auth session from cookies or a Bearer token (bearer plugin).
export async function requireAuth(req, res, next) {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session?.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    if (session.user.banned === true) {
      return res.status(403).json({ success: false, message: 'This account is suspended.' });
    }

    req.auth = session;
    return next();
  } catch (error) {
    return next(error);
  }
}
