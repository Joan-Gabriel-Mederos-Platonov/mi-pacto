set -eu
npm run check
npm test
npm run build
node node_modules/next/dist/bin/next start -p 3100 > ../server.log 2>&1 &
server=$!
trap 'kill "$server"' EXIT
sleep 1
npm run smoke
node tests/actions.mjs
node tests/pwa.mjs
