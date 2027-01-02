import { chmod, mkdir } from "node:fs/promises";
import { join } from "node:path";

/** Where things are in Atelier's own folder, which is `~/atelier` unless a test says otherwise. */
export interface Layout {
  readonly root: string;
  /** A folder for each session that works in a separate copy. */
  readonly sessions: string;
  /** What the person prefers. They may open it. */
  readonly settings: string;
  /** The database, conversations and permissions. Nobody else's business. */
  readonly data: string;
  readonly database: string;
}

export function layoutOf(root: string): Layout {
  return {
    root,
    sessions: join(root, "sessions"),
    settings: join(root, "settings.json"),
    data: join(root, "data"),
    database: join(root, "data", "atelier.db"),
  };
}

/** Makes the folders that are missing. Only this user can open the data folder. */
export async function makeLayout(root: string): Promise<Layout> {
  const layout = layoutOf(root);
  await mkdir(layout.sessions, { recursive: true });
  await mkdir(layout.data, { recursive: true, mode: 0o700 });
  // The folder may have been there already, with other rights.
  await chmod(layout.data, 0o700);
  return layout;
}
