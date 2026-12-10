
import { hashPassword, verifyPassword } from "./utils/password.js";
import {
  createSessionToken,
  hashSessionToken,
  sessionCookie,
  clearSessionCookie,
  SESSION_TTL_SECONDS,
} from "./utils/session.js";


const json = (data, status = 200, headers = {}) =>
  Response.json(data, {
    status,
    headers: {
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
      ...headers,
    },
  });

const usernamePattern = /^[a-zA-Z0-9_-]{3,30}$/;

function getCookie(request, name) {
  const cookieHeader = request.headers.get("Cookie") || "";

  for (const part of cookieHeader.split(";")) {
    const item = part.trim();
    const separator = item.indexOf("=");

    if (separator < 0) continue;

    if (item.slice(0, separator) === name) {
      return item.slice(separator + 1);
    }
  }

  return null;
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

async function createLoginSession(request, env, user) {
  const token = createSessionToken();
  const tokenHash = await hashSessionToken(token);
  const expiresAt = new Date(
    Date.now() + SESSION_TTL_SECONDS * 1000
  ).toISOString();

  await env.privnote_db
    .prepare(
      `INSERT INTO sessions (user_id, token_hash, expires_at)
       VALUES (?, ?, ?)`
    )
    .bind(user.id, tokenHash, expiresAt)
    .run();

  return json(
    {
      user: {
        id: user.id,
        username: user.username,
      },
    },
    200,
    {
      "Set-Cookie": sessionCookie(token),
      "Cache-Control": "no-store",
    }
  );
}

async function getCurrentUser(request, env) {
  const token = getCookie(request, "__Host-privnote_session");
  if (!token) return null;

  const tokenHash = await hashSessionToken(token);

  const result = await env.privnote_db
    .prepare(
      `SELECT users.id, users.username
       FROM sessions
       JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ?
         AND sessions.expires_at > ?
       LIMIT 1`
    )
    .bind(tokenHash, new Date().toISOString())
    .first();

  return result || null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const origin = request.headers.get("Origin");

    if (
      ["POST", "PUT", "PATCH", "DELETE"].includes(request.method) &&
      origin !== url.origin
    ) {
      return json({ error: "Invalid request origin." }, 403);
    }

    if (!url.pathname.startsWith("/api/")) {
      const response = await env.ASSETS.fetch(request);
      const headers = new Headers(response.headers);

      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("X-Frame-Options", "DENY");
      headers.set(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'"
      );



      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }


    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Allow": "GET, POST, OPTIONS",
        },
      });
    }

    if (url.pathname === "/api/register" && request.method === "POST") {
      const body = await readJson(request);

      if (!body || typeof body.username !== "string" ||
        typeof body.password !== "string") {
        return json({ error: "Please enter a username and password." }, 400);
      }

      const username = body.username.trim();
      const password = body.password;

      if (!usernamePattern.test(username)) {
        return json(
          { error: "Username must be 3–30 characters using letters, numbers, _ or -." },
          400
        );
      }

      if (password.length < 8 || password.length > 128) {
        return json(
          { error: "Password must be between 8 and 128 characters." },
          400
        );
      }

      const existing = await env.privnote_db
        .prepare("SELECT id FROM users WHERE username = ? LIMIT 1")
        .bind(username)
        .first();

      if (existing) {
        return json({ error: "That username is already taken." }, 409);
      }

      const passwordHash = await hashPassword(password);

      try {
        const result = await env.privnote_db
          .prepare(
            "INSERT INTO users (username, password_hash) VALUES (?, ?)"
          )
          .bind(username, passwordHash)
          .run();

        const user = {
          id: result.meta.last_row_id,
          username,
        };

        return await createLoginSession(request, env, user);
      } catch (error) {
        const duplicate = await env.privnote_db
          .prepare("SELECT id FROM users WHERE username = ? LIMIT 1")
          .bind(username)
          .first();

        if (duplicate) {
          return json({ error: "That username is already taken." }, 409);
        }

        console.error("Registration failed:", error);
        return json({ error: "Registration failed. Please try again." }, 500);
      }
    }

    if (url.pathname === "/api/login" && request.method === "POST") {
      const body = await readJson(request);

      if (!body || typeof body.username !== "string" ||
        typeof body.password !== "string") {
        return json({ error: "Please enter your username and password." }, 400);
      }

      const username = body.username.trim();

      if (!usernamePattern.test(username) || body.password.length > 128) {
        return json({ error: "Invalid username or password." }, 400);
      }

      const user = await env.privnote_db
        .prepare(
          "SELECT id, username, password_hash FROM users WHERE username = ? LIMIT 1"
        )
        .bind(username)
        .first();

      if (!user || !(await verifyPassword(body.password, user.password_hash))) {
        return json({ error: "Invalid username or password." }, 401);
      }

      return createLoginSession(request, env, user);
    }

    if (url.pathname === "/api/session" && request.method === "GET") {
      const user = await getCurrentUser(request, env);

      if (!user) {
        return json({ user: null }, 200, { "Cache-Control": "no-store" });
      }

      return json({ user }, 200, { "Cache-Control": "no-store" });
    }

    if (url.pathname === "/api/logout" && request.method === "POST") {
      const token = getCookie(request, "__Host-privnote_session");

      if (token) {
        const tokenHash = await hashSessionToken(token);

        await env.privnote_db
          .prepare("DELETE FROM sessions WHERE token_hash = ?")
          .bind(tokenHash)
          .run();
      }

      return json(
        { message: "Signed out successfully." },
        200,
        {
          "Set-Cookie": clearSessionCookie(),
          "Cache-Control": "no-store",
        }
      );
    }


    // List the logged-in user's notes
    if (url.pathname === "/api/notes" && request.method === "GET") {
      const user = await getCurrentUser(request, env);

      if (!user) {
        return json({ error: "Please sign in first." }, 401);
      }

      const result = await env.privnote_db
        .prepare(
          `SELECT id, title, content, category, is_favorite, color,
       created_at, updated_at
           FROM notes
           WHERE user_id = ?
           ORDER BY updated_at DESC`
        )
        .bind(user.id)
        .all();

      return json({ notes: result.results }, 200, {
        "Cache-Control": "no-store",
      });
    }

    // Create a note for the logged-in user
    if (url.pathname === "/api/notes" && request.method === "POST") {
      const user = await getCurrentUser(request, env);

      if (!user) {
        return json({ error: "Please sign in first." }, 401);
      }

      const body = await readJson(request);

      if (
        !body ||
        typeof body.title !== "string" ||
        typeof body.content !== "string" ||
        typeof body.category !== "string"
      ) {
        return json({ error: "Invalid note details." }, 400);
      }

      const title = body.title.trim();
      const content = body.content.trim();
      const category = body.category.trim();
      const allowedColors = [
        "yellow", "lilac", "blue", "peach", "green", "pink"
      ];

      const color = allowedColors.includes(body.color)
        ? body.color
        : "yellow";

      if (!title || !content || !category ||
        title.length > 200 || content.length > 20000 ||
        category.length > 50) {
        return json({ error: "Please check your note details." }, 400);
      }

      const result = await env.privnote_db
        .prepare(
          `INSERT INTO notes(user_id, title, content, category, color)
 VALUES(?, ?, ?, ?, ?)`
        )
        .bind(user.id, title, content, category, color)
        .run();

      return json(
        { message: "Note saved.", id: result.meta.last_row_id },
        201,
        { "Cache-Control": "no-store" }
      );
    }


    // Update a note owned by the logged-in user
    const noteMatch = url.pathname.match(/^\/api\/notes\/(\d+)$/);

    if (noteMatch && request.method === "PUT") {
      const user = await getCurrentUser(request, env);

      if (!user) {
        return json({ error: "Please sign in first." }, 401);
      }

      const noteId = Number(noteMatch[1]);
      const body = await readJson(request);

      if (
        !body ||
        typeof body.title !== "string" ||
        typeof body.content !== "string" ||
        typeof body.category !== "string"
      ) {
        return json({ error: "Invalid note details." }, 400);
      }

      const title = body.title.trim();
      const content = body.content.trim();
      const category = body.category.trim();

      if (!title || !content || !category ||
        title.length > 200 || content.length > 20000 ||
        category.length > 50) {
        return json({ error: "Please check your note details." }, 400);
      }

      const result = await env.privnote_db
        .prepare(
          `UPDATE notes
           SET title = ?, content = ?, category = ?,
               updated_at = datetime('now')
           WHERE id = ? AND user_id = ?`
        )
        .bind(title, content, category, noteId, user.id)
        .run();

      if (result.meta.changes === 0) {
        return json({ error: "Note not found." }, 404);
      }

      return json({ message: "Note updated." }, 200, {
        "Cache-Control": "no-store",
      });
    }

    // Update favorite status for a note owned by the logged-in user
    if (noteMatch && request.method === "PATCH") {
      const user = await getCurrentUser(request, env);

      if (!user) {
        return json({ error: "Please sign in first." }, 401);
      }

      const body = await readJson(request);

      if (!body || typeof body.is_favorite !== "boolean") {
        return json({ error: "Invalid favorite status." }, 400);
      }

      const noteId = Number(noteMatch[1]);

      const result = await env.privnote_db
        .prepare(
          `UPDATE notes
           SET is_favorite = ?, updated_at = datetime('now')
           WHERE id = ? AND user_id = ?`
        )
        .bind(body.is_favorite ? 1 : 0, noteId, user.id)
        .run();

      if (result.meta.changes === 0) {
        return json({ error: "Note not found or favorite status unchanged." }, 404);
      }

      return json({ message: "Favorite status updated." }, 200, {
        "Cache-Control": "no-store",
      });
    }

    // Delete a note owned by the logged-in user
    if (noteMatch && request.method === "DELETE") {
      const user = await getCurrentUser(request, env);

      if (!user) {
        return json({ error: "Please sign in first." }, 401);
      }

      const noteId = Number(noteMatch[1]);

      const result = await env.privnote_db
        .prepare(
          "DELETE FROM notes WHERE id = ? AND user_id = ?"
        )
        .bind(noteId, user.id)
        .run();

      if (result.meta.changes === 0) {
        return json({ error: "Note not found." }, 404);
      }

      return json({ message: "Note deleted." }, 200, {
        "Cache-Control": "no-store",
      });
    }


    return json({ error: "API route not found." }, 404);
  },
};
