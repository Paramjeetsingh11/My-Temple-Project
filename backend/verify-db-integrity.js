const { db } = require('./config/db');

async function verifyDbIntegrity() {
  try {
    console.log('--- DB INTEGRITY VERIFICATION ---');

    // 1. Check latest request
    const [requests] = await db.query('SELECT * FROM approval_requests ORDER BY id DESC LIMIT 1');
    if (requests.length === 0) {
      console.log('⚠ No requests found in DB');
      return;
    }

    const r = requests[0];
    console.log('Latest Request (ID:', r.id, ')');
    console.log('- Status:', r.status);
    console.log('- Submitted By:', r.submitted_by);
    console.log('- Reviewed By:', r.reviewed_by);
    console.log('- Approved By:', r.approved_by);
    console.log('- Timestamps: Created:', r.created_at, 'Updated:', r.updated_at);
    
    // Check if updated_at is later than created_at for published requests
    if (r.status === 'PUBLISHED' && r.updated_at < r.created_at) {
        console.log('❌ FAILED: Updated timestamp is not correct');
    } else {
        console.log('✔ SUCCESS: Timestamps valid');
    }

    // 2. Check for invalid nulls in published requests
    const [invalidPublished] = await db.query('SELECT id FROM approval_requests WHERE status = "PUBLISHED" AND (reviewed_by IS NULL OR approved_by IS NULL)');
    if (invalidPublished.length > 0) {
      console.log(`❌ FAILED: ${invalidPublished.length} published requests have NULL reviewers/approvers`);
    } else {
      console.log('✔ SUCCESS: All published requests have full approval chain');
    }

    // 3. Check Audit Logs
    const [logs] = await db.query('SELECT * FROM workflow_audit_logs WHERE request_id = ? ORDER BY id ASC', [r.id]);
    console.log(`Audit Logs for ID ${r.id}:`, logs.length, 'entries');
    logs.forEach(l => {
      console.log(`- Action: ${l.action} | From: ${l.previous_status} | To: ${l.new_status} | By: ${l.action_by}`);
    });

    console.log('\n--- DB VERIFICATION COMPLETED ---');
    process.exit(0);
  } catch (error) {
    console.error('DB Verification Error:', error);
    process.exit(1);
  }
}

verifyDbIntegrity();
