CREATE TABLE projects (id TEXT PRIMARY KEY, title TEXT NOT NULL, owner TEXT NOT NULL, sample INTEGER NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX owned ON projects(owner);
--> statement-breakpoint
CREATE TABLE access (project TEXT NOT NULL, scope TEXT NOT NULL, email TEXT NOT NULL, role TEXT NOT NULL, PRIMARY KEY(project,scope,email));
--> statement-breakpoint
CREATE INDEX shared ON access(email, project);
--> statement-breakpoint
CREATE TABLE rooms (id TEXT PRIMARY KEY, project TEXT NOT NULL, title TEXT NOT NULL, UNIQUE(project,title));
--> statement-breakpoint
CREATE TABLE files (id TEXT PRIMARY KEY, project TEXT NOT NULL, name TEXT NOT NULL, rev INTEGER NOT NULL, data TEXT NOT NULL, UNIQUE(project,name));
--> statement-breakpoint
CREATE TABLE messages (id TEXT PRIMARY KEY, room TEXT NOT NULL, author TEXT NOT NULL, name TEXT NOT NULL, body TEXT NOT NULL, file TEXT, stamp INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX timeline ON messages(room,stamp);
--> statement-breakpoint
CREATE TABLE people (id TEXT PRIMARY KEY, email TEXT NOT NULL, name TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE presence (project TEXT NOT NULL, person TEXT NOT NULL, room TEXT, stamp INTEGER NOT NULL, PRIMARY KEY(project,person));
