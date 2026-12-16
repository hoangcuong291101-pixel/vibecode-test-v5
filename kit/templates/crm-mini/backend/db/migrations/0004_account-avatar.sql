-- The id of the avatar's files row; NULL without a picture. The picture URL is /api/files/<id>.
ALTER TABLE users ADD COLUMN avatar_file_id INTEGER NULL REFERENCES files(id) ON DELETE SET NULL;
