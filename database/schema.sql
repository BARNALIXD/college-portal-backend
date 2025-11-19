-- Create database
CREATE DATABASE IF NOT EXISTS college_portal;

USE college_portal;

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role ENUM('student', 'admin') NOT NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Resources table
CREATE TABLE IF NOT EXISTS resources (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  fileUrl TEXT NOT NULL,
  publicId VARCHAR(255) NOT NULL,
  uploadedBy INT NOT NULL,
  status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
  uploadedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (uploadedBy) REFERENCES users(id) ON DELETE CASCADE
);

-- Insert sample admin user (password: admin123)
INSERT INTO users (name, email, password, role) VALUES
('Admin User', 'admin@college.com', '$2a$10$qvY5rXqHQKZXvJ5h1yJz5OvVYcLLjK5ZJwR.5PqHPx6H5GxYxHYPy', 'admin');

-- Insert sample student user (password: student123)
INSERT INTO users (name, email, password, role) VALUES
('Student User', 'student@college.com', '$2a$10$8yYqKGZmHdEqZZfJ5X5xAOZ5XYCj7z5lHZKxQXxJ5H5GxYxHYPy', 'student');
