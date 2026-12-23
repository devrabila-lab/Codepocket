ALTER TABLE projects ADD COLUMN ai_mode TEXT NOT NULL DEFAULT 'editors';
--> statement-breakpoint
CREATE TABLE assistant (
 id TEXT PRIMARY KEY,
 project TEXT NOT NULL,
 room TEXT NOT NULL,
 author TEXT NOT NULL,
 name TEXT NOT NULL,
 question TEXT NOT NULL,
 file TEXT,
 context TEXT NOT NULL,
 kind TEXT NOT NULL,
 stamp INTEGER NOT NULL,
 state TEXT NOT NULL,
 answer TEXT,
 responder TEXT,
 finished INTEGER
);
--> statement-breakpoint
CREATE INDEX room_assistant ON assistant(room, stamp);
--> statement-breakpoint
CREATE INDEX assistant_limits ON assistant(kind, stamp);
