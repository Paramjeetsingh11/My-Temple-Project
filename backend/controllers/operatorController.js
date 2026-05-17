const TenantAccessModel = require('../models/tenantAccessModel');

exports.getMyTemples = async (req, res) => {
  try {
    const temples = await TenantAccessModel.getOperatorTemples(req.user.id);
    res.json({ success: true, data: temples });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
