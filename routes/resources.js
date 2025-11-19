const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const db = require('../config/db');
const { cloudinary, upload } = require('../config/cloudinary');
const { verifyToken, isAdmin, isStudent } = require('../middleware/auth');

// Upload resource (Student only)
router.post(
  '/student/dashboard/upload',
  verifyToken,
  isStudent,
  upload.single('file'),
  [
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('description').trim().notEmpty().withMessage('Description is required')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array()
        });
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'File is required'
        });
      }

      const { title, description } = req.body;
      const fileUrl = req.file.path;
      const publicId = req.file.filename;

      // Insert resource into database
      const [result] = await db.query(
        'INSERT INTO resources (title, description, fileUrl, publicId, uploadedBy, status) VALUES (?, ?, ?, ?, ?, ?)',
        [title, description, fileUrl, publicId, req.user.id, 'pending']
      );

      res.status(201).json({
        success: true,
        message: 'Resource uploaded successfully',
        resourceId: result.insertId
      });
    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({
        success: false,
        message: 'Error uploading resource',
        error: error.message
      });
    }
  }
);

// Get student's own resources
router.get('/student/dashboard/resources', verifyToken, isStudent, async (req, res) => {
  try {
    const [resources] = await db.query(
      'SELECT * FROM resources WHERE uploadedBy = ? ORDER BY uploadedAt DESC',
      [req.user.id]
    );

    res.json({
      success: true,
      resources
    });
  } catch (error) {
    console.error('Error fetching resources:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching resources'
    });
  }
});

// Get all pending resources (Admin only)
router.get('/admin/dashboard/pending', verifyToken, isAdmin, async (req, res) => {
  try {
    const [resources] = await db.query(
      `SELECT r.*, u.name as uploaderName, u.email as uploaderEmail
       FROM resources r
       JOIN users u ON r.uploadedBy = u.id
       WHERE r.status = 'pending'
       ORDER BY r.uploadedAt DESC`
    );

    res.json({
      success: true,
      resources
    });
  } catch (error) {
    console.error('Error fetching pending resources:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching pending resources'
    });
  }
});

// Get all resources with status counts (Admin only)
router.get('/admin/dashboard/resources', verifyToken, isAdmin, async (req, res) => {
  try {
    const [resources] = await db.query(
      `SELECT r.*, u.name as uploaderName, u.email as uploaderEmail
       FROM resources r
       JOIN users u ON r.uploadedBy = u.id
       ORDER BY r.uploadedAt DESC`
    );

    const [stats] = await db.query(
      `SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved,
        SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected
       FROM resources`
    );

    res.json({
      success: true,
      resources,
      stats: stats[0]
    });
  } catch (error) {
    console.error('Error fetching resources:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching resources'
    });
  }
});

// Approve resource (Admin only)
router.put('/admin/dashboard/approve/:id', verifyToken, isAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const [result] = await db.query(
      'UPDATE resources SET status = ? WHERE id = ?',
      ['approved', id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Resource not found'
      });
    }

    res.json({
      success: true,
      message: 'Resource approved successfully'
    });
  } catch (error) {
    console.error('Error approving resource:', error);
    res.status(500).json({
      success: false,
      message: 'Error approving resource'
    });
  }
});

// Reject resource (Admin only)
router.put('/admin/dashboard/reject/:id', verifyToken, isAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const [result] = await db.query(
      'UPDATE resources SET status = ? WHERE id = ?',
      ['rejected', id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Resource not found'
      });
    }

    res.json({
      success: true,
      message: 'Resource rejected successfully'
    });
  } catch (error) {
    console.error('Error rejecting resource:', error);
    res.status(500).json({
      success: false,
      message: 'Error rejecting resource'
    });
  }
});

// Delete resource (Admin only)
router.delete('/admin/dashboard/delete/:id', verifyToken, isAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // Get resource details first
    const [resources] = await db.query('SELECT * FROM resources WHERE id = ?', [id]);

    if (resources.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Resource not found'
      });
    }

    const resource = resources[0];

    // Delete from Cloudinary
    try {
      await cloudinary.uploader.destroy(resource.publicId);
    } catch (cloudinaryError) {
      console.error('Cloudinary deletion error:', cloudinaryError);
      // Continue with database deletion even if Cloudinary deletion fails
    }

    // Delete from database
    await db.query('DELETE FROM resources WHERE id = ?', [id]);

    res.json({
      success: true,
      message: 'Resource deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting resource:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting resource'
    });
  }
});

// Get all approved resources (Public)
router.get('/resources', async (req, res) => {
  try {
    const [resources] = await db.query(
      `SELECT r.id, r.title, r.description, r.fileUrl, r.uploadedAt, u.name as uploaderName
       FROM resources r
       JOIN users u ON r.uploadedBy = u.id
       WHERE r.status = 'approved'
       ORDER BY r.uploadedAt DESC`
    );

    res.json({
      success: true,
      resources
    });
  } catch (error) {
    console.error('Error fetching approved resources:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching resources'
    });
  }
});

module.exports = router;
