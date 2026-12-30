const db = require('../config/db');

const getPool = () => {
  if (typeof db.getConnection === 'function') return db;
  if (db.promise && typeof db.promise === 'function') {
    const p = db.promise();
    if (typeof p.getConnection === 'function') return p;
  }
  return null;
};

const getQueryClient = () => {
  if (typeof db.query === 'function' && typeof db.getConnection === 'function') {
    return db;
  }
  if (db.promise && typeof db.promise === 'function') {
    return db.promise();
  }
  return db;
};

const syncRoomStatus = async (conn, roomId) => {
  if (!roomId) return;

  const [activeRows] = await conn.query(
    `SELECT 1 FROM contracts WHERE room_id = ? AND status = 'active' LIMIT 1`,
    [roomId]
  );

  const nextStatus = activeRows.length > 0 ? 'occupied' : 'available';
  await conn.query(
    `UPDATE rooms SET status = ? WHERE room_id = ?`,
    [nextStatus, roomId]
  );
};

const getAllContracts = async () => {
  const client = getQueryClient();
  const sql = `
    SELECT
      c.*,
      r.room_number,
      r.floor,
      t.name_kh,
      t.name_en,
      t.full_name,
      t.phone
    FROM contracts c
    JOIN rooms r ON c.room_id = r.room_id
    JOIN tenants t ON c.tenant_id = t.id
    ORDER BY c.contract_id DESC
  `;
  const [rows] = await client.query(sql);
  return rows;
};

const getContractById = async (contract_id) => {
  const client = getQueryClient();
  const sql = `
    SELECT
      c.*,
      r.room_number,
      r.floor,
      t.name_kh,
      t.name_en,
      t.full_name,
      t.phone
    FROM contracts c
    JOIN rooms r ON c.room_id = r.room_id
    JOIN tenants t ON c.tenant_id = t.id
    WHERE c.contract_id = ?
  `;
  const [rows] = await client.query(sql, [contract_id]);
  return rows[0];
};

const createContract = async (data) => {
  const {
    room_id,
    tenant_id,
    start_date,
    end_date,
    monthly_rent,
    deposit_amount,
    status,
    notes,
  } = data;

  const contractStatus = status || 'active';
  const pool = getPool();

  const insertSql = `
    INSERT INTO contracts (
      room_id, tenant_id, start_date, end_date,
      monthly_rent, deposit_amount, status, notes
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;
  const params = [
    room_id,
    tenant_id,
    start_date,
    end_date || null,
    monthly_rent,
    deposit_amount ?? 0.00,
    contractStatus,
    notes || null,
  ];

  if (!pool) {
    const client = getQueryClient();
    const [result] = await client.query(insertSql, params);
    await syncRoomStatus(client, room_id);
    return result;
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.query(insertSql, params);
    await syncRoomStatus(conn, room_id);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

const updateContract = async (data) => {
  const {
    contract_id,
    room_id,
    tenant_id,
    start_date,
    end_date,
    monthly_rent,
    deposit_amount,
    status,
    notes,
  } = data;

  const contractStatus = status || 'active';
  const pool = getPool();

  const updateSql = `
    UPDATE contracts
    SET
      room_id = ?, tenant_id = ?, start_date = ?, end_date = ?,
      monthly_rent = ?, deposit_amount = ?, status = ?, notes = ?
    WHERE contract_id = ?
  `;
  const params = [
    room_id,
    tenant_id,
    start_date,
    end_date || null,
    monthly_rent,
    deposit_amount ?? 0.00,
    contractStatus,
    notes || null,
    contract_id,
  ];

  if (!pool) {
    const client = getQueryClient();
    const [existingRows] = await client.query(
      `SELECT room_id FROM contracts WHERE contract_id = ?`,
      [contract_id]
    );
    const previousRoomId = existingRows[0]?.room_id;

    const [result] = await client.query(updateSql, params);

    if (previousRoomId && previousRoomId !== room_id) {
      await syncRoomStatus(client, previousRoomId);
    }
    await syncRoomStatus(client, room_id);
    return result;
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [existingRows] = await conn.query(
      `SELECT room_id FROM contracts WHERE contract_id = ?`,
      [contract_id]
    );
    const previousRoomId = existingRows[0]?.room_id;

    const [result] = await conn.query(updateSql, params);

    if (previousRoomId && previousRoomId !== room_id) {
      await syncRoomStatus(conn, previousRoomId);
    }
    await syncRoomStatus(conn, room_id);

    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

const deleteContract = async (contract_id) => {
  const pool = getPool();

  if (!pool) {
    const client = getQueryClient();
    const [existingRows] = await client.query(
      `SELECT room_id FROM contracts WHERE contract_id = ?`,
      [contract_id]
    );
    const roomId = existingRows[0]?.room_id;

    const [result] = await client.query(
      'DELETE FROM contracts WHERE contract_id = ?',
      [contract_id]
    );

    if (roomId) {
      await syncRoomStatus(client, roomId);
    }
    return result;
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [existingRows] = await conn.query(
      `SELECT room_id FROM contracts WHERE contract_id = ?`,
      [contract_id]
    );
    const roomId = existingRows[0]?.room_id;

    const [result] = await conn.query(
      'DELETE FROM contracts WHERE contract_id = ?',
      [contract_id]
    );

    if (roomId) {
      await syncRoomStatus(conn, roomId);
    }

    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

module.exports = {
  getAllContracts,
  getContractById,
  createContract,
  updateContract,
  deleteContract,
};