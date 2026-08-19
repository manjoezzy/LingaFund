#!/bin/bash
set -e

TOKEN="${1:-$GITHUB_TOKEN}"

if [ -z "$TOKEN" ]; then
  echo "Usage: ./push_to_github.sh <YOUR_GITHUB_TOKEN_OR_PAT>"
  exit 1
fi

echo "Configuring git remote with provided token..."
git remote set-url origin "https://manjoezzy:${TOKEN}@github.com/manjoezzy/LingaFund.git"

echo "Pushing main branch to GitHub repository (manjoezzy/LingaFund)..."
git push -u origin main --force

echo "Success! LingaFund repository updated on GitHub: https://github.com/manjoezzy/LingaFund"
