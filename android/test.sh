#!/bin/sh
set -eu
cd "$(dirname "$0")"
dir=$(mktemp -d "${TMPDIR:-/tmp}/cp-tests.XXXXXXXX")
trap 'rm -rf -- "$dir"' EXIT
if [ -z "${JSON_JAR:-}" ]; then
 JSON_JAR="$dir/json.jar"
 curl -fsSL https://repo.maven.apache.org/maven2/org/json/json/20250107/json-20250107.jar -o "$JSON_JAR"
fi
echo "85d4c1ab192d3117fd02c7fff1ec0fe63ade45cf56def7fe950ef060cf06e99f  $JSON_JAR" | sha256sum -c -
javac -encoding UTF-8 -cp "$JSON_JAR" -d "$dir" src/Rules.java src/GitHub.java tests/ClientTest.java
java -ea -cp "$dir:$JSON_JAR" win.rollsgame.codepocket.ClientTest "$@"
