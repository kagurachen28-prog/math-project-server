# Security: Git History Cleanup Guide

> ## 🚨 CRITICAL SECURITY WARNING
>
> **Sensitive credentials (JWT_SECRET, SESSION_SECRET, OAuth secrets, admin passwords)
> are still accessible in this repository's git history.** Merging this PR removes the
> files from the working tree, but **does NOT erase them from past commits**.
>
> Anyone with read access to this repo can retrieve the secrets right now:
> ```bash
> git log --all --oneline -- .env
> git show <commit-hash>:.env
> ```
>
> **The repo owner MUST run the cleanup script below AND rotate every exposed
> credential.** Until both steps are complete, all secrets should be considered
> compromised.

---

## Problem

Several files containing sensitive data were committed to the repository before `.gitignore` rules were added:

| File | Issue | Status |
|------|-------|--------|
| `.env` | Contains `JWT_SECRET`, `SESSION_SECRET`, admin credentials, OAuth secrets | Removed from tracking, **still in git history** |
| `knowledge.db` | SQLite database at repo root | Removed from tracking in this PR |
| `data/backup/knowledge_backup.db` | 7.2 MB database backup | Removed from tracking in this PR |
| `data/backup/knowledge_detailed_description_*.db` | 14 MB database backup | Removed from tracking in this PR |

Even though these files are now in `.gitignore` and untracked, **anyone with repo access can still retrieve the secrets from git history** using commands like:

```bash
git log --all --oneline -- .env
git show <commit-hash>:.env
```

## Solution

### Step 1: Clean Git History (repo owner action required)

Git history rewriting can only be done by the repo owner. We've provided an automated script:

```bash
# 1. Make a FRESH clone (required by git-filter-repo)
git clone https://github.com/iamtouchskyer/math-project-server.git math-project-server-clean
cd math-project-server-clean

# 2. Install git-filter-repo
pip install git-filter-repo

# 3. Run the cleanup script
bash scripts/clean-git-history.sh

# 4. Force-push
git push origin --force --all
git push origin --force --tags
```

### Step 2: Rotate All Exposed Credentials

**This is critical** — even after cleaning git history, the secrets may have been cached by GitHub, cloned by others, or indexed by bots. Rotate everything:

- [ ] `JWT_SECRET` — Generate a new random 256-bit key
- [ ] `SESSION_SECRET` — Generate a new random 256-bit key
- [ ] `ADMIN_USERNAME` / `ADMIN_PASSWORD` — Change admin credentials
- [ ] `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — Rotate in Google Cloud Console
- [ ] `STRIPE_SECRET_KEY` / `STRIPE_PUBLISHABLE_KEY` — Roll keys in Stripe Dashboard
- [ ] `APPLE_CLIENT_ID` / `APPLE_TEAM_ID` / `APPLE_KEY_ID` — Update in Apple Developer
- [ ] `WECHAT_APP_ID` / `WECHAT_APP_SECRET` — Rotate in WeChat Developer Platform

### Step 3: Notify Collaborators

After force-pushing, all existing clones will be out of sync. Collaborators need to:

```bash
# Option A: Re-clone (recommended)
rm -rf math-project-server
git clone https://github.com/iamtouchskyer/math-project-server.git

# Option B: Reset existing clone
cd math-project-server
git fetch origin
git reset --hard origin/main
```

### Step 4: Verify

```bash
# These should all return no results:
git log --all --full-history -- .env
git log --all --full-history -- .env.development
git log --all --full-history -- knowledge.db
git log --all --full-history -- data/backup/knowledge_backup.db
```

## Prevention

The following safeguards are now in place:

1. **`.gitignore`** — Blocks `.env*`, `*.db`, `*.sqlite`, `*.sqlite3` files
2. **`.env.example`** — Provides a template with placeholder values
3. **This guide** — Documents the cleanup process

### Recommended: Add a Pre-commit Hook

Add this to `.git/hooks/pre-commit` to prevent accidental commits of sensitive files:

```bash
#!/bin/bash
# Prevent committing sensitive files
SENSITIVE_PATTERNS=("\.env$" "\.env\." "\.db$" "\.sqlite" "secret" "password")
STAGED_FILES=$(git diff --cached --name-only)

for file in $STAGED_FILES; do
    for pattern in "${SENSITIVE_PATTERNS[@]}"; do
        if echo "$file" | grep -qiE "$pattern"; then
            echo "❌ Blocked: '$file' matches sensitive pattern '$pattern'"
            echo "   If intentional, use: git commit --no-verify"
            exit 1
        fi
    done
done
```

## References

- [git-filter-repo documentation](https://github.com/newren/git-filter-repo)
- [GitHub: Removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)
- [BFG Repo-Cleaner](https://rtyley.github.io/bfg-repo-cleaner/) (alternative tool)
