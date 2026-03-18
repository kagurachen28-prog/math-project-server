#!/usr/bin/env bash
# =============================================================================
# clean-git-history.sh — Remove sensitive files from git history
# =============================================================================
#
# This script uses git-filter-repo to permanently remove files that were
# accidentally committed to git history, including:
#   - .env files (containing secrets like JWT_SECRET, SESSION_SECRET, etc.)
#   - .db files (SQLite database backups)
#
# ⚠️  IMPORTANT: This rewrites git history. All collaborators must re-clone
#     the repository after this is run.
#
# Prerequisites:
#   pip install git-filter-repo
#
# Usage:
#   1. Make a FRESH clone of the repo (required by git-filter-repo)
#      git clone https://github.com/iamtouchskyer/math-project-server.git math-project-server-clean
#      cd math-project-server-clean
#
#   2. Run this script:
#      bash scripts/clean-git-history.sh
#
#   3. Verify the cleanup worked:
#      git log --all --full-history -- .env          # should return nothing
#      git log --all --full-history -- knowledge.db   # should return nothing
#
#   4. Force-push to GitHub:
#      git push origin --force --all
#      git push origin --force --tags
#
#   5. ROTATE ALL CREDENTIALS that were exposed:
#      - JWT_SECRET
#      - SESSION_SECRET
#      - Google OAuth credentials
#      - Stripe API keys
#      - Apple Sign-In configuration
#      - WeChat OAuth secrets
#      - Admin credentials
#
# =============================================================================

set -euo pipefail

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}╔══════════════════════════════════════════════════════╗${NC}"
echo -e "${YELLOW}║  Git History Cleanup — Removing Sensitive Files     ║${NC}"
echo -e "${YELLOW}╚══════════════════════════════════════════════════════╝${NC}"
echo ""

# Check prerequisites
if ! command -v git-filter-repo &> /dev/null; then
    echo -e "${RED}Error: git-filter-repo is not installed.${NC}"
    echo "Install it with: pip install git-filter-repo"
    exit 1
fi

# Verify we're in a git repo
if ! git rev-parse --is-inside-work-tree &> /dev/null; then
    echo -e "${RED}Error: Not in a git repository.${NC}"
    exit 1
fi

# Show what will be removed
echo -e "${YELLOW}Files to remove from history:${NC}"
echo ""

FILES_TO_REMOVE=(
    ".env"
    ".env.development"
    ".env.local"
    "knowledge.db"
    "data/backup/knowledge_backup.db"
    "data/backup/knowledge_detailed_description_2025-04-21T00-33-06-807Z.db"
)

for file in "${FILES_TO_REMOVE[@]}"; do
    COMMITS=$(git log --all --oneline -- "$file" 2>/dev/null | wc -l)
    if [ "$COMMITS" -gt 0 ]; then
        echo -e "  ${RED}✗${NC} $file (found in $COMMITS commits)"
    else
        echo -e "  ${GREEN}✓${NC} $file (not found — already clean)"
    fi
done

echo ""
echo -e "${YELLOW}⚠️  This will PERMANENTLY rewrite git history.${NC}"
echo -e "${YELLOW}   All collaborators must re-clone after this.${NC}"
echo ""
read -p "Continue? (yes/no): " CONFIRM

if [ "$CONFIRM" != "yes" ]; then
    echo "Aborted."
    exit 0
fi

echo ""
echo -e "${GREEN}Running git-filter-repo...${NC}"

# Build the filter-repo arguments
ARGS=""
for file in "${FILES_TO_REMOVE[@]}"; do
    ARGS="$ARGS --path $file"
done

# Run git-filter-repo to remove the files
git filter-repo --invert-paths $ARGS --force

echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║  ✅ Cleanup complete!                               ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "Next steps:"
echo -e "  1. Verify: ${YELLOW}git log --all --full-history -- .env${NC}"
echo -e "  2. Re-add remote: ${YELLOW}git remote add origin https://github.com/iamtouchskyer/math-project-server.git${NC}"
echo -e "  3. Force-push: ${YELLOW}git push origin --force --all && git push origin --force --tags${NC}"
echo -e "  4. ${RED}ROTATE ALL EXPOSED CREDENTIALS${NC}"
echo -e "  5. Tell collaborators to re-clone"
echo ""
