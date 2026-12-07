#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
task="${1:-}"
job="${2:-}"
[[ "$task" == update || "$task" == deploy ]] || exit 2
[[ "$job" =~ ^[0-9]{8}T[0-9]{6}Z-[0-9]+$ ]] || exit 2
umask 077
export GIT_TERMINAL_PROMPT=0
finish() {
  code=$?
  printf '%s\n' "$code" >".local/server/jobs/$job.exit.tmp"
  mv -- ".local/server/jobs/$job.exit.tmp" ".local/server/jobs/$job.exit"
  if [[ "$code" == 0 ]]; then echo 'Фоновая операция завершена успешно.'
  else echo "Фоновая операция завершилась с ошибкой ($code). См. журнал выше и ./langplot status."; fi
}
trap finish EXIT
echo "LangPlot: $task; начало $(date -u +%FT%TZ)"
# Do not exec: this parent owns the exit journal and retains the operation lock
# even when the update wrapper execs the newly downloaded deploy wrapper.
bash ./langplot "$task"
