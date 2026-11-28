import { fromNodeHeaders } from 'better-auth/node';
import { auth } from '../Config/Auth.js';
import { sendSuccess } from '../Utils/Response.js';
import { loadPermissions } from '../Middleware/RequirePermission.js';

export const AuthController = {
  async me(req, res) {
    const permissions = [...await loadPermissions(req.auth.user)];
    return sendSuccess(
      res,
      {
        user: req.auth.user,
        session: {
          id: req.auth.session.id,
          expiresAt: req.auth.session.expiresAt,
        },
        permissions,
      },
      { message: 'Authenticated.' },
    );
  },

  async logout(req, res) {
    const response = await auth.api.signOut({
      headers: fromNodeHeaders(req.headers),
      asResponse: true,
    });

    // Copy every Set-Cookie header individually so the session cookie is
    // cleared correctly.
    const cookies =
      typeof response.headers.getSetCookie === 'function'
        ? response.headers.getSetCookie()
        : [];
    for (const cookie of cookies) res.append('set-cookie', cookie);

    if (!response.ok) {
      const body = await response.text();
      res.status(response.status);
      if (body) {
        return res
          .type(response.headers.get('content-type') || 'application/json')
          .send(body);
      }
    }

    return sendSuccess(res, undefined, { message: 'Signed out.' });
  },
};
