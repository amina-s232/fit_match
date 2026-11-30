## Known limits (for now)

- Tokens last 60 minutes and there is no refresh token, so users log in again after that.
- No rate limiting. Someone could try passwords as fast as the server answers. Add limits before any public deployment.
- No email verification and no password reset.
- Uploaded images are stored unencrypted on the server's disk, and nothing deletes them when a chart is deleted (there is no delete endpoint yet).
- The server needs HTTPS in production, or tokens and passwords travel in the clear.
- A chart read takes as long as the model takes, inside the request.
- The recommendation history stores the size and reasons, but not which measurements were used at the time. If a user changes their measurements later, old entries still make sense, but you cannot recompute them exactly.
