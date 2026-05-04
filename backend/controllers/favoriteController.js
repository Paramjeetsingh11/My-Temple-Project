const { db } = require('../config/db');

exports.toggleFavorite = async (req, res, next) => {
  try {
    const { temple_id } = req.body;
    const user_id = req.user.id;

    const [existing] = await db.query(
      'SELECT * FROM favorites WHERE user_id = ? AND temple_id = ?',
      [user_id, temple_id]
    );

    if (existing.length > 0) {
      await db.query('DELETE FROM favorites WHERE id = ?', [existing[0].id]);
      return res.json({ status: 'removed', temple_id });
    }

    await db.query(
      'INSERT INTO favorites (user_id, temple_id) VALUES (?, ?)',
      [user_id, temple_id]
    );
    res.status(201).json({ status: 'added', temple_id });
  } catch (err) {
    next(err);
  }
};

exports.getFavorites = async (req, res, next) => {
  try {
    const [favorites] = await db.query(`
      SELECT f.*, t.name, t.location, t.image, t.rating
      FROM favorites f
      JOIN temples t ON f.temple_id = t.id
      WHERE f.user_id = ?
    `, [req.user.id]);
    res.json(favorites);
  } catch (err) {
    next(err);
  }
};
