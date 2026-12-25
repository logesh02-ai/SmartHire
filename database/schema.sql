-- SmartHire MySQL Relational Database Schema
-- Mirrors the JSON persistence layer used by backend/server.js

CREATE DATABASE IF NOT EXISTS smarthire CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE smarthire;

CREATE TABLE IF NOT EXISTS companies (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  industry VARCHAR(120) NOT NULL,
  headquarters VARCHAR(120) NOT NULL,
  description TEXT,
  status ENUM('Approved', 'Pending', 'Suspended') NOT NULL DEFAULT 'Approved',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('candidate', 'recruiter', 'admin') NOT NULL DEFAULT 'candidate',
  company_id INT NULL,
  status ENUM('Approved', 'Pending', 'Suspended') NOT NULL DEFAULT 'Approved',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS candidate_profiles (
  user_id INT PRIMARY KEY,
  phone VARCHAR(40),
  location VARCHAR(120),
  education VARCHAR(180),
  graduation_year VARCHAR(16),
  experience VARCHAR(120),
  job_preference VARCHAR(160),
  skills JSON,
  resume_name VARCHAR(200),
  resume_size_kb INT,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS jobs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  recruiter_id INT NOT NULL,
  company_id INT NOT NULL,
  title VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  experience_req VARCHAR(160),
  experience_level ENUM('Fresher', '1-3 years', '3+ years') DEFAULT 'Fresher',
  skills JSON NOT NULL,
  salary_min DECIMAL(5,2) NOT NULL,
  salary_max DECIMAL(5,2) NOT NULL,
  location VARCHAR(120) NOT NULL,
  employment_type ENUM('Full-time', 'Internship', 'Remote', 'Contract') NOT NULL DEFAULT 'Full-time',
  status ENUM('Draft', 'Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
  is_featured BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (recruiter_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS applications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  job_id INT NOT NULL,
  candidate_id INT NOT NULL,
  status ENUM('Applied', 'Under review', 'Shortlisted', 'Interview', 'Selected', 'Rejected') NOT NULL DEFAULT 'Applied',
  applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_job_candidate (job_id, candidate_id),
  FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
  FOREIGN KEY (candidate_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS interviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  application_id INT NOT NULL,
  recruiter_id INT NOT NULL,
  candidate_id INT NOT NULL,
  interview_date DATE NOT NULL,
  interview_time VARCHAR(20) NOT NULL,
  interview_type ENUM('Video', 'Phone', 'In person') NOT NULL DEFAULT 'Video',
  meeting_link VARCHAR(255) NOT NULL,
  status ENUM('Pending', 'Approved', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
  FOREIGN KEY (recruiter_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (candidate_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS saved_jobs (
  user_id INT NOT NULL,
  job_id INT NOT NULL,
  saved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, job_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
);
