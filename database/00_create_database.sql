-- Run once as the postgres superuser (psql -U postgres -f database/00_create_database.sql)
-- Creates the application database. Tables and sample data are created automatically by
-- Flyway when the Spring Boot backend starts (backend/src/main/resources/db/migration).
-- 01_schema.sql and 02_seed_data.sql in this folder are copies of those migrations for
-- reference or manual setup - do NOT run them manually if you let the backend migrate.
CREATE DATABASE namma_thottam ENCODING 'UTF8';
