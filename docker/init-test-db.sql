-- Runs once when the container's data volume is first created.
-- A separate database for automated tests, so tests never touch dev data.
CREATE DATABASE events_test OWNER events;
