#!/usr/bin/env bash
# Выпуск: публикует закоммиченную папку kyiv/ текущей ветки в репозиторий игры и ждёт GitHub Pages.
# Запуск из любого места репозитория: bash kyiv/tools/release.sh
set -euo pipefail
REPO="${KYIV_REPO:-danilkokryuk-debug/kyiv-vystoiaty}"
SITE="https://${REPO%%/*}.github.io/${REPO#*/}/"

ROOT=$(git rev-parse --show-toplevel); cd "$ROOT"
[ -z "$(git status --porcelain -- kyiv)" ] || echo "ВНИМАНИЕ: в kyiv/ есть незакоммиченные правки — они НЕ попадут в выпуск."
SRC=$(git rev-parse --short HEAD)
VERSION=$(git show HEAD:kyiv/js/game.js | sed -n "s/.*const VERSION = '\([^']*\)'.*/\1/p" | head -1)
[ -n "$VERSION" ] || { echo "Не нашёл VERSION в kyiv/js/game.js"; exit 1; }

TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
git clone -q "https://github.com/$REPO.git" "$TMP/site"
cd "$TMP/site"
# автор коммита — как в основном репозитории (там он может быть задан локально)
git config user.name "$(git -C "$ROOT" config user.name)"; git config user.email "$(git -C "$ROOT" config user.email)"
git rm -rq --ignore-unmatch . >/dev/null
git -C "$ROOT" archive HEAD:kyiv | tar -x
touch .nojekyll
git add -A
if git diff --cached --quiet; then echo "Нечего выпускать: сайт уже совпадает с $SRC."; else
  git commit -qm "Выпуск $VERSION (из $SRC)"
  git push -q origin HEAD:main
fi
SHA=$(git rev-parse HEAD)

echo "Жду сборку GitHub Pages для ${SHA:0:7}…"
for i in $(seq 1 60); do
  read -r ST BSHA < <(gh api "repos/$REPO/pages/builds/latest" --jq '.status + " " + .commit' 2>/dev/null || echo "none -")
  [ "$ST" = errored ] && [ "$BSHA" = "$SHA" ] && { echo "Сборка Pages упала"; exit 1; }
  [ "$ST" = built ] && [ "$BSHA" = "$SHA" ] && break
  sleep 10
done
# CDN Pages обновляется не мгновенно — ждём, пока отдаст новую VERSION.
for i in $(seq 1 30); do
  JS=$(curl -fsS "${SITE}js/game.js?nocache=$RANDOM" || true)  # без пайпа: grep -q + pipefail ломал проверку
  if [[ "$JS" == *"const VERSION = '$VERSION'"* ]]; then
    echo "Готово: $SITE — версия $VERSION (из $SRC)"; exit 0
  fi
  sleep 10
done
echo "Сайт не отдаёт версию $VERSION: проверь $SITE вручную"; exit 1
