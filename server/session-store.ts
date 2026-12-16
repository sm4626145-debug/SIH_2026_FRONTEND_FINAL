import session from "express-session";
import type { SessionData } from "express-session";
import { prisma } from "./prisma";

const DEFAULT_SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

export class PrismaSessionStore extends session.Store {
  get(
    sid: string,
    callback: (error: unknown, session?: SessionData | null) => void,
  ): void {
    void prisma.session
      .findUnique({ where: { sid } })
      .then(async (record) => {
        if (!record) {
          callback(null, null);
          return;
        }

        if (record.expiresAt.getTime() <= Date.now()) {
          await prisma.session.deleteMany({ where: { sid } });
          callback(null, null);
          return;
        }

        callback(null, JSON.parse(record.data) as SessionData);
      })
      .catch((error: unknown) => callback(error));
  }

  set(
    sid: string,
    value: SessionData,
    callback?: (error?: unknown) => void,
  ): void {
    const expiresAt = value.cookie.expires
      ? new Date(value.cookie.expires)
      : new Date(Date.now() + DEFAULT_SESSION_LIFETIME_MS);

    void prisma.session
      .upsert({
        where: { sid },
        create: { sid, data: JSON.stringify(value), expiresAt },
        update: { data: JSON.stringify(value), expiresAt },
      })
      .then(() => callback?.())
      .catch((error: unknown) => callback?.(error));
  }

  destroy(sid: string, callback?: (error?: unknown) => void): void {
    void prisma.session
      .deleteMany({ where: { sid } })
      .then(() => callback?.())
      .catch((error: unknown) => callback?.(error));
  }

  touch(
    sid: string,
    value: SessionData,
    callback?: () => void,
  ): void {
    const expiresAt = value.cookie.expires
      ? new Date(value.cookie.expires)
      : new Date(Date.now() + DEFAULT_SESSION_LIFETIME_MS);

    void prisma.session
      .updateMany({
        where: { sid },
        data: { expiresAt },
      })
      .then(() => callback?.())
      .catch((error: unknown) => {
        console.error("Could not refresh a session expiry:", error);
        callback?.();
      });
  }
}
