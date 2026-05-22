const { db } = require('../config/db');

exports.getStats = async (req, res, next) => {
  try {
    const { role, id: userId } = req.user;
    const userRole = String(role || '').toUpperCase();
    
    let templeFilter = '';
    let params = [];
    
    if (userRole === 'TRUSTEE' || userRole === 'OPERATOR') {
      const assignmentQuery = userRole === 'TRUSTEE'
        ? 'SELECT temple_id FROM trustee_temples WHERE trustee_id = ? AND ownership_status = "active"'
        : 'SELECT temple_id FROM operator_assignments WHERE operator_id = ? AND status = "active"';
      const [assignments] = await db.query(assignmentQuery, [userId]);
      const templeIds = assignments.map(a => a.temple_id);
      
      if (templeIds.length > 0) {
        templeFilter = `WHERE temple_id IN (${templeIds.join(',')})`;
      } else {
        // If no assignments, they see zeroed stats
        return res.json({ 
          success: true,
          message: "Stats retrieved (no assignments)",
          data: {
            temples: 0,
            users: 0,
            bookings: 0,
            donations: 0,
            approvals: 0,
            chartData: []
          }
        });
      }
    }

    const isSuperAdmin = userRole === 'SUPER_ADMIN' || userRole === 'ADMIN';
    const [templesCount] = await db.query(isSuperAdmin ? 'SELECT COUNT(*) as count FROM temples' : `SELECT COUNT(*) as count FROM temples ${templeFilter.replace('temple_id', 'id')}`);
    const [usersCount] = await db.query('SELECT COUNT(*) as count FROM users');
    const [bookingsCount] = await db.query(`SELECT COUNT(*) as count FROM bookings ${templeFilter}`);
    const [donationsSum] = await db.query(`SELECT SUM(amount) as total FROM donations ${templeFilter} ${templeFilter ? 'AND' : 'WHERE'} status = "success"`);
    const [approvalsCount] = await db.query(`SELECT COUNT(*) as count FROM approval_requests ${templeFilter} ${templeFilter ? 'AND' : 'WHERE'} status = "PENDING"`);

    // Dynamic Chart Data (last 5 months bookings)
    const [chartRows] = await db.query(`
      SELECT DATE_FORMAT(date, '%b') as name, COUNT(*) as value 
      FROM bookings 
      ${templeFilter}
      GROUP BY name 
      ORDER BY MIN(date) DESC 
      LIMIT 5
    `);

    res.json({
      success: true,
      message: "Dashboard stats retrieved successfully",
      data: {
        temples: templesCount?.[0]?.count || 0,
        users: usersCount?.[0]?.count || 0,
        bookings: bookingsCount?.[0]?.count || 0,
        donations: donationsSum?.[0]?.total || 0,
        approvals: approvalsCount?.[0]?.count || 0,
        chartData: (chartRows || []).reverse()
      }
    });
  } catch (err) {
    console.error(`[STATS ERROR] ${err.message}`);
    res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard stats",
      error: err.message
    });
  }
};
