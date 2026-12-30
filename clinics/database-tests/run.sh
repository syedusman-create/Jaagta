#!/bin/sh
# Builds a throwaway database from the migrations and checks who can see what.
# Uses the usual PG* variables and needs a superuser: PGHOST=localhost PGUSER=postgres sh database-tests/run.sh
set -e
cd "$(dirname "$0")/.."
db=jaagta_clinics_test
sql="psql -v ON_ERROR_STOP=1 -q"
$sql -d postgres -c "drop database if exists $db" -c "create database $db"
$sql -d $db -f database-tests/stub.sql
for f in migrations/*.sql; do { echo 'set role amplify_admin;'; cat "$f"; } | $sql -d $db -1; done
$sql -d $db -f database-tests/access.sql
echo "Database checks passed."
