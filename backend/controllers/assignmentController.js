const AssignmentModel = require('../models/assignmentModel');

exports.createAssignment = async (req, res) => {
  try {
    const id = await AssignmentModel.createAssignment(req.body);
    res.status(201).json({ success: true, message: 'Assignment created', data: { id } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAssignments = async (req, res) => {
  try {
    const assignments = await AssignmentModel.getAssignments();
    res.json({ success: true, data: assignments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAssignmentById = async (req, res) => {
  try {
    const assignment = await AssignmentModel.getAssignmentById(req.params.id);
    if (!assignment) return res.status(404).json({ success: false, message: 'Assignment not found' });
    res.json({ success: true, data: assignment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateAssignment = async (req, res) => {
  try {
    await AssignmentModel.updateAssignment(req.params.id, req.body);
    res.json({ success: true, message: 'Assignment updated' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteAssignment = async (req, res) => {
  try {
    await AssignmentModel.deleteAssignment(req.params.id);
    res.json({ success: true, message: 'Assignment deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMyAssignments = async (req, res) => {
  try {
    const userId = req.user.id;
    const assignments = await AssignmentModel.getAssignmentsByUser(userId);
    res.json({ success: true, data: assignments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
