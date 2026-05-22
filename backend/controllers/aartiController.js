const AartiService = require('../services/aartiService');

exports.getAllAartis = async (req, res) => {
  try {
    const aartis = await AartiService.getAllAartis();
    res.json({ success: true, data: aartis });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getAartiById = async (req, res) => {
  try {
    const isSuperAdmin = req.user && (String(req.user.role || '').toUpperCase() === 'SUPER_ADMIN' || req.user.role === 'admin');
    const includeDeleted = isSuperAdmin;
    const aarti = await AartiService.getAartiById(req.params.id, includeDeleted);
    if (!aarti) return res.status(404).json({ success: false, message: 'Aarti not found' });
    res.json({ success: true, data: aarti });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getAartiByTemple = async (req, res) => {
  try {
    const aartis = await AartiService.getAartisByTemple(req.params.templeId);
    res.json({ success: true, data: aartis });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.addAarti = async (req, res) => {
  try {
    const result = await AartiService.addAarti(req.user.id, req.user.role, req.body);
    res.status(201).json({ 
      success: true, 
      message: typeof result === 'number' ? 'Aarti added successfully' : 'Aarti request submitted',
      data: result 
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

exports.updateAarti = async (req, res) => {
  try {
    const result = await AartiService.updateAarti(req.user.id, req.user.role, req.params.id, req.body);
    res.json({ 
      success: true, 
      message: result === true ? 'Aarti updated successfully' : 'Aarti update request submitted',
      data: result 
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

exports.deleteAarti = async (req, res) => {
  try {
    const result = await AartiService.deleteAarti(req.user.id, req.user.role, req.params.id);
    res.json({ 
      success: true, 
      message: result === true ? 'Aarti deleted successfully' : 'Aarti deletion request submitted',
      data: result 
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};
