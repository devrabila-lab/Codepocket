CREATE TABLE repositories (
 project TEXT PRIMARY KEY, repo TEXT NOT NULL, branch TEXT NOT NULL, codex TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE tracked (
 file TEXT PRIMARY KEY, sha TEXT NOT NULL, original TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE proposals (
 project TEXT NOT NULL, key TEXT NOT NULL, head TEXT NOT NULL, title TEXT NOT NULL,
 actor TEXT NOT NULL, stamp INTEGER NOT NULL, number INTEGER,
 PRIMARY KEY(project,key)
);
