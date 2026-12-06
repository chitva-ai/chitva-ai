# Claude Code adapter

The project's agent context lives in `AGENTS.md`, which is shared by every AI tool. Claude Code imports it here:

@AGENTS.md

Claude-specific notes:
- Maintainer-only notes go in `CLAUDE.local.md` (git-ignored; Claude Code loads it automatically).
- Start a session with `npm run doctor`; finish a change with `npm run check`.
